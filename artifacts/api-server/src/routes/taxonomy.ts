import { Router, type IRouter } from "express";
import { pool } from "@workspace/db";
import { z, type ZodType } from "zod";
import {
  ListCategoriesResponse, ListBrandsResponse, ListTagsResponse,
  ListAdminCategoriesResponse, CreateCategoryBody, CreateCategoryResponse, UpdateCategoryBody, UpdateCategoryResponse, UpdateCategoryParams, DeleteCategoryParams,
  ListAdminBrandsResponse, CreateBrandBody, CreateBrandResponse, UpdateBrandBody, UpdateBrandResponse, UpdateBrandParams, DeleteBrandParams,
  ListAdminTagsResponse, CreateTagBody, CreateTagResponse, UpdateTagBody, UpdateTagResponse, UpdateTagParams, DeleteTagParams,
} from "@workspace/api-zod";
import { requireAdmin } from "../middlewares/admin";

const router: IRouter = Router();
const uuid = z.string().uuid();
type Definition = {
  table: "categories" | "brands" | "tags";
  fields: Record<string, string>; order: string;
  publicList: ZodType; adminList: ZodType; create: ZodType; created: ZodType; update: ZodType; updated: ZodType; updateParams: ZodType; deleteParams: ZodType;
};
const definitions: Definition[] = [
  { table: "categories", fields: { nameArabic: "name_arabic", nameEnglish: "name_english", slug: "slug", sortOrder: "sort_order" }, order: "sort_order, name_english", publicList: ListCategoriesResponse, adminList: ListAdminCategoriesResponse, create: CreateCategoryBody, created: CreateCategoryResponse, update: UpdateCategoryBody, updated: UpdateCategoryResponse, updateParams: UpdateCategoryParams, deleteParams: DeleteCategoryParams },
  { table: "brands", fields: { name: "name", slug: "slug" }, order: "name", publicList: ListBrandsResponse, adminList: ListAdminBrandsResponse, create: CreateBrandBody, created: CreateBrandResponse, update: UpdateBrandBody, updated: UpdateBrandResponse, updateParams: UpdateBrandParams, deleteParams: DeleteBrandParams },
  { table: "tags", fields: { nameArabic: "name_arabic", nameEnglish: "name_english", slug: "slug", tagGroup: "tag_group" }, order: "tag_group, name_english", publicList: ListTagsResponse, adminList: ListAdminTagsResponse, create: CreateTagBody, created: CreateTagResponse, update: UpdateTagBody, updated: UpdateTagResponse, updateParams: UpdateTagParams, deleteParams: DeleteTagParams },
];
for (const definition of definitions) {
  // SQL identifiers come only from the fixed definitions above; values are bound.
  const columns = `id, ${Object.entries(definition.fields).map(([property, column]) => `${column} AS "${property}"`).join(", ")}`;
  router.get(`/${definition.table}`, async (_req, res): Promise<void> => {
    const result = await pool.query(`SELECT ${columns} FROM ${definition.table} ORDER BY ${definition.order}`);
    res.json(definition.publicList.parse(result.rows));
  });
  router.get(`/admin/${definition.table}`, requireAdmin, async (_req, res): Promise<void> => {
    const result = await pool.query(`SELECT ${columns} FROM ${definition.table} ORDER BY ${definition.order}`);
    res.json(definition.adminList.parse(result.rows));
  });
  router.post(`/admin/${definition.table}`, requireAdmin, async (req, res): Promise<void> => {
    const parsed = definition.create.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: "Please check all required fields." }); return; }
    const entries = Object.entries(parsed.data as Record<string, unknown>).filter(([key]) => definition.fields[key]);
    const result = await pool.query(
      `INSERT INTO ${definition.table} (${entries.map(([key]) => definition.fields[key]).join(",")}) VALUES (${entries.map((_, index) => `$${index + 1}`).join(",")}) RETURNING ${columns}`,
      entries.map(([, value]) => value),
    );
    res.status(201).json(definition.created.parse(result.rows[0]));
  });
  router.patch(`/admin/${definition.table}/:id`, requireAdmin, async (req, res): Promise<void> => {
    const params = definition.updateParams.safeParse(req.params);
    const parsed = definition.update.safeParse(req.body);
    if (!params.success || !uuid.safeParse(req.params.id).success || !parsed.success) { res.status(400).json({ error: "Invalid update." }); return; }
    const entries = Object.entries(parsed.data as Record<string, unknown>).filter(([key]) => definition.fields[key]);
    if (!entries.length) { res.status(400).json({ error: "No fields to update." }); return; }
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const previous = await client.query(`SELECT slug FROM ${definition.table} WHERE id=$1 FOR UPDATE`, [req.params.id]);
      if (!previous.rows.length) { await client.query("ROLLBACK"); res.status(404).json({ error: "Record not found." }); return; }
      const result = await client.query(
        `UPDATE ${definition.table} SET ${entries.map(([key], index) => `${definition.fields[key]}=$${index + 1}`).join(",")} WHERE id=$${entries.length + 1} RETURNING ${columns}`,
        [...entries.map(([, value]) => value), req.params.id],
      );
      if (definition.table === "tags" && result.rows[0].slug !== previous.rows[0].slug) {
        await client.query("UPDATE products SET tags=array_replace(tags,$1,$2) WHERE $1=ANY(tags)", [previous.rows[0].slug, result.rows[0].slug]);
      }
      await client.query("COMMIT");
      res.json(definition.updated.parse(result.rows[0]));
    } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  });
  router.delete(`/admin/${definition.table}/:id`, requireAdmin, async (req, res): Promise<void> => {
    const params = definition.deleteParams.safeParse(req.params);
    if (!params.success || !uuid.safeParse(req.params.id).success) { res.status(400).json({ error: "Invalid identifier." }); return; }
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query(`DELETE FROM ${definition.table} WHERE id=$1 RETURNING slug`, [req.params.id]);
      if (!result.rows.length) { await client.query("ROLLBACK"); res.status(404).json({ error: "Record not found." }); return; }
      if (definition.table === "tags") await client.query("UPDATE products SET tags=array_remove(tags,$1) WHERE $1=ANY(tags)", [result.rows[0].slug]);
      await client.query("COMMIT");
      res.sendStatus(204);
    } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  });
}
export default router;