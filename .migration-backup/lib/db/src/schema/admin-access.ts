import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

// The owner lives in configuration, never in the revocable delegation list.
export const adminAccessTable = pgTable("admin_access", {
  email: text("email").primaryKey(),
  grantedBy: text("granted_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const insertAdminAccessSchema = createInsertSchema(adminAccessTable).omit({ createdAt: true });
export type InsertAdminAccess = z.infer<typeof insertAdminAccessSchema>;
export type AdminAccess = typeof adminAccessTable.$inferSelect;
