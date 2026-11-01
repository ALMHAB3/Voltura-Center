import { pgTable, uuid, timestamp, boolean, integer } from "drizzle-orm/pg-core";

// Aggregate audit only: no owner, image path, filename or error payload.
export const imageCleanupRunsTable = pgTable("image_cleanup_runs", {
  id: uuid("id").primaryKey().defaultRandom(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  dryRun: boolean("dry_run").notNull(),
  examined: integer("examined").notNull(),
  eligible: integer("eligible").notNull(),
  deleted: integer("deleted").notNull(),
  failed: integer("failed").notNull(),
  protected: integer("protected").notNull(),
  temporaryExamined: integer("temporary_examined").notNull().default(0),
  temporaryEligible: integer("temporary_eligible").notNull().default(0),
  temporaryDeleted: integer("temporary_deleted").notNull().default(0),
  temporaryFailed: integer("temporary_failed").notNull().default(0),
  temporaryProtected: integer("temporary_protected").notNull().default(0),
  temporaryExhausted: integer("temporary_exhausted").notNull().default(0),
});
