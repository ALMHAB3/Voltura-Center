import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, productsTable, tagsTable } from "@workspace/db";
import {
  ListProductsQueryParams, ListProductsResponse, GetProductParams, GetProductResponse,
  ListAdminProductsQueryParams, ListAdminProductsResponse,
  CreateProductBody, CreateProductResponse, UpdateProductBody, UpdateProductParams, UpdateProductResponse, DeleteProductParams,
} from "@workspace/api-zod";
import { requireAdmin } from "../middlewares/admin";
import { getProductById, queryProducts } from "../lib/catalog";
import { attachProductImage, InvalidProductImage } from "../lib/product-image";

const router: IRouter = Router();
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

router.get("/products", async (req, res): Promise<void> => {
  const query: Record<string, unknown> = { ...req.query };
  for (const key of ["productIds", "categoryIds", "brandIds", "tags"]) {
    const value = query[key] ?? query[`${key}[]`];
    if (value !== undefined) query[key] = Array.isArray(value) ? value : [value];
  }
  for (const key of ["inStock", "trending"]) {
    if (query[key] === "true") query[key] = true;
    else if (query[key] === "false") query[key] = false;
    else if (query[key] !== undefined) { res.status(400).json({ error: "Invalid availability filter." }); return; }
  }
  const parsed = ListProductsQueryParams.safeParse(query);
  if (!parsed.success || [parsed.success ? parsed.data.productIds : [], parsed.success ? parsed.data.categoryIds : [], parsed.success ? parsed.data.brandIds : []].flat().some((id) => id !== undefined && !uuid.test(id))) {
    res.status(400).json({ error: "Invalid product filters." }); return;
  }
  if (parsed.data.minPrice !== undefined && parsed.data.maxPrice !== undefined && parsed.data.minPrice > parsed.data.maxPrice) {
    res.status(400).json({ error: "Minimum price must not exceed maximum price." }); return;
  }
  res.json(ListProductsResponse.parse(await queryProducts(parsed.data)));
});

router.get("/products/:id", async (req, res): Promise<void> => {
  const parsed = GetProductParams.safeParse(req.params);
  if (!parsed.success || !uuid.test(parsed.data.id)) { res.status(400).json({ error: "Invalid product identifier." }); return; }
  const product = await getProductById(parsed.data.id);
  if (!product) { res.status(404).json({ error: "Product not found." }); return; }
  res.json(GetProductResponse.parse(product));
});

router.get("/admin/products", requireAdmin, async (req, res): Promise<void> => {
  const parsed = ListAdminProductsQueryParams.safeParse(req.query);
  if (!parsed.success) { res.status(400).json({ error: "Invalid product query." }); return; }
  res.json(ListAdminProductsResponse.parse(await queryProducts(parsed.data)));
});

async function validTags(tags: string[] | undefined) {
  if (!tags?.length) return true;
  const rows = await db.select({ slug: tagsTable.slug }).from(tagsTable);
  const allowed = new Set(rows.map((row) => row.slug));
  return tags.every((tag) => allowed.has(tag));
}

router.post("/admin/products", requireAdmin, async (req, res): Promise<void> => {
  const parsed = CreateProductBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Please check the product fields." }); return; }
  if (!await validTags(parsed.data.tags)) { res.status(400).json({ error: "A selected tag does not exist." }); return; }
  let product;
  try {
    product = await db.transaction(async (tx) => {
      const imageUrl = await attachProductImage(tx, parsed.data.imageUrl);
      const [created] = await tx.insert(productsTable).values({ ...parsed.data, imageUrl }).returning();
      return created!;
    });
  } catch (error) {
    if (error instanceof InvalidProductImage) { res.status(400).json({ error: error.message }); return; }
    throw error;
  }
  res.status(201).json(CreateProductResponse.parse(await getProductById(product!.id)));
});

router.patch("/admin/products/:id", requireAdmin, async (req, res): Promise<void> => {
  const params = UpdateProductParams.safeParse(req.params);
  const parsed = UpdateProductBody.safeParse(req.body);
  if (!params.success || !uuid.test(params.data.id) || !parsed.success || !Object.keys(parsed.data).length) { res.status(400).json({ error: "Invalid product update." }); return; }
  if (!await validTags(parsed.data.tags)) { res.status(400).json({ error: "A selected tag does not exist." }); return; }
  let updated;
  try {
    updated = await db.transaction(async (tx) => {
      const imageUrl = await attachProductImage(tx, parsed.data.imageUrl);
      const [product] = await tx.update(productsTable).set({ ...parsed.data, imageUrl }).where(eq(productsTable.id, params.data.id)).returning();
      // Roll back the attachment marker if no product was updated.
      if (!product) throw new ProductNotFound();
      return product;
    });
  } catch (error) {
    if (error instanceof InvalidProductImage) { res.status(400).json({ error: error.message }); return; }
    if (error instanceof ProductNotFound) { res.status(404).json({ error: "Product not found." }); return; }
    throw error;
  }
  if (!updated) { res.status(404).json({ error: "Product not found." }); return; }
  res.json(UpdateProductResponse.parse(await getProductById(updated.id)));
});

router.delete("/admin/products/:id", requireAdmin, async (req, res): Promise<void> => {
  const params = DeleteProductParams.safeParse(req.params);
  if (!params.success || !uuid.test(params.data.id)) { res.status(400).json({ error: "Invalid product identifier." }); return; }
  const rows = await db.delete(productsTable).where(eq(productsTable.id, params.data.id)).returning({ id: productsTable.id });
  if (!rows.length) { res.status(404).json({ error: "Product not found." }); return; }
  res.sendStatus(204);
});
export default router;
class ProductNotFound extends Error {}