import { pgTable, uuid, text } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

export const brandsTable = pgTable("brands", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
});
export const insertBrandSchema = createInsertSchema(brandsTable).omit({ id: true });
export type Brand = typeof brandsTable.$inferSelect;