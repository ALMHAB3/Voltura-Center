import { createHash, createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { and, asc, eq, gt, isNull, or, sql } from "drizzle-orm";
import { db, imageCleanupRunsTable, imageUploadsTable, type ImageUploadRecord } from "@workspace/db";
import { CLEANUP_BATCH_SIZE, CLEANUP_GRACE_MS, managed, referenced } from "./image-cleanup";

// Reviews are short-lived and invalidated on restart; no durable evidence, owner
// identity, path or signed URL is added to the aggregate cleanup audit.
const reviewKey = randomBytes(32);
const REVIEW_MS = 60 * 60 * 1000;
const legacyCondition = or(isNull(imageUploadsTable.storageDir),
  and(sql`${imageUploadsTable.imagePath} is not null`, isNull(imageUploadsTable.finalizedAt)));
const legacy = (row: ImageUploadRecord) => !row.storageDir || !!row.imagePath && !row.finalizedAt;
const fingerprint = (row: ImageUploadRecord) => createHash("sha256").update(JSON.stringify(row)).digest("hex");

export class InvalidLegacyReview extends Error {}
export interface LegacyObjectState { generation: string; bytes: number; owner: string | null; updatedAt: string }
export interface LegacyObjects {
  inspect(dir: string, path: string): Promise<LegacyObjectState | null>;
  remove(dir: string, path: string, generation: string): Promise<void>;
}
export const legacyObjects: LegacyObjects = {
  async inspect() { return null; },
  async remove() { throw new InvalidLegacyReview("Previous image storage is not connected. Re-upload the image to Supabase Storage."); },
};

export interface LegacyEvidence {
  objectPath: string;
  historicalStorageUrl: string;
  historicalLocationConfirmed: boolean;
  attachmentHistoryReviewed: boolean;
}
function historicalDir(evidence: LegacyEvidence): string {
  if (!evidence.historicalLocationConfirmed || !evidence.attachmentHistoryReviewed)
    throw new InvalidLegacyReview("Confirm historical location and review attachment history, including possible prior use.");
  let url: URL;
  try { url = new URL(evidence.historicalStorageUrl); }
  catch { throw new InvalidLegacyReview("Provide the historical storage URL, not today's storage configuration."); }
  const path = url.pathname;
  const suffix = evidence.objectPath.slice("/objects/".length);
  if (url.protocol !== "https:" || url.hostname !== "storage.googleapis.com" || url.port
    || url.username || url.password || url.search || url.hash || !path.endsWith(`/${suffix}`))
    throw new InvalidLegacyReview("Use a query-free historical storage URL for this exact upload.");
  const dir = path.slice(0, -suffix.length - 1);
  // No decoding or traversal, no public search paths or bucket-wide scans.
  if (!/^\/[a-z0-9][a-z0-9._-]+\/[a-zA-Z0-9/_-]+$/.test(dir)
    || dir.split("/").slice(1).some(part => !part || part === "." || part === ".."))
    throw new InvalidLegacyReview("Invalid historical directory.");
  return dir;
}
type Review = {
  objectPath: string; storageDir: string; fingerprint: string; expiresAt: number;
  states: (LegacyObjectState | null)[];
};
function encode(review: Review) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", reviewKey, iv);
  const payload = Buffer.concat([cipher.update(JSON.stringify(review)), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), payload]).toString("base64url");
}
function decode(token: string, now: Date): Review {
  let review: Review;
  try {
    const bytes = Buffer.from(token, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", reviewKey, bytes.subarray(0, 12));
    decipher.setAuthTag(bytes.subarray(12, 28));
    review = JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString()) as Review;
  } catch { throw new InvalidLegacyReview("Invalid review token."); }
  if (review.expiresAt <= now.getTime()) throw new InvalidLegacyReview("Review expired. Reconcile again.");
  return review;
}
const targets = (row: ImageUploadRecord) => [row.objectPath, row.objectPath.replace("/uploads/", "/images/")];

// Keyset pagination is read-only, including protected/claimed rows. Owner IDs
// and product IDs never leave the server.
export async function inventoryLegacyImages(after?: string) {
  return db.transaction(async tx => {
    await tx.execute(sql`set transaction read only`);
    const rows = await tx.select().from(imageUploadsTable).where(and(legacyCondition,
      isNull(imageUploadsTable.deletedAt), after ? gt(imageUploadsTable.objectPath, after) : undefined))
      .orderBy(asc(imageUploadsTable.objectPath)).limit(CLEANUP_BATCH_SIZE + 1);
    const page = rows.slice(0, CLEANUP_BATCH_SIZE);
    const items = [];
    for (const row of page) items.push({
      objectPath: row.objectPath, imagePath: row.imagePath, createdAt: row.createdAt.toISOString(),
      locationKnown: !!row.storageDir, completionKnown: !!row.finalizedAt,
      attachmentHistory: row.firstAttachedAt ? "previously_attached" as const : "unknown" as const,
      referenced: await referenced(tx, row), claimed: !!row.cleanupStartedAt,
    });
    return { items, nextCursor: rows.length > CLEANUP_BATCH_SIZE ? page.at(-1)!.objectPath : null };
  });
}

export async function reconcileLegacyImage(evidence: LegacyEvidence, options: { objects?: LegacyObjects; now?: Date } = {}) {
  const now = options.now ?? new Date();
  const dir = historicalDir(evidence);
  const [row] = await db.select().from(imageUploadsTable).where(eq(imageUploadsTable.objectPath, evidence.objectPath));
  if (!row || !legacy(row) || row.deletedAt || !managed({ ...row, storageDir: dir })
    || (row.storageDir && row.storageDir !== dir))
    throw new InvalidLegacyReview("No matching legacy upload with verified historical location.");
  if (row.firstAttachedAt || row.cleanupStartedAt || row.createdAt.getTime() > now.getTime() - CLEANUP_GRACE_MS
    || row.finalizedAt && row.finalizedAt.getTime() > now.getTime() - CLEANUP_GRACE_MS
    || await db.transaction(tx => referenced(tx, row)))
    throw new InvalidLegacyReview("Image is protected, recent, or already claimed.");
  const objects = options.objects ?? legacyObjects;
  const states = await Promise.all(targets(row).map(path => objects.inspect(dir, path)));
  // Legacy raw uploads lack ownership ACLs. A URL or matching byte count alone
  // is not sufficient provenance: keep those unresolved, never guess.
  if (!states.some(Boolean) || !row.ownerId || states.some(state => state && state.owner !== row.ownerId))
    throw new InvalidLegacyReview("Cannot verify object ownership; keep this image for manual investigation.");
  if (states.some(state => state && (!Number.isFinite(Date.parse(state.updatedAt))
    || Date.parse(state.updatedAt) > now.getTime() - CLEANUP_GRACE_MS)))
    throw new InvalidLegacyReview("Storage object is recent or its age is unknown.");
  if (states[0] && states[0].bytes !== row.size)
    throw new InvalidLegacyReview("Original upload size differs from its historical record.");
  const reviewToken = encode({ objectPath: row.objectPath, storageDir: dir, fingerprint: fingerprint(row),
    expiresAt: now.getTime() + REVIEW_MS, states });
  return { objectPath: row.objectPath, reviewToken, expiresAt: new Date(now.getTime() + REVIEW_MS).toISOString(),
    verifiedBytes: states.reduce((sum, state) => sum + (state?.bytes ?? 0), 0),
    attachmentHistory: "unknown" as const };
}

export async function cleanupSelectedLegacyImages(selections: { objectPath: string; reviewToken: string }[],
  options: { dryRun?: boolean; now?: Date; objects?: LegacyObjects } = {}) {
  if (!selections.length || selections.length > CLEANUP_BATCH_SIZE
    || new Set(selections.map(item => item.objectPath)).size !== selections.length)
    throw new InvalidLegacyReview("Select 1–25 distinct reviewed images.");
  const now = options.now ?? new Date();
  // Validate the entire request before claiming any rows.
  const reviews = selections.map(item => {
    const review = decode(item.reviewToken, now);
    if (review.objectPath !== item.objectPath) throw new InvalidLegacyReview("Selection does not match review.");
    return review;
  });
  const dryRun = options.dryRun ?? true;
  const objects = options.objects ?? legacyObjects;
  const counts = { examined: 0, eligible: 0, deleted: 0, failed: 0, protected: 0 };
  const [audit] = await db.insert(imageCleanupRunsTable).values({ dryRun, ...counts }).returning();
  const started = Date.now();
  for (const review of reviews) {
    if (Date.now() - started >= 30_000) break;
    counts.examined++;
    try {
      // Same row lock as completion and product attachment. Commit the claim
      // before object I/O; never persist inferred storageDir or attachment history.
      const claimed = await db.transaction(async tx => {
        await tx.execute(sql`set local lock_timeout = '2s'`);
        const [row] = await tx.select().from(imageUploadsTable)
          .where(eq(imageUploadsTable.objectPath, review.objectPath)).for("update", { skipLocked: true });
        if (!row || row.deletedAt || row.firstAttachedAt || row.cleanupStartedAt
          || fingerprint(row) !== review.fingerprint || await referenced(tx, row)) {
          counts.protected++;
          return false;
        }
        const states = await Promise.all(targets(row).map(path => objects.inspect(review.storageDir, path)));
        if (JSON.stringify(states) !== JSON.stringify(review.states))
          throw new InvalidLegacyReview("Storage changed after review.");
        counts.eligible++;
        if (!dryRun) await tx.update(imageUploadsTable).set({
          cleanupStartedAt: now, cleanupAttempts: row.cleanupAttempts + 1,
        }).where(eq(imageUploadsTable.objectPath, row.objectPath));
        return !dryRun;
      });
      if (claimed) {
        const deleted = await db.transaction(async tx => {
          await tx.execute(sql`set local lock_timeout = '2s'`);
          const [row] = await tx.select().from(imageUploadsTable)
            .where(eq(imageUploadsTable.objectPath, review.objectPath)).for("update");
          if (!row || row.deletedAt) {
            counts.protected++;
            return false;
          }
          if (row.firstAttachedAt || await referenced(tx, row)) {
            // No object deletion has started. Restore serving for a newly
            // discovered live reference, without inventing historical timestamps.
            await tx.update(imageUploadsTable).set({ cleanupStartedAt: null, cleanupRetryAt: null })
              .where(eq(imageUploadsTable.objectPath, row.objectPath));
            counts.protected++;
            return false;
          }
          // Check both targets before removing either, including reviewed absence.
          const states = await Promise.all(targets(row).map(path => objects.inspect(review.storageDir, path)));
          if (JSON.stringify(states) !== JSON.stringify(review.states))
            throw new InvalidLegacyReview("Storage changed after claim.");
          for (const [index, path] of targets(row).entries()) {
            const state = review.states[index];
            if (state) await objects.remove(review.storageDir, path, state.generation);
          }
          await tx.update(imageUploadsTable).set({ deletedAt: now, ownerId: "", cleanupRetryAt: null })
            .where(eq(imageUploadsTable.objectPath, row.objectPath));
          return true;
        });
        if (deleted) counts.deleted++;
      }
    } catch {
      // Fail closed. A committed claim remains quarantined after failure and
      // is excluded from automatic cleanup; no unverified automatic retry.
      counts.failed++;
    }
    await db.update(imageCleanupRunsTable).set(counts).where(eq(imageCleanupRunsTable.id, audit!.id));
  }
  return { dryRun, ...counts };
}
