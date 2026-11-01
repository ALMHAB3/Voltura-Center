import { and, arrayOverlaps, asc, desc, eq, gte, ilike, inArray, lte, or, sql, type SQL } from "drizzle-orm";
import { db, productsTable, categoriesTable, brandsTable } from "@workspace/db";

export type ProductFilters = {
  q?: string; productIds?: string[]; categoryIds?: string[]; brandIds?: string[]; tags?: string[];
  inStock?: boolean; trending?: boolean; minPrice?: number; maxPrice?: number;
  sort?: string; limit: number; offset: number;
};

const productSelection = {
  product: productsTable,
  categoryNameArabic: categoriesTable.nameArabic,
  categoryNameEnglish: categoriesTable.nameEnglish,
  brandName: brandsTable.name,
};

function flattenProduct(row: {
  product: typeof productsTable.$inferSelect;
  categoryNameArabic: string | null; categoryNameEnglish: string | null; brandName: string | null;
}) {
  return { ...row.product, createdAt: row.product.createdAt.toISOString(), categoryNameArabic: row.categoryNameArabic, categoryNameEnglish: row.categoryNameEnglish, brandName: row.brandName };
}

export async function getProductById(id: string) {
  const rows = await db.select(productSelection).from(productsTable)
    .leftJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id))
    .leftJoin(brandsTable, eq(productsTable.brandId, brandsTable.id))
    .where(eq(productsTable.id, id));
  return rows[0] ? flattenProduct(rows[0]) : null;
}

export async function queryProducts(filters: ProductFilters) {
  const conditions: SQL[] = [];
  if (filters.productIds?.length) conditions.push(inArray(productsTable.id, filters.productIds));
  if (filters.q) conditions.push(or(ilike(productsTable.nameArabic, `%${filters.q}%`), ilike(productsTable.nameEnglish, `%${filters.q}%`), ilike(productsTable.sku, `%${filters.q}%`))!);
  if (filters.categoryIds?.length) conditions.push(inArray(productsTable.categoryId, filters.categoryIds));
  if (filters.brandIds?.length) conditions.push(inArray(productsTable.brandId, filters.brandIds));
  if (filters.tags?.length) conditions.push(arrayOverlaps(productsTable.tags, filters.tags));
  if (filters.inStock) conditions.push(gte(productsTable.stock, 1));
  if (filters.trending) conditions.push(eq(productsTable.trending, true));
  if (filters.minPrice !== undefined) conditions.push(gte(productsTable.price, filters.minPrice));
  if (filters.maxPrice !== undefined) conditions.push(lte(productsTable.price, filters.maxPrice));
  const where = and(...conditions);
  const order = filters.sort === "price-asc" ? [asc(productsTable.price)] :
    filters.sort === "price-desc" ? [desc(productsTable.price)] :
    filters.sort === "newest" ? [desc(productsTable.createdAt)] :
    [desc(productsTable.featured), desc(productsTable.trending), desc(productsTable.createdAt)];
  const [rows, counts] = await Promise.all([
    db.select(productSelection).from(productsTable)
      .leftJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id))
      .leftJoin(brandsTable, eq(productsTable.brandId, brandsTable.id))
      .where(where).orderBy(...order, asc(productsTable.id)).limit(filters.limit).offset(filters.offset),
    db.select({ total: sql<number>`count(*)::int` }).from(productsTable).where(where),
  ]);
  return { items: rows.map(flattenProduct), total: counts[0]?.total ?? 0 };
}