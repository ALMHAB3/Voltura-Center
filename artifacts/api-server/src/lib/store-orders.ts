import { pool } from "@workspace/db";
import { randomBytes, createHash } from "node:crypto";
import { normalizePhone } from "./phone";
import { transaction, setting, saveSetting, StoreError, iso, type StoreClient } from "./store-db";

export type DeliveryOutcome = "received" | "not_received";
export type DeliveryAttempt = { outcome: DeliveryOutcome; recordedAt: string };

export const publicStatus = (status:string) => ({
  pending:"pending",paid:"approved",processing:"approved",shipped:"shipped",
  delivered:"completed",cancelled:"rejected",refunded:"returned",
}[status] ?? "pending");
const publicPayment = (value:string) => value==="cod"?"cash_on_delivery":value;
function serializeOrder(row:any,items:any[]=[]) {
  const delivery=row.delivery_metadata;
  const deliveryAttempts=getDeliveryAttempts(delivery,row.delivery_recorded_at);
  return {
    id:String(row.id),orderNumber:row.order_number,customerName:row.recipient_name,
    phone:row.phone,region:row.city_name_ar??row.city_name_en??row.street??"",
    paymentMethod:publicPayment(row.payment_method),note:row.customer_note,status:publicStatus(row.status),
    deliveryOutcome:delivery?.outcome??row.delivery_outcome??null,
    deliveryAttempts,
    totalPrice:Number(row.total_lyd),createdAt:iso(row.created_at),updatedAt:iso(row.updated_at),
    items:items.map(i=>({id:String(i.id),productId:i.product_id==null?null:String(i.product_id),
      productName:i.name_ar,unitPrice:Number(i.unit_price_lyd),quantity:i.quantity})),
  };
}
function getDeliveryAttempts(metadata:any, fallbackAt?:Date|string|null):DeliveryAttempt[] {
  const validAttempt=(value:any):DeliveryAttempt|null=>{
    if(!value||!["received","not_received"].includes(value.outcome)) return null;
    const timestamp=value.recordedAt;
    if(typeof timestamp!=="string"||!Number.isFinite(Date.parse(timestamp))) return null;
    return {outcome:value.outcome,recordedAt:iso(timestamp)};
  };
  if(Array.isArray(metadata?.attempts)) {
    const attempts=metadata.attempts.map(validAttempt).filter((attempt:DeliveryAttempt|null):attempt is DeliveryAttempt=>attempt!==null);
    if(attempts.length) return attempts;
  }
  if(!["received","not_received"].includes(metadata?.outcome)) return [];
  const recordedAt=metadata.updatedAt??fallbackAt;
  const legacy=validAttempt({outcome:metadata.outcome,recordedAt:typeof recordedAt==="string"?recordedAt:
    recordedAt instanceof Date?recordedAt.toISOString():null});
  return legacy?[legacy]:[];
}
export async function getStoreOrder(id:string,client:StoreClient=pool) {
  const order=await client.query(`SELECT o.*,d.value->>'outcome' AS delivery_outcome,
      d.value AS delivery_metadata,d.updated_at AS delivery_recorded_at
    FROM public.orders o LEFT JOIN public.settings d ON d.key='voltura.web.delivery.'||o.id::text
    WHERE o.id=$1`,[id]);
  if(!order.rows.length) return null;
  const items=await client.query("SELECT * FROM public.order_items WHERE order_id=$1 ORDER BY id",[id]);
  return serializeOrder(order.rows[0],items.rows);
}
export async function queryStoreOrders(filters:{status?:string;q?:string;limit:number;offset:number},client:StoreClient=pool) {
  const args:unknown[]=[];
  const bind=(value:unknown)=>{args.push(value);return `$${args.length}`;};
  const where:string[]=[];
  const statuses:Record<string,string[]>={pending:["pending"],approved:["paid","processing"],shipped:["shipped"],completed:["delivered"],rejected:["cancelled"],returned:["refunded"]};
  if(filters.status) where.push(`status=ANY(${bind(statuses[filters.status]??[])}::text[])`);
  if(filters.q) {const q=bind(`%${filters.q.replace(/[%_]/g,"")}%`);where.push(`(order_number ILIKE ${q} OR recipient_name ILIKE ${q} OR phone ILIKE ${q} OR city_name_ar ILIKE ${q})`);}
  const clause=where.length?`WHERE ${where.join(" AND ")}`:"";
  const total=await client.query(`SELECT count(*)::int AS total FROM public.orders ${clause}`,args);
  const orders=await client.query(`SELECT o.*,d.value->>'outcome' AS delivery_outcome,
    d.value AS delivery_metadata,d.updated_at AS delivery_recorded_at FROM public.orders o
    LEFT JOIN public.settings d ON d.key='voltura.web.delivery.'||o.id::text
    ${clause} ORDER BY o.created_at DESC,o.id DESC LIMIT ${bind(filters.limit)} OFFSET ${bind(filters.offset)}`,args);
  const items=orders.rows.length?(await client.query("SELECT * FROM public.order_items WHERE order_id=ANY($1::bigint[]) ORDER BY id",[orders.rows.map(o=>o.id)])).rows:[];
  return {items:orders.rows.map(o=>serializeOrder(o,items.filter(i=>String(i.order_id)===String(o.id)))),total:total.rows[0].total};
}
export async function trackStoreOrders(q:string,client:StoreClient=pool) {
  const code=q.trim().toUpperCase();
  if(!/^VC-[A-Z0-9-]{8,64}$/.test(code))
    throw new StoreError("tracking_id_required","For privacy, use the tracking code from your order confirmation.");
  const rows=await client.query(`SELECT * FROM public.orders WHERE order_number=$1
    ORDER BY created_at DESC LIMIT 1`,[code]);
  const items=rows.rows.length?(await client.query("SELECT order_id,name_ar,quantity FROM public.order_items WHERE order_id=ANY($1::bigint[]) ORDER BY id",[rows.rows.map(o=>o.id)])).rows:[];
  return rows.rows.map(o=>({
    orderNumber:o.order_number,status:publicStatus(o.status),paymentMethod:publicPayment(o.payment_method),
    totalPrice:Number(o.total_lyd),createdAt:iso(o.created_at),updatedAt:iso(o.updated_at),
    items:items.filter(i=>String(i.order_id)===String(o.id)).map(i=>({productName:i.name_ar,quantity:i.quantity})),
  }));
}
export function orderFingerprint(data:any) {
  const quantities=new Map<string,number>();
  for(const item of data.items) quantities.set(item.productId,(quantities.get(item.productId)??0)+item.quantity);
  return createHash("sha256").update(JSON.stringify({phone:normalizePhone(data.phone),name:data.customerName,
    region:data.region,deliveryAddress:data.deliveryAddress,pay:data.paymentMethod,note:data.note??"",
    items:[...quantities].sort(),total:data.expectedTotalPrice})).digest("hex");
}
export async function placeStoreOrder(data:any,client?:StoreClient) {
  const work=async(tx:StoreClient)=>{
    const phone=normalizePhone(data.phone);
    if(!phone) throw new StoreError("invalid_phone","Enter a valid Libyan phone.");
    const quantities=new Map<string,number>();
    for(const item of data.items) quantities.set(item.productId,(quantities.get(item.productId)??0)+item.quantity);
    if([...quantities.values()].some(q=>q>25)) throw new StoreError("invalid","Maximum quantity is 25 per product.");
    const fingerprint=orderFingerprint(data);
    await tx.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",[`voltura.checkout.${data.requestId}`]);
    const previous=await tx.query("SELECT * FROM public.orders WHERE request_id=$1",[data.requestId]);
    if(previous.rows.length) {
      const marker=await setting<{fingerprint:string} | null>(`checkout.${data.requestId}`,null,tx);
      if(marker?.fingerprint!==fingerprint) throw new StoreError("request_reused","This request was already used.",409);
      return placed(previous.rows[0]);
    }
    // Lock products first (same order as product editing), then their selected variants.
    const products=await tx.query(`SELECT p.*,
      CASE WHEN coalesce(m.value->>'discountPercent','') ~ '^(0|[1-9]|[1-8][0-9]|90)$'
        THEN (m.value->>'discountPercent')::int ELSE 0 END AS discount_percent
      FROM public.products p
      LEFT JOIN public.settings m ON m.key='voltura.web.product.'||p.id::text
      WHERE p.id=ANY($1::bigint[])
      ORDER BY p.id FOR UPDATE OF p`,[[...quantities.keys()]]);
    if(products.rows.length!==quantities.size || products.rows.some(p=>!p.is_active||p.release_status==="coming_soon"))
      throw new StoreError("product_unavailable","A product is no longer available.",409);
    const selected:any[]=[];
    for(const product of products.rows) {
      const {rows}=await tx.query(`SELECT * FROM public.product_variants WHERE product_id=$1 AND is_active
        ORDER BY is_default DESC,sort_order,id LIMIT 1 FOR UPDATE`,[product.id]);
      const v=rows[0];
      if(!v) throw new StoreError("product_unavailable","A product is no longer available.",409);
      const quantity=quantities.get(String(product.id))!;
      if(v.stock-v.reserved<quantity) throw new StoreError("insufficient_stock","Some quantities are no longer available.",409);
      selected.push({product,v,quantity});
    }
    const pricing=(await tx.query("SELECT public.fx_rate() AS rate,public.price_step() AS step")).rows[0];
    let totalMills=0,totalUsd=0;
    for(const row of selected) {
      const discountPercent=Number(row.product.discount_percent)||0;
      const basePrice="coalesce($1::numeric,public.usd_cents_to_lyd($2::bigint,$3::numeric,$4::numeric))";
      const discountedCents=`round((${basePrice})/$3::numeric*100*(100-$5::int)/100)::bigint`;
      const computed=(await tx.query(`SELECT ${basePrice} AS base_price,
        CASE WHEN $5::int=0 THEN ${basePrice}
          ELSE public.usd_cents_to_lyd(${discountedCents},$3,$4) END AS price,
        CASE WHEN $5::int=0 THEN $2::bigint ELSE ${discountedCents} END AS price_usd_cents`,
        [row.v.price_lyd,row.v.price_usd_cents,pricing.rate,pricing.step,discountPercent])).rows[0];
      row.price=Number(computed.price);
      row.priceUsdCents=Number(computed.price_usd_cents);
      totalMills+=Math.round(row.price*1000)*row.quantity;
      totalUsd+=row.priceUsdCents*row.quantity;
    }
    const total=totalMills/1000;
    if(totalMills!==Math.round(data.expectedTotalPrice*1000)) throw new StoreError("price_changed","Prices changed. Review the new total.",409);
    // Guest checkout remains account-free. The existing orders.user_id FK requires an
    // internal customer record, with no usable login password and no deliverable email.
    const customer=(await tx.query(`INSERT INTO public.users(role_id,name,email,phone,password)
      SELECT id,$1,$2,$3,$4 FROM public.roles WHERE name='customer' RETURNING id`,
      [data.customerName,`guest-${data.requestId}@checkout.invalid`,phone,`!guest:${randomBytes(32).toString("hex")}`])).rows[0];
    if(!customer) throw new StoreError("configuration","The customer role is not configured.",503);
    const number="VC-"+randomBytes(8).toString("hex").toUpperCase();
    const order=(await tx.query(`INSERT INTO public.orders(order_number,user_id,request_id,payment_method,recipient_name,
      phone,city_name_ar,city_name_en,street,customer_note,fx_rate,subtotal_usd_cents,subtotal_lyd,total_lyd)
      VALUES($1,$2,$3,$4,$5,$6,$7,$7,$8,$9,$10,$11,$12,$12) RETURNING *`,
      [number,customer.id,data.requestId,data.paymentMethod==="cash_on_delivery"?"cod":"bank_transfer",
        data.customerName,phone,data.region,data.deliveryAddress,data.note||null,pricing.rate,totalUsd,total])).rows[0];
    for(const {product,v,quantity,price,priceUsdCents} of selected) {
      await tx.query(`INSERT INTO public.order_items(order_id,variant_id,product_id,sku,name_ar,name_en,quantity,
        unit_price_usd_cents,unit_price_lyd,line_total_lyd,unit_cost_usd_cents,warranty_months)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
        [order.id,v.id,product.id,v.sku,product.name_ar,product.name_en,quantity,priceUsdCents,price,
          Math.round(price*1000)*quantity/1000,v.cost_usd_cents,product.warranty_months]);
      await tx.query("UPDATE public.product_variants SET stock=stock-$1 WHERE id=$2 AND stock-reserved >= $1",[quantity,v.id]);
      await tx.query("SELECT public._stock_log($1,'sale',$2,0,'order',$3,NULL,$4,$5)",
        [v.id,-quantity,order.id,"Guest storefront order",data.requestId]);
    }
    await tx.query(`INSERT INTO public.order_status_history(order_id,to_status,reason,request_id)
      VALUES($1,'pending','Guest storefront order',$2)`,[order.id,data.requestId]);
    await tx.query(`INSERT INTO public.payments(order_id,method,provider,status,amount_lyd)
      VALUES($1,$2,'manual','pending',$3)`,[order.id,order.payment_method,total]);
    await saveSetting(`checkout.${data.requestId}`,{fingerprint},tx);
    return placed(order);
  };
  return client?work(client):transaction(work);
}
const cleanMessageText=(value:unknown)=>String(value??"").replace(/[\r\n\t]+/g," ").trim();
const formatLyd=(value:unknown)=>Number(value).toLocaleString("en-US",{maximumFractionDigits:3});
export function buildStoreOrderWhatsAppUrl(order:any,items:any[],storeNumber:string) {
  const number=storeNumber.replace(/\D/g,"");
  if(!/^\d{8,15}$/.test(number)) return null;
  const lines=[
    "السلام عليكم، أؤكد طلبي من Voltura Center",
    `رقم الطلب: ${cleanMessageText(order.order_number)}`,
    `الاسم: ${cleanMessageText(order.recipient_name)}`,
    `رقم الهاتف: ${cleanMessageText(order.phone)}`,
    `عنوان التوصيل: ${[order.city_name_ar??order.city_name_en,order.street].map(cleanMessageText).filter(Boolean).join("، ")}`,
    "المنتجات:",
    ...items.map(item=>`- ${cleanMessageText(item.name_ar??item.name_en)} × ${item.quantity} — ${formatLyd(item.unit_price_lyd)} د.ل للوحدة`),
    `الإجمالي: ${formatLyd(order.total_lyd)} د.ل`,
  ];
  return `https://wa.me/${number}?text=${encodeURIComponent(lines.join("\n"))}`;
}
export async function storeOrderWhatsAppUrl(orderNumber:string,client:StoreClient=pool) {
  const storeNumber=process.env.STORE_WHATSAPP_NUMBER??"";
  if(!/^\+?\d{8,15}$/.test(storeNumber.trim())) return null;
  const {rows}=await client.query(`SELECT o.order_number,o.recipient_name,o.phone,o.city_name_ar,o.city_name_en,o.street,o.total_lyd
    FROM public.orders o WHERE o.order_number=$1`,[orderNumber]);
  if(!rows.length) return null;
  const items=await client.query(`SELECT name_ar,name_en,quantity,unit_price_lyd
    FROM public.order_items WHERE order_id=(SELECT id FROM public.orders WHERE order_number=$1) ORDER BY id`,[orderNumber]);
  return buildStoreOrderWhatsAppUrl(rows[0],items.rows,storeNumber);
}
function placed(order:any) {
  return {orderNumber:order.order_number,status:publicStatus(order.status),paymentMethod:publicPayment(order.payment_method),
    totalPrice:Number(order.total_lyd),createdAt:iso(order.created_at)};
}
async function transitionStoreOrderInTransaction(id:string,status:string,tx:StoreClient,courierReturnConfirmed=false) {
    const order=(await tx.query("SELECT * FROM public.orders WHERE id=$1 FOR UPDATE",[id])).rows[0];
    if(!order) throw new StoreError("not_found","Order not found.",404);
    const currentStatus=publicStatus(order.status);
    const target:Record<string,string>={approved:"processing",shipped:"shipped",completed:"delivered",returned:"refunded",rejected:"cancelled"};
    if(currentStatus===status) return getStoreOrder(id,tx);
    if(status==="rejected"&&currentStatus!=="pending")
      throw new StoreError("invalid_transition","Only pending orders can be rejected.",409);
    if(status==="returned"&&currentStatus==="shipped") {
      if(!courierReturnConfirmed)
        throw new StoreError("courier_return_action_required","Confirm the parcel has physically returned from the courier first.",409);
      const delivery=await setting<{outcome?:DeliveryOutcome}|null>(`delivery.${id}`,null,tx);
      if(delivery?.outcome!=="not_received")
        throw new StoreError("delivery_not_returned","Record that the customer did not receive the order before marking it returned.",409);
    }
    if(status==="completed"&&publicStatus(order.status)==="shipped") {
      const delivery=await setting<{outcome?:string}|null>(`delivery.${id}`,null,tx);
      if(delivery?.outcome!=="received")
        throw new StoreError("delivery_confirmation_required","Record that the customer received the order before completing it.",409);
    }
    const next=target[status];
    const valid=await tx.query("SELECT 1 FROM public.order_status_transitions WHERE from_status=$1 AND to_status=$2",[order.status,next]);
    if(!valid.rows.length) throw new StoreError("invalid_transition","This status change is not allowed by the existing database. Mark a delivered return as returned.",409);
    const reason=status==="rejected"?"Rejected by Voltura admin"
      :status==="returned"&&currentStatus==="shipped"?"Returned after failed delivery"
      :"Updated through Voltura admin";
    await tx.query("SELECT set_config('app.reason',$1,true)",[reason]);
    await tx.query("UPDATE public.orders SET status=$1 WHERE id=$2",[next,id]);
    if(next==="refunded") await tx.query("SELECT public.restock_order($1,'refund',NULL)",[id]);
    if(next==="cancelled") await tx.query("SELECT public.restock_order($1,'cancel',NULL)",[id]);
    return getStoreOrder(id,tx);
}

export async function transitionStoreOrder(id:string,status:string,client?:StoreClient) {
  const work=(tx:StoreClient)=>transitionStoreOrderInTransaction(id,status,tx);
  return client?work(client):transaction(work);
}

export async function returnStoreOrderFromCourier(id:string,client?:StoreClient) {
  const work=(tx:StoreClient)=>transitionStoreOrderInTransaction(id,"returned",tx,true);
  return client?work(client):transaction(work);
}

export async function updateDeliveryOutcome(id:string,outcome:DeliveryOutcome,client?:StoreClient) {
  const work=async(tx:StoreClient)=>{
    const refreshed=async()=>{
      const updated=await getStoreOrder(id,tx);
      if(!updated) throw new StoreError("not_found","Order not found.",404);
      return updated;
    };
    const order=(await tx.query("SELECT * FROM public.orders WHERE id=$1 FOR UPDATE",[id])).rows[0];
    if(!order) throw new StoreError("not_found","Order not found.",404);
    const settingRow=(await tx.query("SELECT value,updated_at FROM public.settings WHERE key=$1",[`voltura.web.delivery.${id}`])).rows[0];
    const current=settingRow?.value as {outcome?:DeliveryOutcome;updatedAt?:string;attempts?:DeliveryAttempt[]}|undefined;
    if(publicStatus(order.status)==="completed"&&current?.outcome==="received"&&outcome==="received")
      return refreshed();
    if(publicStatus(order.status)!=="shipped")
      throw new StoreError("delivery_not_ready","Only shipped orders can receive a delivery result.",409);
    const recordedAt=new Date().toISOString();
    const attempts=getDeliveryAttempts(current,settingRow?.updated_at);
    await saveSetting(`delivery.${id}`,{outcome,updatedAt:recordedAt,
      attempts:[...attempts,{outcome,recordedAt}]},tx);
    if(outcome==="received") await transitionStoreOrder(id,"completed",tx);
    return refreshed();
  };
  return client?work(client):transaction(work);
}
