import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import express from "express";
import { eq, inArray } from "drizzle-orm";
import { db, pool, imageUploadsTable, productsTable, imageCleanupRunsTable } from "@workspace/db";
import {
  runImageCleanup, cleanupObjects, CLEANUP_BATCH_SIZE, CLEANUP_GRACE_MS,
  TEMPORARY_CLEANUP_MAX_ATTEMPTS, type CleanupObjects,
} from "./image-cleanup";
import { attachProductImage, InvalidProductImage } from "./product-image";
import { ObjectStorageService, IMAGE_UPLOAD_URL_TTL_SECONDS } from "./objectStorage";
import storageRouter from "../routes/storage";
import {
  inventoryLegacyImages, reconcileLegacyImage, cleanupSelectedLegacyImages, legacyObjects,
  InvalidLegacyReview, type LegacyObjects, type LegacyObjectState,
} from "./legacy-image-review";

// Real PostgreSQL transactions, fake object I/O. Historical timestamps isolate
// fixtures from actual uploads; never invoke bucket operations in this suite.
const now = new Date("2020-01-10T00:00:00Z");
const old = new Date("2020-01-01T00:00:00Z");
const paths: string[] = [];
const productIds: string[] = [];
async function fixture(overrides: Partial<typeof imageUploadsTable.$inferInsert> = {}) {
  const objectPath = `/objects/uploads/${randomUUID()}`;
  paths.push(objectPath);
  const [row] = await db.insert(imageUploadsTable).values({
    objectPath, ownerId: "test-fixture", size: 1, contentType: "image/png",
    storageDir: "/product-images", createdAt: old, ...overrides,
  }).returning();
  return row!;
}
async function finalized(overrides: Partial<typeof imageUploadsTable.$inferInsert> = {}) {
  const row = await fixture(overrides);
  const imagePath = row.objectPath.replace("/uploads/", "/images/");
  await db.update(imageUploadsTable).set({ imagePath, finalizedAt: old, ...overrides })
    .where(eq(imageUploadsTable.objectPath, row.objectPath));
  return { ...row, imagePath };
}
async function product(imageUrl: string) {
  const id = randomUUID();
  productIds.push(id);
  await db.insert(productsTable).values({
    id, slug: id, sku: id, nameArabic: "test", nameEnglish: "test", price: 1, imageUrl,
  });
  return id;
}
async function clear() {
  if (productIds.length) await db.delete(productsTable).where(inArray(productsTable.id, productIds.splice(0)));
  if (paths.length) await db.delete(imageUploadsTable).where(inArray(imageUploadsTable.objectPath, paths.splice(0)));
}

test("safe image cleanup and attachment interlocks", async (t) => {
  const removed: string[] = [];
  const objects: CleanupObjects = { async remove(dir, path) { assert.equal(dir, "/product-images"); removed.push(path); } };
  const run = (dryRun = false) => runImageCleanup({ now, objects, dryRun });
  try {
    await t.test("dry-run leaves uploads untouched, deletion covers pending and rolled-back derived images", async () => {
      const pending = await fixture();
      await finalized();
      const preview = await run(true);
      assert.equal(preview.eligible, 2);
      assert.equal(removed.length, 0);
      const [unchanged] = await db.select().from(imageUploadsTable).where(eq(imageUploadsTable.objectPath, pending.objectPath));
      assert.equal(unchanged!.cleanupStartedAt, null);
      assert.equal((await run()).deleted, 2);
      assert.equal(removed.length, 4);
      assert.equal((await run()).eligible, 0);
      await clear();
    });
    await t.test("recent completion, legacy provenance, malformed paths and previously attached images survive", async () => {
      await fixture({ createdAt: now });
      await fixture({ storageDir: null });
      await fixture({ objectPath: "/objects/uploads/not-a-uuid" });
      paths.push("/objects/uploads/not-a-uuid");
      await finalized({ finalizedAt: now });
      await finalized({ firstAttachedAt: old });
      assert.equal((await run()).deleted, 0);
      await clear();
    });
    await t.test("active product reference wins, including absolute serving URLs", async () => {
      const image = await finalized();
      await product(`https://example.invalid/api/storage${image.imagePath}?v=1`);
      assert.equal((await run()).protected, 1);
      const [protectedImage] = await db.select().from(imageUploadsTable).where(eq(imageUploadsTable.objectPath, image.objectPath));
      assert.ok(protectedImage!.firstAttachedAt);
      await clear();
    });
    await t.test("failed deletes remain unattachable and retry after backoff", async () => {
      const image = await finalized();
      const failure = await runImageCleanup({ now, dryRun: false, objects: { async remove() { throw new Error("test"); } } });
      assert.equal(failure.failed, 1);
      await assert.rejects(db.transaction((tx) => attachProductImage(tx, image.imagePath)), InvalidProductImage);
      assert.equal((await run()).eligible, 0);
      const retry = await runImageCleanup({ now: new Date(now.getTime() + 2 * 60 * 60 * 1000), dryRun: false, objects });
      assert.equal(retry.deleted, 1);
      await clear();
    });
    await t.test("completion holding the row lock is skipped; freshly completed image survives", async () => {
      const pending = await fixture();
      await db.transaction(async (tx) => {
        await tx.select().from(imageUploadsTable).where(eq(imageUploadsTable.objectPath, pending.objectPath)).for("update");
        assert.equal((await run()).eligible, 0);
        await tx.update(imageUploadsTable).set({ finalizedAt: now, imagePath: pending.objectPath.replace("/uploads/", "/images/") })
          .where(eq(imageUploadsTable.objectPath, pending.objectPath));
      });
      assert.equal((await run()).eligible, 0);
      await clear();
    });
    await t.test("attachment holds cleanup lock, absolute URLs normalize, ever-attached images survive detachment", async () => {
      const image = await finalized();
      await db.transaction(async (tx) => {
        assert.equal(await attachProductImage(tx, `https://example.invalid/api/storage${image.imagePath}`), image.imagePath);
        assert.equal((await run()).eligible, 0);
      });
      // No product is needed: ever-attached is a permanent conservative marker.
      assert.equal((await run()).deleted, 0);
      await clear();
    });
    await t.test("claim is committed before external I/O and prevents later attachment", async () => {
      const image = await finalized();
      let attempts = 0;
      await runImageCleanup({ now, dryRun: false, objects: { async remove() {
        attempts++;
        // Another connection observes the committed claim even while delete lock is held.
        const [row] = await db.select().from(imageUploadsTable).where(eq(imageUploadsTable.objectPath, image.objectPath));
        assert.ok(row!.cleanupStartedAt);
      } } });
      assert.equal(attempts, 2);
      await assert.rejects(db.transaction((tx) => attachProductImage(tx, image.imagePath)), InvalidProductImage);
      await clear();
    });
    await t.test("one run never exceeds the batch limit", async () => {
      for (let i = 0; i < CLEANUP_BATCH_SIZE + 1; i++) await fixture();
      assert.equal((await run()).deleted, CLEANUP_BATCH_SIZE);
      assert.equal((await run()).deleted, 1);
      await clear();
    });
    await t.test("attached finalized image stays readable when its temporary deletion fails and later succeeds", async () => {
      const image = await finalized();
      await db.transaction(tx => attachProductImage(tx, image.imagePath));
      await product(image.imagePath);
      const bytes = Buffer.from("finalized-image-fixture");
      const files = new Map([[image.imagePath, bytes], [image.objectPath, Buffer.from("temporary-original")]]);
      let fail = true;
      const calls: string[] = [];
      const objects: CleanupObjects = { async remove(dir, path) {
        assert.equal(dir, "/product-images");
        assert.equal(path, image.objectPath);
        calls.push(path);
        if (fail) throw new Error("storage failure with private details");
        files.delete(path);
      } };
      const fileMock = mock.method(ObjectStorageService.prototype, "getObjectEntityFile", (async (path: string) => {
        assert.ok(files.has(path));
        return { name: path };
      }) as unknown as ObjectStorageService["getObjectEntityFile"]);
      const downloadMock = mock.method(ObjectStorageService.prototype, "downloadObject", (async (file: { name: string }) =>
        new Response(files.get(file.name)!, { headers: { "Content-Type": "image/webp" } })
      ) as unknown as ObjectStorageService["downloadObject"]);
      const app = express();
      app.use("/api", storageRouter);
      const server = app.listen(0, "127.0.0.1");
      await once(server, "listening");
      const address = server.address();
      assert.ok(address && typeof address !== "string");
      const readable = async () => {
        const response = await fetch(`http://127.0.0.1:${address.port}/api/storage${image.imagePath}`);
        assert.equal(response.status, 200);
        assert.equal(response.headers.get("Content-Type"), "image/webp");
        assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes);
      };
      try {
        await readable();
        const preview = await runImageCleanup({ now, dryRun: true, objects });
        assert.equal(preview.temporary.eligible, 1);
        assert.equal(calls.length, 0);
        const failure = await runImageCleanup({ now, dryRun: false, objects });
        assert.equal(failure.temporary.failed, 1);
        assert.equal(failure.deleted, 0);
        await readable();
        const [failed] = await db.select().from(imageUploadsTable).where(eq(imageUploadsTable.objectPath, image.objectPath));
        assert.equal(failed!.temporaryCleanupAttempts, 1);
        assert.ok(failed!.temporaryCleanupRetryAt);
        assert.equal(failed!.temporaryDeletedAt, null);
        assert.equal(failed!.cleanupStartedAt, null);
        assert.equal(failed!.deletedAt, null);
        assert.ok(failed!.firstAttachedAt);
        await db.transaction(tx => attachProductImage(tx, image.imagePath));
        assert.equal((await runImageCleanup({ now, dryRun: false, objects })).temporary.eligible, 0);
        fail = false;
        const retriedAt = new Date(now.getTime() + 60 * 60 * 1000);
        const success = await runImageCleanup({ now: retriedAt, dryRun: false, objects });
        assert.equal(success.temporary.deleted, 1);
        assert.deepEqual(calls, [image.objectPath, image.objectPath]);
        assert.equal(files.has(image.objectPath), false);
        await readable();
        const [done] = await db.select().from(imageUploadsTable).where(eq(imageUploadsTable.objectPath, image.objectPath));
        assert.equal(done!.temporaryCleanupAttempts, 2);
        assert.deepEqual(done!.temporaryDeletedAt, retriedAt);
        assert.equal(done!.temporaryCleanupRetryAt, null);
        assert.equal(done!.imagePath, image.imagePath);
        assert.equal(done!.ownerId, "test-fixture");
        assert.equal(done!.cleanupStartedAt, null);
        assert.equal(done!.deletedAt, null);
        const [savedProduct] = await db.select().from(productsTable).where(eq(productsTable.id, productIds.at(-1)!));
        assert.equal(savedProduct!.imageUrl, image.imagePath);
        assert.equal((await runImageCleanup({ now: retriedAt, dryRun: false, objects })).temporary.eligible, 0);
        const [audit] = await db.select().from(imageCleanupRunsTable).where(eq(imageCleanupRunsTable.temporaryDeleted, 1));
        assert.ok(audit);
        assert.ok(Object.values(audit).every(value => value !== image.objectPath && value !== "test-fixture"));
      } finally {
        await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
        fileMock.mock.restore(); downloadMock.mock.restore();
        await clear();
      }
    });
    await t.test("temporary cleanup protects source references but allows finalized product references", async () => {
      const image = await finalized({ firstAttachedAt: old });
      await product(`https://example.invalid/api/storage${image.objectPath.replaceAll("/", "%2F")}?v=1`);
      const result = await run();
      assert.equal(result.temporary.protected, 1);
      assert.equal(result.temporary.deleted, 0);
      const [row] = await db.select().from(imageUploadsTable).where(eq(imageUploadsTable.objectPath, image.objectPath));
      assert.equal(row!.temporaryCleanupAttempts, 0);
      assert.equal(row!.cleanupStartedAt, null);
      await clear();
    });
    await t.test("temporary cleanup waits for signed URL expiry plus grace and trustworthy completion provenance", async () => {
      const ttl = IMAGE_UPLOAD_URL_TTL_SECONDS * 1000;
      const image = await finalized({
        firstAttachedAt: old, createdAt: new Date(now.getTime() - CLEANUP_GRACE_MS - ttl + 1),
      });
      await finalized({ firstAttachedAt: old, finalizedAt: null });
      await finalized({ firstAttachedAt: old, storageDir: null });
      await finalized({ firstAttachedAt: old, finalizedAt: now });
      assert.equal((await run()).temporary.deleted, 0);
      const after = await runImageCleanup({ now: new Date(now.getTime() + 1), dryRun: false, objects });
      assert.equal(after.temporary.deleted, 1);
      assert.equal(removed.at(-1), image.objectPath);
      await clear();
    });
    await t.test("temporary cleanup has a durable attempt limit and capped backoff without orphan quarantine", async () => {
      const image = await finalized({ firstAttachedAt: old });
      let attempts = 0;
      const failing: CleanupObjects = { async remove() { attempts++; throw new Error("failed"); } };
      let date = now;
      for (let i = 1; i <= TEMPORARY_CLEANUP_MAX_ATTEMPTS; i++) {
        const result = await runImageCleanup({ now: date, dryRun: false, objects: failing });
        assert.equal(result.temporary.failed, 1);
        assert.equal(result.temporary.exhausted, i === TEMPORARY_CLEANUP_MAX_ATTEMPTS ? 1 : 0);
        const [row] = await db.select().from(imageUploadsTable).where(eq(imageUploadsTable.objectPath, image.objectPath));
        assert.equal(row!.temporaryCleanupAttempts, i);
        assert.equal(row!.cleanupStartedAt, null);
        assert.equal(row!.deletedAt, null);
        assert.equal(row!.temporaryCleanupRetryAt!.getTime() - date.getTime(), Math.min(24, 2 ** (i - 1)) * 3600000);
        date = row!.temporaryCleanupRetryAt!;
      }
      assert.equal((await runImageCleanup({ now: date, dryRun: false, objects: failing })).temporary.eligible, 0);
      assert.equal(attempts, TEMPORARY_CLEANUP_MAX_ATTEMPTS);
      await clear();
    });
    await t.test("temporary cleanup skips attachment locks and concurrent workers cannot claim a source twice", async () => {
      const image = await finalized({ firstAttachedAt: old });
      await db.transaction(async tx => {
        await tx.select().from(imageUploadsTable).where(eq(imageUploadsTable.objectPath, image.objectPath)).for("update");
        assert.equal((await run()).temporary.eligible, 0);
      });
      let calls = 0;
      await runImageCleanup({ now, dryRun: false, objects: { async remove(_dir, path) {
        assert.equal(path, image.objectPath);
        calls++;
        const [claimed] = await db.select().from(imageUploadsTable).where(eq(imageUploadsTable.objectPath, image.objectPath));
        assert.equal(claimed!.temporaryCleanupAttempts, 1);
        assert.ok(claimed!.temporaryCleanupRetryAt);
        assert.equal(claimed!.cleanupStartedAt, null);
        assert.equal((await run()).temporary.eligible, 0);
      } } });
      assert.equal(calls, 1);
      await clear();
    });
    await t.test("a source reference appearing after the temporary claim wins the second locked check", async () => {
      const image = await finalized({ firstAttachedAt: old });
      const original = db.transaction.bind(db);
      let transactions = 0;
      const transactionMock = mock.method(db, "transaction", (async (callback: Parameters<typeof db.transaction>[0]) => {
        if (++transactions === 2) await product(`https://example.invalid/api/storage${image.objectPath}`);
        return original(callback);
      }) as typeof db.transaction);
      try {
        const result = await runImageCleanup({ now, dryRun: false, objects: { async remove() {
          assert.fail("A product referencing the original must remain readable");
        } } });
        assert.equal(result.temporary.protected, 1);
        assert.equal(result.temporary.deleted, 0);
        const [row] = await db.select().from(imageUploadsTable).where(eq(imageUploadsTable.objectPath, image.objectPath));
        assert.equal(row!.cleanupStartedAt, null);
        assert.equal(row!.deletedAt, null);
        assert.equal(row!.temporaryDeletedAt, null);
      } finally { transactionMock.mock.restore(); await clear(); }
    });
    await t.test("temporary batches are bounded and expired interrupted leases retry independently", async () => {
      for (let i = 0; i < CLEANUP_BATCH_SIZE + 1; i++) await finalized({ firstAttachedAt: old });
      assert.equal((await run()).temporary.deleted, CLEANUP_BATCH_SIZE);
      assert.equal((await run()).temporary.deleted, 1);
      await clear();
      const image = await finalized({
        firstAttachedAt: old, temporaryCleanupAttempts: 1, temporaryCleanupRetryAt: new Date(now.getTime() + 3600000),
      });
      assert.equal((await run()).temporary.eligible, 0);
      const result = await runImageCleanup({ now: new Date(now.getTime() + 3600000), dryRun: false, objects });
      assert.equal(result.temporary.deleted, 1);
      assert.equal(removed.at(-1), image.objectPath);
      await clear();
    });
    await t.test("legacy inventory and reconciliation are read-only, explicit selection defaults to dry-run", async () => {
      const row = await finalized({ storageDir: null, finalizedAt: null });
      const states = new Map<string, LegacyObjectState>([[row.imagePath, { generation: "10", bytes: 20, owner: "test-fixture", updatedAt: old.toISOString() }]]);
      const calls: string[] = [];
      const legacyIo: LegacyObjects = {
        async inspect(dir, path) { assert.equal(dir, "/historical-bucket/fixtures"); return states.get(path) ?? null; },
        async remove(dir, path, generation) {
          assert.equal(dir, "/historical-bucket/fixtures"); assert.equal(generation, "10"); calls.push(path); states.delete(path);
        },
      };
      const [before] = await db.select().from(imageUploadsTable).where(eq(imageUploadsTable.objectPath, row.objectPath));
      const auditBefore = await db.select().from(imageCleanupRunsTable);
      const inventory = await inventoryLegacyImages();
      assert.ok(inventory.items.some(item => item.objectPath === row.objectPath && item.attachmentHistory === "unknown"));
      assert.ok(inventory.items.every(item => !("ownerId" in item)));
      const review = await reconcileLegacyImage({
        objectPath: row.objectPath, historicalStorageUrl: `https://storage.googleapis.com/historical-bucket/fixtures${row.objectPath.slice(8)}`,
        historicalLocationConfirmed: true, attachmentHistoryReviewed: true,
      }, { objects: legacyIo, now });
      assert.equal(review.verifiedBytes, 20);
      assert.deepEqual(await db.select().from(imageCleanupRunsTable), auditBefore);
      const [after] = await db.select().from(imageUploadsTable).where(eq(imageUploadsTable.objectPath, row.objectPath));
      assert.deepEqual(after, before);
      const selection = [{ objectPath: row.objectPath, reviewToken: review.reviewToken }];
      const preview = await cleanupSelectedLegacyImages(selection, { objects: legacyIo, now });
      assert.equal(preview.eligible, 1); assert.equal(preview.dryRun, true); assert.equal(calls.length, 0);
      const [dryRow] = await db.select().from(imageUploadsTable).where(eq(imageUploadsTable.objectPath, row.objectPath));
      assert.deepEqual(dryRow, before);
      assert.equal((await cleanupSelectedLegacyImages(selection, { objects: legacyIo, now, dryRun: false })).deleted, 1);
      assert.deepEqual(calls, [row.imagePath]);
      const [deletedRow] = await db.select().from(imageUploadsTable).where(eq(imageUploadsTable.objectPath, row.objectPath));
      assert.equal(deletedRow!.storageDir, null); assert.equal(deletedRow!.firstAttachedAt, null);
      assert.ok(deletedRow!.deletedAt);
      assert.equal((await cleanupSelectedLegacyImages(selection, { objects: legacyIo, now, dryRun: false })).deleted, 0);
      await clear();
    });
    await t.test("legacy evidence rejects guessed locations, unknown ownership, prior use, live references and recent completion", async () => {
      const row = await finalized({ storageDir: null, finalizedAt: null });
      const evidence = {
        objectPath: row.objectPath, historicalStorageUrl: `https://storage.googleapis.com/historical-bucket/fixtures${row.objectPath.slice(8)}`,
        historicalLocationConfirmed: true, attachmentHistoryReviewed: true,
      };
      const objects: LegacyObjects = { async inspect() { return { generation: "1", bytes: 1, owner: null, updatedAt: old.toISOString() }; }, async remove() { assert.fail("No deletion"); } };
      const review = (input = evidence) => reconcileLegacyImage(input, { now, objects });
      await assert.rejects(review({ ...evidence, historicalLocationConfirmed: false }), InvalidLegacyReview);
      await assert.rejects(review({ ...evidence, attachmentHistoryReviewed: false }), InvalidLegacyReview);
      await assert.rejects(review({ ...evidence, historicalStorageUrl: evidence.historicalStorageUrl.replace("https:", "http:") }), InvalidLegacyReview);
      await assert.rejects(review({ ...evidence, historicalStorageUrl: evidence.historicalStorageUrl + "?signature=secret" }), InvalidLegacyReview);
      await assert.rejects(review(), InvalidLegacyReview); // Size alone does not prove ownership.
      const owned: LegacyObjects = { ...objects, async inspect() { return { generation: "1", bytes: 1, owner: "test-fixture", updatedAt: old.toISOString() }; } };
      await assert.rejects(reconcileLegacyImage(evidence, {
        now, objects: { ...owned, async inspect() { return { generation: "1", bytes: 1, owner: "test-fixture", updatedAt: now.toISOString() }; } },
      }), InvalidLegacyReview);
      await db.update(imageUploadsTable).set({ firstAttachedAt: old }).where(eq(imageUploadsTable.objectPath, row.objectPath));
      await assert.rejects(reconcileLegacyImage(evidence, { now, objects: owned }), InvalidLegacyReview);
      await db.update(imageUploadsTable).set({ firstAttachedAt: null, finalizedAt: now }).where(eq(imageUploadsTable.objectPath, row.objectPath));
      await assert.rejects(reconcileLegacyImage(evidence, { now, objects: owned }), InvalidLegacyReview);
      await db.update(imageUploadsTable).set({ finalizedAt: null }).where(eq(imageUploadsTable.objectPath, row.objectPath));
      await product(`https://example.invalid/api/storage${row.imagePath.replaceAll("/", "%2F")}?v=1`);
      await assert.rejects(reconcileLegacyImage(evidence, { now, objects: owned }), InvalidLegacyReview);
      assert.equal((await run()).deleted, 0);
      await clear();
    });
    await t.test("review tokens reject tampering, expiration, duplicate/mismatched selection and storage replacement", async () => {
      const row = await finalized({ storageDir: null, finalizedAt: null });
      let generation = "1";
      let removed = 0;
      const objects: LegacyObjects = {
        async inspect(_dir, path) { return path === row.imagePath ? { generation, bytes: 20, owner: "test-fixture", updatedAt: old.toISOString() } : null; },
        async remove() { removed++; },
      };
      const review = await reconcileLegacyImage({
        objectPath: row.objectPath, historicalStorageUrl: `https://storage.googleapis.com/historical-bucket/fixtures${row.objectPath.slice(8)}`,
        historicalLocationConfirmed: true, attachmentHistoryReviewed: true,
      }, { now, objects });
      const selected = { objectPath: row.objectPath, reviewToken: review.reviewToken };
      const runSelected = (selections = [selected], date = now) => cleanupSelectedLegacyImages(selections, { now: date, objects, dryRun: false });
      await assert.rejects(runSelected([{ ...selected, reviewToken: "invalid" }]), InvalidLegacyReview);
      await assert.rejects(runSelected([selected, selected]), InvalidLegacyReview);
      await assert.rejects(runSelected([{ ...selected, objectPath: "/objects/uploads/another" }]), InvalidLegacyReview);
      await assert.rejects(runSelected([selected], new Date(now.getTime() + 3600001)), InvalidLegacyReview);
      generation = "2";
      assert.equal((await runSelected()).failed, 1);
      assert.equal(removed, 0);
      const [unchanged] = await db.select().from(imageUploadsTable).where(eq(imageUploadsTable.objectPath, row.objectPath));
      assert.equal(unchanged!.cleanupStartedAt, null);
      await clear();
    });
    await t.test("attachment after read-only review wins; lock contention never deletes a legacy image", async () => {
      const row = await finalized({ storageDir: null, finalizedAt: null });
      const objects: LegacyObjects = {
        async inspect(_dir, path) { return path === row.imagePath ? { generation: "1", bytes: 20, owner: "test-fixture", updatedAt: old.toISOString() } : null; },
        async remove() { assert.fail("Attached image must survive"); },
      };
      const review = await reconcileLegacyImage({
        objectPath: row.objectPath, historicalStorageUrl: `https://storage.googleapis.com/historical-bucket/fixtures${row.objectPath.slice(8)}`,
        historicalLocationConfirmed: true, attachmentHistoryReviewed: true,
      }, { now, objects });
      const selection = [{ objectPath: row.objectPath, reviewToken: review.reviewToken }];
      await db.transaction(async tx => {
        await attachProductImage(tx, row.imagePath);
        assert.equal((await cleanupSelectedLegacyImages(selection, { now, objects, dryRun: false })).protected, 1);
      });
      assert.equal((await cleanupSelectedLegacyImages(selection, { now, objects, dryRun: false })).protected, 1);
      await clear();
    });
    await t.test("committed legacy claim blocks attachment and remains quarantined on storage failure", async () => {
      const row = await finalized({ storageDir: null, finalizedAt: null });
      const objects: LegacyObjects = {
        async inspect(_dir, path) { return path === row.imagePath ? { generation: "1", bytes: 20, owner: "test-fixture", updatedAt: old.toISOString() } : null; },
        async remove() {
          const [claimed] = await db.select().from(imageUploadsTable).where(eq(imageUploadsTable.objectPath, row.objectPath));
          assert.ok(claimed!.cleanupStartedAt);
          throw new Error("storage failure");
        },
      };
      const evidence = {
        objectPath: row.objectPath, historicalStorageUrl: `https://storage.googleapis.com/historical-bucket/fixtures${row.objectPath.slice(8)}`,
        historicalLocationConfirmed: true, attachmentHistoryReviewed: true,
      };
      const review = await reconcileLegacyImage(evidence, { now, objects });
      assert.equal((await cleanupSelectedLegacyImages([{ objectPath: row.objectPath, reviewToken: review.reviewToken }],
        { now, objects, dryRun: false })).failed, 1);
      await assert.rejects(db.transaction(tx => attachProductImage(tx, row.imagePath)), InvalidProductImage);
      await assert.rejects(reconcileLegacyImage(evidence, { now, objects }), InvalidLegacyReview);
      assert.equal((await run()).deleted, 0);
      await clear();
    });
    await t.test("second legacy reference check preserves late references and restores image serving", async () => {
      const row = await finalized({ storageDir: null, finalizedAt: null });
      let checks = 0;
      const objects: LegacyObjects = {
        async inspect(_dir, path) {
          if (path !== row.imagePath) return null;
          checks++;
          // Simulate a historical/out-of-band product write racing the claim.
          // Normal attachment cannot pass the same row lock.
          if (checks === 2) await product(`https://example.invalid/api/storage${row.imagePath}`);
          return { generation: "1", bytes: 20, owner: "test-fixture", updatedAt: old.toISOString() };
        },
        async remove() { assert.fail("Late reference must be protected"); },
      };
      const review = await reconcileLegacyImage({
        objectPath: row.objectPath, historicalStorageUrl: `https://storage.googleapis.com/historical-bucket/fixtures${row.objectPath.slice(8)}`,
        historicalLocationConfirmed: true, attachmentHistoryReviewed: true,
      }, { now, objects });
      const result = await cleanupSelectedLegacyImages([{ objectPath: row.objectPath, reviewToken: review.reviewToken }], {
        now, objects, dryRun: false,
      });
      assert.equal(result.deleted, 0); assert.equal(result.protected, 1);
      const [protectedRow] = await db.select().from(imageUploadsTable).where(eq(imageUploadsTable.objectPath, row.objectPath));
      assert.equal(protectedRow!.cleanupStartedAt, null); assert.equal(protectedRow!.deletedAt, null);
      assert.equal(protectedRow!.firstAttachedAt, null); assert.equal(protectedRow!.storageDir, null);
      await clear();
    });
    await t.test("keyset inventory paginates without writes and never labels detached unknown images unused", async () => {
      const rows = [];
      for (let i = 0; i < CLEANUP_BATCH_SIZE + 1; i++) rows.push(await fixture({ storageDir: null }));
      const seen = new Set<string>();
      let after: string | undefined;
      do {
        const page = await inventoryLegacyImages(after);
        for (const item of page.items) {
          assert.equal(seen.has(item.objectPath), false);
          seen.add(item.objectPath);
          if (rows.some(row => row.objectPath === item.objectPath)) assert.equal(item.attachmentHistory, "unknown");
        }
        after = page.nextCursor ?? undefined;
      } while (after);
      assert.ok(rows.every(row => seen.has(row.objectPath)));
      await clear();
    });
    await t.test("derived images without legacy completion provenance never enter automatic deletion", async () => {
      await finalized({ finalizedAt: null });
      assert.equal((await run()).deleted, 0);
      await clear();
    });
    await t.test("previous-provider images cannot be reviewed or deleted after migration", async () => {
      assert.equal(await legacyObjects.inspect("/historical-bucket/fixtures", "/objects/images/test-id"), null);
      await assert.rejects(legacyObjects.remove("/historical-bucket/fixtures", "/objects/images/test-id", "123"));
    });
    if (process.argv.includes("--real-storage")) {
      await t.test("Supabase Storage removes created upload-flow objects and commits deletedAt", async () => {
        const storage = new ObjectStorageService();
        const { uploadURL, objectPath } = await storage.getObjectEntityUploadURL();
        await fixture({ objectPath, storageDir: storage.getPrivateObjectDir() });
        paths.push(objectPath);
        const response = await fetch(uploadURL, { method: "POST", body: Buffer.from("cleanup-test"), signal: AbortSignal.timeout(15_000) });
        assert.ok(response.ok, "Fixture upload should succeed");
        const imagePath = objectPath.replace("/uploads/", "/images/");
        try {
          await storage.uploadObject(imagePath, Buffer.from("cleanup-test"), "image/webp");
          const result = await runImageCleanup({ now, dryRun: false });
          assert.equal(result.deleted, 1);
          assert.equal(result.failed, 0);
          const [row] = await db.select().from(imageUploadsTable).where(eq(imageUploadsTable.objectPath, objectPath));
          assert.ok(row!.deletedAt);
          assert.equal(row!.ownerId, "");
          await assert.rejects(storage.getObjectEntityFile(objectPath));
          await assert.rejects(storage.getObjectEntityFile(imagePath));
        } finally {
          await storage.removeObject(storage.getPrivateObjectDir(), objectPath).catch(() => {});
          await storage.removeObject(storage.getPrivateObjectDir(), imagePath).catch(() => {});
          await clear();
        }
      });
    }
  } finally {
    await clear();
    await pool.end();
  }
});
