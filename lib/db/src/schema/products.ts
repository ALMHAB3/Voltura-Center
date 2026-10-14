import { pgTable, uuid, text, integer, boolean, timestamp, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { categoriesTable } from "./categories";
import { brandsTable } from "./brands";

export const productsTable = pgTable("products", {
  id: uuid("id").primaryKey().defaultRandom(),
  nameArabic: text("name_arabic").notNull(),
  nameEnglish: text("name_english").notNull(),
  descriptionArabic: text("description_arabic").notNull().default(""),
  descriptionEnglish: text("description_english").notNull().default(""),
  slug: text("slug").notNull().unique(),
  sku: text("sku").notNull().unique(),
  categoryId: uuid("category_id").references(() => categoriesTable.id, { onDelete: "set null" }),
  brandId: uuid("brand_id").references(() => brandsTable.id, { onDelete: "set null" }),
  /** Wholesale / purchase price. Admin-only: never returned by public endpoints. */
  costPrice: integer("cost_price").notNull().default(0),
  price: integer("price").notNull(),
  imageUrl: text("image_url"),
  stock: integer("stock").notNull().default(0),
  trending: boolean("trending").notNull().default(false),
  featured: boolean("featured").notNull().default(false),
  tags: text("tags").array().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (table) => [index("products_image_url_idx").on(table.imageUrl)]);
export const insertProductSchema = createInsertSchema(productsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type ProductRecord = typeof productsTable.$inferSelect;