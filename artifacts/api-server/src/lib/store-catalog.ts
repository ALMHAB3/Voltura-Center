import { pool } from "@workspace/db";
import { randomUUID } from "node:crypto";
import { type ProductFilters } from "./catalog";
import { transaction, setting, saveSetting, metadataLock, numericId, StoreError, iso, type StoreClient } from "./store-db";

type ProductMeta = { trending?: boolean; tags?: string[]; imageHidden?: boolean; discountPercent?: number };
export type StoreTag = { id: string; nameArabic: string; nameEnglish: string; slug: string; tagGroup: string };
export const listTags = (client?: StoreClient) => setting<StoreTag[]>("tags", [], client);

const priceExpression="coalesce(v.price_lyd,public.usd_cents_to_lyd(v.price_usd_cents,public.fx_rate(),public.price_step()))";
const discountExpression=`CASE
  WHEN coalesce(m.value->>'discountPercent','') ~ '^(0|[1-9]|[1-8][0-9]|90)$'
  THEN (m.value->>'discountPercent')::int ELSE 0 END`;
const discountedPriceExpression=`CASE WHEN ${discountExpression}=0 THEN ${priceExpression}
  ELSE public.usd_cents_to_lyd(
    round((${priceExpression})::numeric/public.fx_rate()*100*(100-${discountExpression})/100)::bigint,
    public.fx_rate(),public.price_step())
  END`;
const selection = `p.id::text AS id,p.name_ar AS "nameArabic",p.name_en AS "nameEnglish",
  p.description_ar AS "descriptionArabic",p.description_en AS "descriptionEnglish",p.slug,
  v.sku,p.category_id::text AS "categoryId",p.brand_id::text AS "brandId",
  c.name_ar AS "categoryNameArabic",c.name_en AS "categoryNameEnglish",b.name AS "brandName",
  ${discountedPriceExpression} AS price,${priceExpression} AS "basePrice",
  ${discountExpression} AS "discountPercent",
  CASE WHEN p.release_status='coming_soon' THEN 0 ELSE greatest(v.stock-v.reserved,0) END AS stock,p.is_featured AS featured,
  coalesce((m.value->>'trending')::boolean,false) AS trending,
  coalesce(m.value->'tags','[]'::jsonb) AS tags,
  CASE WHEN coalesce((m.value->>'imageHidden')::boolean,false) THEN NULL ELSE im.storage_path END AS "imageUrl",
  CASE WHEN coalesce((m.value->>'imageHidden')::boolean,false) THEN ARRAY[]::text[]
    ELSE coalesce(im.image_urls,ARRAY[]::text[]) END AS "imageUrls",
  p.created_at AS "createdAt"`;
const joins = `FROM public.products p
  JOIN LATERAL (SELECT * FROM public.product_variants WHERE product_id=p.id AND is_active
    ORDER BY is_default DESC,sort_order,id LIMIT 1) v ON true
  LEFT JOIN public.categories c ON c.id=p.category_id
  LEFT JOIN public.brands b ON b.id=p.brand_id
  LEFT JOIN public.settings m ON m.key='voltura.web.product.'||p.id::text
  LEFT JOIN LATERAL (
    SELECT (array_agg(storage_path ORDER BY is_primary DESC,sort_order,id))[1] AS storage_path,
      coalesce(array_agg(storage_path ORDER BY is_primary DESC,sort_order,id),ARRAY[]::text[]) AS image_urls
    FROM public.product_images WHERE product_id=p.id
  ) im ON true`;

export function serializeProduct(row: any) {
  return { ...row, price: Number(row.price), basePrice: Number(row.basePrice ?? row.price),
    discountPercent: Number(row.discountPercent ?? 0), imageUrls: Array.isArray(row.imageUrls) ? row.imageUrls : [],
    stock: Number(row.stock), createdAt: iso(row.createdAt),
    descriptionArabic: row.descriptionArabic ?? "", descriptionEnglish: row.descriptionEnglish ?? "" };
}
export async function storeProducts(filters: ProductFilters, client: StoreClient = pool) {
  const args: unknown[] = [];
  const bind = (value: unknown) => { args.push(value); return `$${args.length}`; };
  const conditions = ["p.is_active"];
  if (filters.productIds?.length) conditions.push(`p.id=ANY(${bind(filters.productIds)}::bigint[])`);
  if (filters.q) {
    const value=bind(`%${filters.q}%`);
    conditions.push(`(p.name_ar ILIKE ${value} OR p.name_en ILIKE ${value} OR v.sku ILIKE ${value})`);
  }
  if (filters.categoryIds?.length) conditions.push(`p.category_id=ANY(${bind(filters.categoryIds)}::integer[])`);
  if (filters.brandIds?.length) conditions.push(`p.brand_id=ANY(${bind(filters.brandIds)}::integer[])`);
  if (filters.tags?.length) conditions.push(`coalesce(m.value->'tags','[]'::jsonb) ?| ${bind(filters.tags)}::text[]`);
  if (filters.inStock) conditions.push("v.stock-v.reserved>0 AND p.release_status<>'coming_soon'");
  if (filters.trending) conditions.push("coalesce((m.value->>'trending')::boolean,false)");
  if (filters.minPrice !== undefined) conditions.push(`${discountedPriceExpression}>=${bind(filters.minPrice)}`);
  if (filters.maxPrice !== undefined) conditions.push(`${discountedPriceExpression}<=${bind(filters.maxPrice)}`);
  const where = `WHERE ${conditions.join(" AND ")}`;
  const order = filters.sort === "price-asc" ? "price ASC" : filters.sort === "price-desc" ? "price DESC" :
    filters.sort === "newest" ? 'p.created_at DESC' : 'p.is_featured DESC,trending DESC,p.created_at DESC';
  const count = await client.query(`SELECT count(*)::int AS total ${joins} ${where}`, args);
  const rows = await client.query(`SELECT ${selection} ${joins} ${where} ORDER BY ${order},p.id
    LIMIT ${bind(filters.limit)} OFFSET ${bind(filters.offset)}`, args);
  return { items: rows.rows.map(serializeProduct), total: count.rows[0].total };
}
export async function storeProduct(id: string, client: StoreClient = pool) {
  return (await storeProducts({ productIds:[id],limit:1,offset:0 },client)).items[0] ?? null;
}

export async function validateImage(client: StoreClient, raw: string | null | undefined) {
  if (raw == null) return raw;
  let value=raw;
  if (/^https:\/\//.test(value)) {
    const match = new URL(value).pathname.match(/\/objects\/(?:images|uploads)\/[0-9a-f-]{36}$/i);
    if (match) value=match[0];
  }
  if (value.startsWith("/objects/")) {
    const {rows}=await client.query(`SELECT object_path FROM public.image_uploads
      WHERE image_path=$1 AND cleanup_started_at IS NULL AND deleted_at IS NULL FOR UPDATE`,[value]);
    if (!rows.length) throw new StoreError("invalid_image","Choose a successfully completed image upload.");
    await client.query("UPDATE public.image_uploads SET first_attached_at=coalesce(first_attached_at,now()) WHERE image_path=$1",[value]);
  } else if (!/^\/images\/[\w.-]+$/.test(value) && !/^https:\/\/[^/]+\//.test(value)) {
    throw new StoreError("invalid_image","Choose a valid product image.");
  }
  return value;
}

export async function saveProduct(id: string | null, data: any, client?: StoreClient): Promise<any> {
  const work = async (tx: StoreClient) => {
    if (data.discountPercent !== undefined
      && (!Number.isInteger(data.discountPercent) || data.discountPercent < 0 || data.discountPercent > 90)) {
      throw new StoreError("invalid_discount", "Discount must be a whole percentage between 0 and 90.");
    }
    if ((id === null && !data.categoryId) || data.categoryId === null)
      throw new StoreError("invalid_category","Choose a product category.");
    if (data.tags !== undefined) await metadataLock(tx,"tags");
    const tags = await listTags(tx);
    if (data.tags?.some((tag:string)=>!tags.some(t=>t.slug===tag))) throw new StoreError("invalid_tags","A selected tag does not exist.");
    for (const key of ["categoryId","brandId"]) if (data[key] && !numericId.test(data[key])) throw new StoreError("invalid_id","Invalid category or brand.");
    for (const [key,table] of [["categoryId","categories"],["brandId","brands"]]) {
      if(data[key!]) {
        const found=await tx.query(`SELECT id FROM public.${table} WHERE id=$1 AND is_active FOR SHARE`,[data[key!]]);
        if(!found.rows.length) throw new StoreError("invalid_category","Choose an active category or brand.");
      }
    }
    const columns: Record<string,string> = { nameArabic:"name_ar",nameEnglish:"name_en",descriptionArabic:"description_ar",
      descriptionEnglish:"description_en",slug:"slug",categoryId:"category_id",brandId:"brand_id",featured:"is_featured" };
    const entries=Object.entries(data).filter(([key])=>columns[key]);
    if (id) {
      const locked=await tx.query("SELECT id FROM public.products WHERE id=$1 AND is_active FOR UPDATE",[id]);
      if (!locked.rows.length) throw new StoreError("not_found","Product not found.",404);
      if(entries.length) await tx.query(`UPDATE public.products SET ${entries.map(([key],i)=>`${columns[key]}=$${i+1}`).join(",")}
        WHERE id=$${entries.length+1}`,[...entries.map(([,v])=>v),id]);
    } else {
      const result=await tx.query(`INSERT INTO public.products(${entries.map(([key])=>columns[key]).join(",")})
        VALUES(${entries.map((_,i)=>`$${i+1}`).join(",")}) RETURNING id::text`,entries.map(([,v])=>v));
      id=result.rows[0].id;
    }
    const variants=await tx.query(`SELECT * FROM public.product_variants WHERE product_id=$1 AND is_active
      ORDER BY is_default DESC,sort_order,id LIMIT 1 FOR UPDATE`,[id]);
    let variant=variants.rows[0];
    if (!variant) {
      if (!(data.price>0) || !data.sku) throw new StoreError("invalid_price","A positive price and SKU are required.");
      const usd=await priceInUsd(tx,data.price);
      variant=(await tx.query(`INSERT INTO public.product_variants(product_id,sku,price_usd_cents,is_default)
        VALUES($1,$2,$3,true) RETURNING *`,[id,data.sku,usd])).rows[0];
    } else {
      if (data.sku !== undefined) await tx.query("UPDATE public.product_variants SET sku=$1 WHERE id=$2",[data.sku,variant.id]);
      if (data.price !== undefined) await tx.query("UPDATE public.product_variants SET price_usd_cents=$1 WHERE id=$2",[await priceInUsd(tx,data.price),variant.id]);
    }
    if(data.stock !== undefined) {
      // The UI edits available stock, not reserved stock. Keep existing holds intact.
      const delta=Number(data.stock)-(Number(variant.stock)-Number(variant.reserved));
      if(delta) await tx.query("SELECT public.adjust_stock($1,$2,'storefront stock edit',NULL,$3)",[variant.id,delta,"Updated through Voltura admin"]);
    }
    if(data.imageUrl !== undefined) {
      const image=await validateImage(tx,data.imageUrl);
      // Only the primary image is edited; preserve the existing gallery.
      if(image) {
        await tx.query("UPDATE public.product_images SET is_primary=false WHERE product_id=$1 AND is_primary",[id]);
        const existing=await tx.query("SELECT id FROM public.product_images WHERE product_id=$1 AND storage_path=$2 ORDER BY id LIMIT 1",[id,image]);
        if(existing.rows.length) await tx.query("UPDATE public.product_images SET is_primary=true,sort_order=-1 WHERE id=$1",[existing.rows[0].id]);
        else await tx.query(`INSERT INTO public.product_images(product_id,storage_path,is_primary,sort_order)
          VALUES($1,$2,true,-1)`,[id,image]);
      }
    }
    if(data.tags !== undefined || data.trending !== undefined || data.imageUrl !== undefined || data.discountPercent !== undefined) {
      await metadataLock(tx,`product.${id}`);
      const meta=await setting<ProductMeta>(`product.${id}`,{},tx);
      if(data.tags !== undefined) meta.tags=data.tags;
      if(data.trending !== undefined) meta.trending=data.trending;
      if(data.imageUrl !== undefined) meta.imageHidden=!data.imageUrl;
      if(data.discountPercent !== undefined) meta.discountPercent=data.discountPercent;
      await saveSetting(`product.${id}`,meta,tx);
    }
    return storeProduct(id!,tx);
  };
  return client ? work(client) : transaction(work);
}
async function priceInUsd(client: StoreClient, price: number) {
  if(!Number.isFinite(price)||price<=0) throw new StoreError("invalid_price","Enter a positive price.");
  const {rows}=await client.query(`SELECT round($1::numeric/public.fx_rate()*100)::bigint AS cents,
    public.usd_cents_to_lyd(round($1::numeric/public.fx_rate()*100)::bigint,public.fx_rate(),public.price_step()) AS price`,[price]);
  if(Number(rows[0].price)!==price) throw new StoreError("invalid_price","Price must match the store's configured LYD rounding step.");
  return rows[0].cents;
}
export async function removeProduct(id: string,client?:StoreClient) {
  const work=async(tx:StoreClient)=>{
    const found=await tx.query("UPDATE public.products SET is_active=false WHERE id=$1 AND is_active RETURNING id",[id]);
    if(!found.rows.length) throw new StoreError("not_found","Product not found.",404);
  };
  return client ? work(client) : transaction(work);
}
export async function mutateTags(operation: "create"|"update"|"delete", id: string|null, data: any) {
  return transaction(async tx=>{
    await metadataLock(tx,"tags");
    let tags=await listTags(tx);
    const previous=tags.find(t=>t.id===id);
    if(operation!=="create"&&!previous) throw new StoreError("not_found","Tag not found.",404);
    const next={...previous,...data,id:id??randomUUID()} as StoreTag;
    if(operation!=="delete"&&tags.some(t=>t.slug===next.slug&&t.id!==next.id)) throw new StoreError("duplicate","This slug already exists.");
    tags=operation==="create"?[...tags,next]:operation==="delete"?tags.filter(t=>t.id!==id):tags.map(t=>t.id===id?next:t);
    await saveSetting("tags",tags,tx);
    if(previous&&(operation==="delete"||previous.slug!==next.slug)) {
      await tx.query(`UPDATE public.settings SET value=jsonb_set(value,'{tags}',
        (SELECT coalesce(jsonb_agg(CASE WHEN tag=$1 THEN $2::jsonb ELSE tag END),'[]'::jsonb)
        FROM jsonb_array_elements(value->'tags') tag WHERE NOT($3::boolean AND tag=$1)))
        WHERE key LIKE 'voltura.web.product.%' AND value->'tags' ? $4`,
      [JSON.stringify(previous.slug),JSON.stringify(next.slug),operation==="delete",previous.slug]);
    }
    return next;
  });
}
