import { Router, type IRouter } from "express";
import { pool } from "@workspace/db";
import { z } from "zod";
import { CreateCategoryBody, UpdateCategoryBody, CreateBrandBody, UpdateBrandBody, CreateTagBody, UpdateTagBody } from "@workspace/api-zod";
import { requireAdmin } from "../middlewares/admin";
import { numericId, StoreError, transaction } from "../lib/store-db";
import { listTags, mutateTags } from "../lib/store-catalog";

const router: IRouter=Router();
const definitions=[
  {table:"categories",fields:{nameArabic:"name_ar",nameEnglish:"name_en",slug:"slug",sortOrder:"sort_order"},order:"sort_order,name_en",create:CreateCategoryBody,update:UpdateCategoryBody},
  {table:"brands",fields:{name:"name",slug:"slug"},order:"name",create:CreateBrandBody,update:UpdateBrandBody},
];
for(const d of definitions) {
  const fields=d.fields as unknown as Record<string,string>;
  const columns=`id::text AS id,${Object.entries(fields).map(([name,column])=>`${column} AS "${name}"`).join(",")}`;
  const list=async (_req:any,res:any)=>res.json((await pool.query(`SELECT ${columns} FROM public.${d.table} WHERE is_active ORDER BY ${d.order}`)).rows);
  router.get(`/${d.table}`,list);
  router.get(`/admin/${d.table}`,requireAdmin,list);
  router.post(`/admin/${d.table}`,requireAdmin,async(req,res)=>{
    const parsed=d.create.safeParse(req.body);
    if(!parsed.success) throw new StoreError("invalid","Please check the required fields.");
    const entries=Object.entries(parsed.data).filter(([key])=>fields[key]);
    const result=await pool.query(`INSERT INTO public.${d.table}(${entries.map(([key])=>fields[key]).join(",")})
      VALUES(${entries.map((_,i)=>`$${i+1}`).join(",")}) RETURNING ${columns}`,entries.map(([,value])=>value));
    res.status(201).json(result.rows[0]);
  });
  router.patch(`/admin/${d.table}/:id`,requireAdmin,async(req,res)=>{
    const parsed=d.update.safeParse(req.body);
    if(!numericId.test(String(req.params.id))||!parsed.success) throw new StoreError("invalid","Invalid update.");
    const entries=Object.entries(parsed.data).filter(([key])=>fields[key]);
    if(!entries.length) throw new StoreError("invalid","No fields to update.");
    const result=await pool.query(`UPDATE public.${d.table} SET ${entries.map(([key],i)=>`${fields[key]}=$${i+1}`).join(",")}
      WHERE id=$${entries.length+1} AND is_active RETURNING ${columns}`,[...entries.map(([,v])=>v),req.params.id]);
    if(!result.rows.length) throw new StoreError("not_found","Record not found.",404);
    res.json(result.rows[0]);
  });
  router.delete(`/admin/${d.table}/:id`,requireAdmin,async(req,res)=>{
    if(!numericId.test(String(req.params.id))) throw new StoreError("invalid","Invalid identifier.");
    await transaction(async tx=>{
      const record=await tx.query(`SELECT id FROM public.${d.table} WHERE id=$1 AND is_active FOR UPDATE`,[req.params.id]);
      if(!record.rows.length) throw new StoreError("not_found","Record not found.",404);
      const referenced=await tx.query(`SELECT 1 FROM public.products WHERE ${d.table==="categories"?"category_id":"brand_id"}=$1 AND is_active LIMIT 1`,[req.params.id]);
      if(referenced.rows.length) throw new StoreError("in_use","Move products to another category or brand before deleting this one.",409);
      await tx.query(`UPDATE public.${d.table} SET is_active=false WHERE id=$1`,[req.params.id]);
    });
    res.sendStatus(204);
  });
}
router.get("/tags",async(_req,res)=>{res.json(await listTags());});
router.get("/admin/tags",requireAdmin,async(_req,res)=>{res.json(await listTags());});
router.post("/admin/tags",requireAdmin,async(req,res)=>{
  const parsed=CreateTagBody.safeParse(req.body);
  if(!parsed.success) throw new StoreError("invalid","Check the tag fields.");
  res.status(201).json(await mutateTags("create",null,parsed.data));
});
router.patch("/admin/tags/:id",requireAdmin,async(req,res)=>{
  const parsed=UpdateTagBody.safeParse(req.body);
  if(!parsed.success||!z.string().uuid().safeParse(req.params.id).success) throw new StoreError("invalid","Invalid tag update.");
  res.json(await mutateTags("update",String(req.params.id),parsed.data));
});
router.delete("/admin/tags/:id",requireAdmin,async(req,res)=>{
  if(!z.string().uuid().safeParse(req.params.id).success) throw new StoreError("invalid","Invalid tag.");
  await mutateTags("delete",String(req.params.id),{});
  res.sendStatus(204);
});
export default router;
