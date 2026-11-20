import { and, asc, eq, isNull, lt, lte, or, sql } from "drizzle-orm";
import { db, imageCleanupRunsTable, imageUploadsTable, type ImageUploadRecord } from "@workspace/db";
import { IMAGE_UPLOAD_URL_TTL_SECONDS, ObjectStorageService } from "./objectStorage";
import type { ImageTransaction } from "./product-image";

export const CLEANUP_GRACE_MS = 7 * 24 * 60 * 60 * 1000;
export const CLEANUP_BATCH_SIZE = 25;
export const TEMPORARY_CLEANUP_MAX_ATTEMPTS = 5;
const BUDGET_MS = 30_000;
const uuidPath = /^\/objects\/uploads\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface CleanupObjects {
  remove(storageDir: string, path: string): Promise<void>;
}

const storage = new ObjectStorageService();
export const cleanupObjects: CleanupObjects = {
  async remove(storageDir, path) {
    await storage.removeObject(storageDir, path);
  },
};

export function managed(upload: ImageUploadRecord): boolean {
  return upload.storageDir === storage.getPrivateObjectDir()
    && uuidPath.test(upload.objectPath)
    && (!upload.imagePath || upload.imagePath === upload.objectPath.replace("/uploads/", "/images/"));
}

export async function referenced(tx: ImageTransaction, upload: ImageUploadRecord, temporaryOnly = false) {
  const image = upload.objectPath.replace("/uploads/", "/images/");
  const result = await tx.execute(sql`SELECT id FROM public.product_images WHERE
    (${temporaryOnly} = false AND strpos(replace(lower(storage_path),'%2f','/'),${image.toLowerCase()})>0)
    OR strpos(replace(lower(storage_path),'%2f','/'),${upload.objectPath.toLowerCase()})>0 LIMIT 1`);
  if (result.rows.length > 0) return true;
  // Hero slides and brand logos keep their image paths in storefront settings, not product_images.
  const settings = await tx.execute(sql`SELECT key FROM public.settings
    WHERE key IN ('voltura.web.heroSlides','voltura.web.brandLogos') AND (
      (${temporaryOnly} = false AND strpos(replace(lower(value::text),'%2f','/'),${image.toLowerCase()})>0)
      OR strpos(replace(lower(value::text),'%2f','/'),${upload.objectPath.toLowerCase()})>0) LIMIT 1`);
  return settings.rows.length > 0;
}

export async function runImageCleanup(options: {
  dryRun?: boolean;
  now?: Date;
  objects?: CleanupObjects;
} = {}) {
  const dryRun = options.dryRun ?? true;
  const now = options.now ?? new Date();
  const cutoff = new Date(now.getTime() - CLEANUP_GRACE_MS);
  const objects = options.objects ?? cleanupObjects;
  const counts = { examined: 0, eligible: 0, deleted: 0, failed: 0, protected: 0 };
  const started = Date.now();
  // Persist an audit row even if the process dies during the run.
  const [audit] = await db.insert(imageCleanupRunsTable).values({ dryRun, ...counts }).returning();
  const candidates = await db.select({ path: imageUploadsTable.objectPath }).from(imageUploadsTable)
    .where(and(
      isNull(imageUploadsTable.deletedAt), isNull(imageUploadsTable.firstAttachedAt),
      sql`${imageUploadsTable.storageDir} is not null`,
      // A derived image without a completion timestamp has unknown legacy history.
      or(isNull(imageUploadsTable.imagePath), sql`${imageUploadsTable.finalizedAt} is not null`),
      lte(imageUploadsTable.createdAt, cutoff),
      or(isNull(imageUploadsTable.finalizedAt), lte(imageUploadsTable.finalizedAt, cutoff)),
      or(isNull(imageUploadsTable.cleanupRetryAt), lte(imageUploadsTable.cleanupRetryAt, now)),
    )).orderBy(asc(imageUploadsTable.createdAt)).limit(CLEANUP_BATCH_SIZE);

  for (const candidate of candidates) {
    if (Date.now() - started >= BUDGET_MS) break;
    counts.examined++;
    // Claim is COMMITTED before external deletion. A crash cannot reopen attachment.
    const claimed = await db.transaction(async (tx) => {
      await tx.execute(sql`set local lock_timeout = '2s'`);
      const [upload] = await tx.select().from(imageUploadsTable)
        .where(eq(imageUploadsTable.objectPath, candidate.path)).for("update", { skipLocked: true });
      if (!upload || upload.deletedAt || upload.firstAttachedAt
        || (upload.imagePath && !upload.finalizedAt)
        || upload.createdAt > cutoff || (upload.finalizedAt && upload.finalizedAt > cutoff)
        || (upload.cleanupRetryAt && upload.cleanupRetryAt > now) || !managed(upload)) return;
      if (await referenced(tx, upload)) {
        if (!dryRun) await tx.update(imageUploadsTable).set({ firstAttachedAt: now })
          .where(eq(imageUploadsTable.objectPath, upload.objectPath));
        counts.protected++;
        return;
      }
      counts.eligible++;
      if (!dryRun) await tx.update(imageUploadsTable).set({
        cleanupStartedAt: upload.cleanupStartedAt ?? now,
        // Lease survives a crash, and bounds retries across concurrent workers.
        cleanupRetryAt: new Date(now.getTime() + 60 * 60 * 1000),
        cleanupAttempts: upload.cleanupAttempts + 1,
      }).where(eq(imageUploadsTable.objectPath, upload.objectPath));
      return upload;
    });
    if (claimed && !dryRun) {
      try {
        const deleted = await db.transaction(async (tx) => {
          await tx.execute(sql`set local lock_timeout = '2s'`);
          const [upload] = await tx.select().from(imageUploadsTable)
            .where(eq(imageUploadsTable.objectPath, claimed.objectPath)).for("update");
          if (!upload || upload.deletedAt) return;
          // Recheck immediately before deletion, with the attachment lock held.
          if (upload.firstAttachedAt || await referenced(tx, upload)) {
            await tx.update(imageUploadsTable).set({ firstAttachedAt: now, cleanupStartedAt: null, cleanupRetryAt: null })
              .where(eq(imageUploadsTable.objectPath, upload.objectPath));
            counts.protected++;
            return;
          }
          // Pending completion can have written a derived image before rolling back.
          await objects.remove(upload.storageDir!, upload.objectPath.replace("/uploads/", "/images/"));
          await objects.remove(upload.storageDir!, upload.objectPath);
          await tx.update(imageUploadsTable).set({ deletedAt: now, ownerId: "", cleanupRetryAt: null })
            .where(eq(imageUploadsTable.objectPath, upload.objectPath));
          return true;
        });
        if (deleted) counts.deleted++;
      } catch {
        counts.failed++;
        const delay = Math.min(24, 2 ** Math.min(claimed.cleanupAttempts, 5)) * 60 * 60 * 1000;
        await db.update(imageUploadsTable).set({ cleanupRetryAt: new Date(now.getTime() + delay) })
          .where(eq(imageUploadsTable.objectPath, claimed.objectPath));
      }
    }
    await db.update(imageCleanupRunsTable).set(counts).where(eq(imageCleanupRunsTable.id, audit!.id));
  }
  const temporary = await cleanupTemporaryOriginals({ dryRun, now, objects, started, auditId: audit!.id });
  return { dryRun, ...counts, temporary };
}

// Finalized images are never deletion targets in this lane. Permanent
// firstAttachedAt protection belongs to orphan cleanup, not temporary originals.
async function cleanupTemporaryOriginals(options: {
  dryRun: boolean; now: Date; objects: CleanupObjects; started: number; auditId: string;
}) {
  const { dryRun, now, objects, started, auditId } = options;
  const cutoff = new Date(now.getTime() - CLEANUP_GRACE_MS);
  // Include the signed PUT lifetime before the grace window: a still-valid URL
  // must not recreate an original after cleanup has recorded success.
  const sourceCutoff = new Date(cutoff.getTime() - IMAGE_UPLOAD_URL_TTL_SECONDS * 1000);
  const counts = { examined: 0, eligible: 0, deleted: 0, failed: 0, protected: 0, exhausted: 0 };
  const candidates = await db.select({ path: imageUploadsTable.objectPath }).from(imageUploadsTable)
    .where(and(
      isNull(imageUploadsTable.deletedAt), isNull(imageUploadsTable.cleanupStartedAt),
      isNull(imageUploadsTable.temporaryDeletedAt),
      sql`${imageUploadsTable.storageDir} is not null`,
      sql`${imageUploadsTable.imagePath} is not null`,
      lte(imageUploadsTable.finalizedAt, cutoff), lte(imageUploadsTable.createdAt, sourceCutoff),
      lt(imageUploadsTable.temporaryCleanupAttempts, TEMPORARY_CLEANUP_MAX_ATTEMPTS),
      or(isNull(imageUploadsTable.temporaryCleanupRetryAt), lte(imageUploadsTable.temporaryCleanupRetryAt, now)),
    )).orderBy(asc(imageUploadsTable.createdAt), asc(imageUploadsTable.objectPath)).limit(CLEANUP_BATCH_SIZE);

  const eligible = (upload: ImageUploadRecord) => managed(upload) && !!upload.imagePath && !!upload.finalizedAt
    && upload.finalizedAt <= cutoff && upload.createdAt <= sourceCutoff
    && !upload.deletedAt && !upload.cleanupStartedAt && !upload.temporaryDeletedAt;

  for (const candidate of candidates) {
    if (Date.now() - started >= BUDGET_MS) break;
    counts.examined++;
    const claimed = await db.transaction(async tx => {
      await tx.execute(sql`set local lock_timeout = '2s'`);
      const [upload] = await tx.select().from(imageUploadsTable)
        .where(eq(imageUploadsTable.objectPath, candidate.path)).for("update", { skipLocked: true });
      if (!upload || !eligible(upload) || upload.temporaryCleanupAttempts >= TEMPORARY_CLEANUP_MAX_ATTEMPTS
        || (upload.temporaryCleanupRetryAt && upload.temporaryCleanupRetryAt > now)) return;
      if (await referenced(tx, upload, true)) { counts.protected++; return; }
      counts.eligible++;
      if (dryRun) return;
      const attempts = upload.temporaryCleanupAttempts + 1;
      const retryAt = new Date(now.getTime() + Math.min(24, 2 ** (attempts - 1)) * 60 * 60 * 1000);
      // Commit the attempt/lease before storage I/O, so failures or process death
      // cannot bypass the retry limit. Never set the orphan quarantine fields.
      await tx.update(imageUploadsTable).set({
        temporaryCleanupAttempts: attempts, temporaryCleanupRetryAt: retryAt,
      }).where(eq(imageUploadsTable.objectPath, upload.objectPath));
      return { path: upload.objectPath, attempts, retryAt };
    });
    if (claimed) {
      try {
        const deleted = await db.transaction(async tx => {
          await tx.execute(sql`set local lock_timeout = '2s'`);
          const [upload] = await tx.select().from(imageUploadsTable)
            .where(eq(imageUploadsTable.objectPath, claimed.path)).for("update");
          // A later worker, orphan deletion or reconciliation may have won.
          if (!upload || !eligible(upload) || upload.temporaryCleanupAttempts !== claimed.attempts
            || upload.temporaryCleanupRetryAt?.getTime() !== claimed.retryAt.getTime()) return;
          if (await referenced(tx, upload, true)) { counts.protected++; return; }
          await objects.remove(upload.storageDir!, upload.objectPath);
          await tx.update(imageUploadsTable).set({
            temporaryDeletedAt: now, temporaryCleanupRetryAt: null,
          }).where(eq(imageUploadsTable.objectPath, upload.objectPath));
          return true;
        });
        if (deleted) counts.deleted++;
      } catch {
        // No paths, owners, signed URLs or storage error payloads in the audit.
        counts.failed++;
        if (claimed.attempts === TEMPORARY_CLEANUP_MAX_ATTEMPTS) counts.exhausted++;
      }
    }
    await db.update(imageCleanupRunsTable).set({
      temporaryExamined: counts.examined, temporaryEligible: counts.eligible,
      temporaryDeleted: counts.deleted, temporaryFailed: counts.failed,
      temporaryProtected: counts.protected, temporaryExhausted: counts.exhausted,
    }).where(eq(imageCleanupRunsTable.id, auditId));
  }
  return counts;
}
