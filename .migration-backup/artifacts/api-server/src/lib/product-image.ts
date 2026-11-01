import { eq } from "drizzle-orm";
import { db, imageUploadsTable } from "@workspace/db";

export type ImageTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
export class InvalidProductImage extends Error {}

// Keep this lock until the product write commits. Cleanup takes the same lock.
export async function attachProductImage(tx: ImageTransaction, imageUrl: string | null | undefined) {
  // Absolute serving URLs must not bypass the lock protecting canonical paths.
  let canonical = imageUrl;
  if (imageUrl?.startsWith("https://")) {
    try {
      const path = decodeURIComponent(new URL(imageUrl).pathname);
      const match = path.match(/\/objects\/(?:images|uploads)\/[^/]+$/i);
      if (match) canonical = match[0];
    } catch { throw new InvalidProductImage("Choose a valid product image."); }
  }
  if (canonical?.startsWith("/objects/")) {
    const [upload] = await tx.select().from(imageUploadsTable)
      .where(eq(imageUploadsTable.imagePath, canonical)).for("update");
    if (!upload || upload.cleanupStartedAt || upload.deletedAt) {
      throw new InvalidProductImage("Choose a successfully uploaded product image.");
    }
    if (!upload.firstAttachedAt) {
      await tx.update(imageUploadsTable).set({ firstAttachedAt: new Date() })
        .where(eq(imageUploadsTable.objectPath, upload.objectPath));
    }
    return canonical;
  }
  if (imageUrl != null && !/^\/images\/[a-zA-Z0-9._-]+$/.test(imageUrl) && !/^https:\/\/[^/]+\//.test(imageUrl)) {
    throw new InvalidProductImage("Choose a successfully uploaded product image.");
  }
  return imageUrl;
}
