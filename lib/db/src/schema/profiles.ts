import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core";

/** One row per registered customer. `id` is the Supabase Auth user id (auth.users.id). */
export const profilesTable = pgTable("profiles", {
  id: uuid("id").primaryKey(),
  fullName: text("full_name").notNull().default(""),
  phone: text("phone").notNull().default(""),
  email: text("email").notNull().default(""),
  /** Either one of the listed Libyan cities or a custom city typed by the customer. */
  city: text("city").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export type ProfileRecord = typeof profilesTable.$inferSelect;
