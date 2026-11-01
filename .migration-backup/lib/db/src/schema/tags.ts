import { pgTable, uuid, text } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

export const tagsTable = pgTable("tags", {
  id: uuid("id").primaryKey().defaultRandom(),
  nameArabic: text("name_arabic").notNull(),
  nameEnglish: text("name_english").notNull(),
  slug: text("slug").notNull().unique(),
  tagGroup: text("tag_group").notNull().default("specs"),
});
export const insertTagSchema = createInsertSchema(tagsTable).omit({ id: true });
export type Tag = typeof tagsTable.$inferSelect;