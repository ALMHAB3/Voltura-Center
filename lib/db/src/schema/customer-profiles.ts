import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
export const customerProfilesTable = pgTable("customer_profiles", {
  userId: text("user_id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull(),
  city: text("city").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});
export const insertCustomerProfileSchema = createInsertSchema(customerProfilesTable).omit({ updatedAt: true });
export type CustomerProfileRecord = typeof customerProfilesTable.$inferSelect;
