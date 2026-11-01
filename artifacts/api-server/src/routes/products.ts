import { Router, type IRouter } from "express";
import {
  ListProductsQueryParams, ListProductsResponse, GetProductParams, GetProductResponse,
  ListAdminProductsQueryParams, ListAdminProductsResponse,
  CreateProductBody, CreateProductResponse, UpdateProductBody, UpdateProductParams, UpdateProductResponse, DeleteProductParams,
} from "@workspace/api-zod";
import { requireAdmin } from "../middlewares/admin";
import { storeProduct as getProductById, storeProducts as queryProducts, saveProduct, removeProduct } from "../lib/store-catalog";
import { numericId } from "../lib/store-db";

const router: IRouter = Router();
const uuid = numericId;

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

router.post("/admin/products", requireAdmin, async (req, res): Promise<void> => {
  const parsed = CreateProductBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Please check the product fields." }); return; }
  res.status(201).json(CreateProductResponse.parse(await saveProduct(null, parsed.data)));
});

router.patch("/admin/products/:id", requireAdmin, async (req, res): Promise<void> => {
  const params = UpdateProductParams.safeParse(req.params);
  const parsed = UpdateProductBody.safeParse(req.body);
  if (!params.success || !uuid.test(params.data.id) || !parsed.success || !Object.keys(parsed.data).length) { res.status(400).json({ error: "Invalid product update." }); return; }
  res.json(UpdateProductResponse.parse(await saveProduct(params.data.id, parsed.data)));
});

router.delete("/admin/products/:id", requireAdmin, async (req, res): Promise<void> => {
  const params = DeleteProductParams.safeParse(req.params);
  if (!params.success || !uuid.test(params.data.id)) { res.status(400).json({ error: "Invalid product identifier." }); return; }
  await removeProduct(params.data.id);
  res.sendStatus(204);
});
export default router;