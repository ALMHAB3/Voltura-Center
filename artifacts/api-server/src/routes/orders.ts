import { Router, type IRouter } from "express";
import { rateLimit } from "express-rate-limit";
import { createHash } from "node:crypto";
import { desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod/v4";
import { db, ordersTable, orderItemsTable, productsTable, PAYMENT_METHODS, type OrderStatus } from "@workspace/db";
import { requireAdmin } from "../middlewares/admin";
import { normalizePhone } from "../lib/phone";
import { getAdminOrder, queryAdminOrders, serializeCustomerOrder } from "../lib/orders";
import { getSupabaseRequestUser } from "../middlewares/supabase-auth";

const router: IRouter = Router();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const limiter = (windowMs: number, limit: number, code: string) =>
  rateLimit({ windowMs, limit, standardHeaders: "draft-8", legacyHeaders: false, message: { code, error: "Too many requests." } });
const checkoutLimit = limiter(60 * 60 * 1000, 20, "rate_limited");
const trackLimit = limiter(15 * 60 * 1000, 60, "rate_limited");

const CreateOrder = z.object({
  requestId: z.string().regex(UUID),
  customerName: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2).max(60),
  deliveryAddress: z.string().trim().min(3).max(300),
  phone: z.string().trim().min(7).max(24),
  paymentMethod: z.enum(PAYMENT_METHODS),
  note: z.string().trim().max(500).optional(),
  expectedTotalPrice: z.number().int().nonnegative(),
  items: z.array(z.object({ productId: z.string().regex(UUID), quantity: z.number().int().min(1).max(25) })).min(1).max(50),
});
const Status = z.object({ status: z.enum(["processing", "delivering", "delivered", "returned"]) });
/** The only allowed order lifecycle. */
const NEXT: Record<OrderStatus, OrderStatus[]> = { pending: ["processing"], processing: ["delivering"], delivering: ["delivered", "returned"], delivered: [], returned: [] };

class OrderConflict extends Error { constructor(readonly code: string) { super(code); } }
/** Customer-facing order codes are sequential: VC-1024, VC-1025, ... (legacy random codes are ignored). */
const FIRST_ORDER_NUMBER = 1024;

router.post("/orders", checkoutLimit, async (req, res): Promise<void> => {
  const parsed = CreateOrder.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ code: "invalid", error: "Please check the order details." }); return; }
  const data = parsed.data;
  // Optional sign-in: a valid customer token links the order to their account; otherwise it is a guest order.
  const customer = req.get("authorization") ? await getSupabaseRequestUser(req).catch(() => null) : null;
  const userId = customer?.id ?? null;
  const phone = normalizePhone(data.phone);
  if (!phone) { res.status(400).json({ code: "invalid_phone", error: "Enter a valid Libyan mobile number." }); return; }
  const quantities = new Map<string, number>();
  for (const item of data.items) quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
  if ([...quantities.values()].some((q) => q > 25)) { res.status(400).json({ code: "invalid", error: "Maximum quantity is 25 per product." }); return; }
  const fingerprint = createHash("sha256").update(JSON.stringify({ phone, name: data.customerName, city: data.city, address: data.deliveryAddress, pay: data.paymentMethod, note: data.note ?? "", items: [...quantities.entries()].sort(), total: data.expectedTotalPrice })).digest("hex");
  try {
    const order = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${data.requestId},0))`);
      const [previous] = await tx.select().from(ordersTable).where(eq(ordersTable.requestId, data.requestId));
      if (previous) {
        if (previous.requestFingerprint !== fingerprint) throw new OrderConflict("request_reused");
        return previous;
      }
      const products = await tx.select().from(productsTable).where(inArray(productsTable.id, [...quantities.keys()])).orderBy(productsTable.id).for("update");
      if (products.length !== quantities.size) throw new OrderConflict("product_unavailable");
      if (products.some((p) => p.stock < quantities.get(p.id)!)) throw new OrderConflict("insufficient_stock");
      const totalPrice = products.reduce((sum, p) => sum + p.price * quantities.get(p.id)!, 0);
      if (totalPrice !== data.expectedTotalPrice) throw new OrderConflict("price_changed");
      const totalCost = products.reduce((sum, p) => sum + p.costPrice * quantities.get(p.id)!, 0);
      // Serialize code allocation so two simultaneous orders never get the same number.
      await tx.execute(sql`select pg_advisory_xact_lock(7316024)`);
      const [last] = await tx.select({ n: sql<number>`coalesce(max(substring(order_number from 4)::int), ${FIRST_ORDER_NUMBER - 1})::int` })
        .from(ordersTable).where(sql`order_number ~ '^VC-[0-9]{1,9}$'`);
      const orderNumber = `VC-${(last?.n ?? FIRST_ORDER_NUMBER - 1) + 1}`;
      const [created] = await tx.insert(ordersTable).values({
        orderNumber, userId, customerName: data.customerName, phone, city: data.city, deliveryAddress: data.deliveryAddress,
        paymentMethod: data.paymentMethod, note: data.note || null, totalPrice, totalCost, profitAmount: totalPrice - totalCost,
        requestId: data.requestId, requestFingerprint: fingerprint,
      }).returning();
      await tx.insert(orderItemsTable).values(products.map((p) => ({
        orderId: created!.id, productId: p.id, productName: p.nameArabic, unitPrice: p.price, unitCost: p.costPrice, quantity: quantities.get(p.id)!,
      })));
      for (const p of products) await tx.update(productsTable).set({ stock: p.stock - quantities.get(p.id)! }).where(eq(productsTable.id, p.id));
      return created!;
    });
    res.set("Cache-Control", "no-store").status(201).json({
      orderNumber: order.orderNumber, status: order.status, paymentMethod: order.paymentMethod,
      totalPrice: order.totalPrice, createdAt: order.createdAt.toISOString(),
    });
  } catch (error) {
    if (error instanceof OrderConflict) { res.status(409).json({ code: error.code, error: "Order conflict." }); return; }
    throw error;
  }
});

/** Public tracking by tracking ID (VC-XXXXXXXX) or phone number. Never returns notes or full customer details. */
router.get("/orders/track", trackLimit, async (req, res): Promise<void> => {
  const q = String(req.query.q ?? "").trim().replace(/^#/, "");
  const byId = /^vc-/i.test(q);
  const phone = byId ? null : normalizePhone(q);
  if (!byId && !phone) { res.status(400).json({ code: "invalid_query", error: "Enter a tracking ID or a valid phone number." }); return; }
  const orders = await db.select().from(ordersTable)
    .where(byId ? eq(ordersTable.orderNumber, q.toUpperCase()) : eq(ordersTable.phone, phone!))
    .orderBy(desc(ordersTable.createdAt)).limit(10);
  const items = orders.length ? await db.select().from(orderItemsTable).where(inArray(orderItemsTable.orderId, orders.map((o) => o.id))) : [];
  res.set("Cache-Control", "no-store").json(orders.map((o) => {
    const { city: _c, deliveryAddress: _a, items: lines, ...rest } = serializeCustomerOrder(o, items.filter((i) => i.orderId === o.id));
    return { ...rest, items: lines.map((i) => ({ productName: i.productName, quantity: i.quantity })) };
  }));
});

router.get("/admin/orders", requireAdmin, async (req, res): Promise<void> => {
  const f = z.object({
    status: z.enum(["pending", "processing", "delivering", "delivered", "returned"]).optional(),
    customer: z.enum(["guest", "registered"]).optional(),
    q: z.string().trim().max(80).optional(),
    limit: z.coerce.number().int().min(1).max(200).default(100),
    offset: z.coerce.number().int().min(0).default(0),
  }).safeParse(req.query);
  if (!f.success) { res.status(400).json({ code: "invalid", error: "Invalid order filters." }); return; }
  res.set("Cache-Control", "no-store").json(await queryAdminOrders(f.data));
});

router.patch("/admin/orders/:id", requireAdmin, async (req, res): Promise<void> => {
  const id = String(req.params.id);
  const body = Status.safeParse(req.body);
  if (!UUID.test(id) || !body.success) { res.status(400).json({ code: "invalid", error: "Invalid order status." }); return; }
  let failure: string | null = null;
  let found = true;
  await db.transaction(async (tx) => {
    const [order] = await tx.select().from(ordersTable).where(eq(ordersTable.id, id)).for("update");
    if (!order) { found = false; return; }
    if (order.status === body.data.status) return;
    if (!NEXT[order.status].includes(body.data.status)) { failure = "invalid_transition"; return; }
    if (body.data.status === "returned") {
      const items = await tx.select().from(orderItemsTable).where(eq(orderItemsTable.orderId, order.id)).orderBy(orderItemsTable.productId);
      for (const item of items) {
        if (item.productId) await tx.update(productsTable).set({ stock: sql`${productsTable.stock} + ${item.quantity}` }).where(eq(productsTable.id, item.productId));
      }
    }
    await tx.update(ordersTable).set({ status: body.data.status }).where(eq(ordersTable.id, order.id));
  });
  if (!found) { res.status(404).json({ code: "not_found", error: "Order not found." }); return; }
  if (failure) { res.status(409).json({ code: failure, error: "This status change is not allowed." }); return; }
  res.set("Cache-Control", "no-store").json(await getAdminOrder(id));
});

export default router;
