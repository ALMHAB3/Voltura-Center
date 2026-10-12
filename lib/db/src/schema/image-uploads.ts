import { pgTable, text, integer, timestamp, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
export const imageUploadsTable = pgTable("image_uploads", {
  objectPath: text("object_path").primaryKey(),
  ownerId: text("owner_id").notNull(),
  size: integer("size").notNull(),
  contentType: text("content_type").notNull(),
  imagePath: text("image_path").unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  // Null on legacy images means unknown completion/attachment history,
  // NOT evidence that the image was never finalized or attached.
  finalizedAt: timestamp("finalized_at", { withTimezone: true }),
  firstAttachedAt: timestamp("first_attached_at", { withTimezone: true }),
  // Null for legacy rows: never infer a bucket from today's environment.
  storageDir: text("storage_dir"),
  cleanupStartedAt: timestamp("cleanup_started_at", { withTimezone: true }),
  cleanupAttempts: integer("cleanup_attempts").notNull().default(0),
  cleanupRetryAt: timestamp("cleanup_retry_at", { withTimezone: true }),
  // Independent of orphan quarantine: these never disable attachment or serving.
  temporaryCleanupAttempts: integer("temporary_cleanup_attempts").notNull().default(0),
  temporaryCleanupRetryAt: timestamp("temporary_cleanup_retry_at", { withTimezone: true }),
  temporaryDeletedAt: timestamp("temporary_deleted_at", { withTimezone: true }),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
}, (table) => [
  index("image_uploads_cleanup_idx").on(table.deletedAt, table.firstAttachedAt, table.createdAt),
  index("image_uploads_temporary_cleanup_idx").on(table.temporaryDeletedAt, table.temporaryCleanupRetryAt),
]);
export const insertImageUploadSchema = createInsertSchema(imageUploadsTable).omit({ createdAt: true });
export type ImageUploadRecord = typeof imageUploadsTable.$inferSelect;
