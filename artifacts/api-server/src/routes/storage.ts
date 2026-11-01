import { Router, type IRouter } from "express";
import { Readable } from "node:stream";
import { and, eq, isNull } from "drizzle-orm";
import { rateLimit } from "express-rate-limit";
import sharp from "sharp";
import { db, imageUploadsTable } from "@workspace/db";
import {
  RequestUploadUrlBody, RequestUploadUrlResponse, CompleteImageUploadBody, CompleteImageUploadResponse,
  InventoryLegacyImagesQueryParams, InventoryLegacyImagesResponse, ReconcileLegacyImageBody,
  ReconcileLegacyImageResponse, CleanupSelectedLegacyImagesBody, CleanupSelectedLegacyImagesResponse,
} from "@workspace/api-zod";
import { requireAdmin, type AdminRequest } from "../middlewares/admin";
import { ObjectStorageService, ObjectNotFoundError } from "../lib/objectStorage";
import {
  inventoryLegacyImages, reconcileLegacyImage, cleanupSelectedLegacyImages, InvalidLegacyReview,
} from "../lib/legacy-image-review";

const router: IRouter = Router();
const storage = new ObjectStorageService();
const uploadLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 40, standardHeaders: "draft-8", legacyHeaders: false });
const uploadPath = /^\/objects\/uploads\/[0-9a-f-]{36}$/i;
const reviewLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 40, standardHeaders: "draft-8", legacyHeaders: false });
router.get("/storage/legacy-images", requireAdmin, async (req, res): Promise<void> => {
  res.set("Cache-Control", "no-store");
  const parsed = InventoryLegacyImagesQueryParams.safeParse(req.query);
  if (!parsed.success) { res.status(400).json({ error: "Invalid inventory cursor." }); return; }
  res.json(InventoryLegacyImagesResponse.parse(await inventoryLegacyImages(parsed.data.after)));
});
router.post("/storage/legacy-images/reconcile", requireAdmin, reviewLimit, async (req, res): Promise<void> => {
  res.set("Cache-Control", "no-store");
  const parsed = ReconcileLegacyImageBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Provide historical location and attachment-history confirmations." }); return; }
  try {
    res.json(ReconcileLegacyImageResponse.parse(await reconcileLegacyImage(parsed.data)));
  } catch (error) {
    // Do not log historical URLs, ownership metadata or storage error payloads.
    res.status(409).json({ error: error instanceof InvalidLegacyReview ? error.message : "Storage verification unavailable. Nothing was changed." });
  }
});
router.post("/storage/legacy-images/cleanup", requireAdmin, reviewLimit, async (req, res): Promise<void> => {
  res.set("Cache-Control", "no-store");
  const parsed = CleanupSelectedLegacyImagesBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Select 1–25 explicitly reviewed images." }); return; }
  if (!parsed.data.dryRun && !parsed.data.confirmDeletion) {
    res.status(400).json({ error: "Explicit confirmation is required for permanent deletion." }); return;
  }
  try {
    res.json(CleanupSelectedLegacyImagesResponse.parse(await cleanupSelectedLegacyImages(parsed.data.selections, {
      dryRun: parsed.data.dryRun,
    })));
  } catch (error) {
    res.status(409).json({ error: error instanceof InvalidLegacyReview ? error.message : "Cleanup unavailable. Review audit counts before retrying." });
  }
});
router.post("/storage/uploads/request-url", requireAdmin, uploadLimit, async (req: AdminRequest, res): Promise<void> => {
  const parsed = RequestUploadUrlBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Choose a JPEG, PNG or WebP image no larger than 5 MB." }); return; }
  const { uploadURL, objectPath } = await storage.getObjectEntityUploadURL();
  await db.insert(imageUploadsTable).values({ objectPath, ownerId: req.adminIdentity!.userId, size: parsed.data.size, contentType: parsed.data.contentType, storageDir: storage.getPrivateObjectDir() });
  res.set("Cache-Control", "no-store").json(RequestUploadUrlResponse.parse({ uploadURL, objectPath }));
});
router.post("/storage/uploads/complete", requireAdmin, async (req: AdminRequest, res): Promise<void> => {
  const parsed = CompleteImageUploadBody.safeParse(req.body);
  if (!parsed.success || !uploadPath.test(parsed.data.objectPath)) { res.status(400).json({ error: "Invalid image upload." }); return; }
  try {
    const imageUrl = await db.transaction(async (tx) => {
      const [upload] = await tx.select().from(imageUploadsTable).where(and(eq(imageUploadsTable.objectPath, parsed.data.objectPath), eq(imageUploadsTable.ownerId, req.adminIdentity!.userId))).for("update");
      if (!upload) throw new InvalidImage("This upload does not belong to your administrator account.");
      if (upload.cleanupStartedAt || upload.deletedAt) throw new InvalidImage("This upload has expired. Please upload the image again.");
      if (upload.imagePath) return upload.imagePath;
      if (!upload.storageDir) throw new InvalidImage("This legacy upload has no verified storage location. Please upload the image again.");
      if (upload.storageDir && upload.storageDir !== storage.getPrivateObjectDir()) throw new InvalidImage("Upload storage has changed. Please upload the image again.");
      const source = await storage.getObjectEntityFile(upload.objectPath);
      const size = source.size;
      if (!Number.isFinite(size) || size !== upload.size || size > 5242880) throw new InvalidImage("The uploaded image size is invalid.");
      const sourceResponse = await storage.downloadObject(source, 0);
      const bytes = Buffer.from(await sourceResponse.arrayBuffer());
      let optimized: Buffer;
      try {
        const image = sharp(bytes, { limitInputPixels: 36000000 });
        const details = await image.metadata();
        if (!["jpeg", "png", "webp"].includes(details.format ?? "") || (details.pages ?? 1) > 1) throw new Error("Unsupported image");
        optimized = await image.rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
      } catch { throw new InvalidImage("Choose a valid, non-animated JPEG, PNG or WebP image."); }
      const imagePath = upload.objectPath.replace("/uploads/", "/images/");
      await storage.uploadObject(imagePath, optimized, "image/webp");
      await tx.update(imageUploadsTable).set({ imagePath, finalizedAt: new Date() }).where(eq(imageUploadsTable.objectPath, upload.objectPath));
      // The durable finalization marker enrolls this source in independent
      // cleanup, even after attachment. Do not delete while the signed PUT URL
      // can recreate it, or make storage failures roll back a finalized image.
      return imagePath;
    });
    res.json(CompleteImageUploadResponse.parse({ imageUrl }));
  } catch (error) {
    if (error instanceof InvalidImage || error instanceof ObjectNotFoundError) { res.status(400).json({ error: error.message }); return; }
    throw error;
  }
});
router.get("/storage/objects/{*objectPath}", async (req, res): Promise<void> => {
  const path = "/objects/" + (Array.isArray(req.params.objectPath) ? req.params.objectPath.join("/") : req.params.objectPath);
  if (!/^\/objects\/images\/[0-9a-f-]{36}$/i.test(path)) { res.status(404).end(); return; }
  const [upload] = await db.select({ path: imageUploadsTable.imagePath }).from(imageUploadsTable).where(and(
    eq(imageUploadsTable.imagePath, path), isNull(imageUploadsTable.deletedAt), isNull(imageUploadsTable.cleanupStartedAt),
  ));
  if (!upload) { res.status(404).end(); return; }
  try {
    const file = await storage.getObjectEntityFile(path);
    const response = await storage.downloadObject(file, 86400);
    response.headers.forEach((value, key) => res.set(key, value));
    res.set("X-Content-Type-Options", "nosniff");
    if (response.body) Readable.fromWeb(response.body as import("node:stream/web").ReadableStream).on("error", (error) => { req.log.error({ err: error }, "Image stream failed"); res.destroy(); }).pipe(res);
    else res.end();
  } catch (error) {
    if (error instanceof ObjectNotFoundError) { res.status(404).end(); return; }
    throw error;
  }
});
class InvalidImage extends Error {}
export default router;
