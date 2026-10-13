import { Router, type IRouter } from "express";
import { rateLimit } from "express-rate-limit";
import { randomBytes, createHash } from "node:crypto";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db, ordersTable, orderItemsTable, productsTable, customerProfilesTable } from "@workspace/db";
import {
  CreateOrderBody, CreateOrderResponse, TrackOrdersQueryParams, TrackOrdersResponse,
  GetRewardsQueryParams, GetRewardsResponse, ListAdminOrdersQueryParams, ListAdminOrdersResponse,
  UpdateOrderStatusParams, UpdateOrderStatusBody, UpdateOrderStatusResponse,
} from "@workspace/api-zod";
import { requireAdmin } from "../middlewares/admin";
import { requireCustomer, verifiedCustomerEmail, type CustomerRequest } from "../middlewares/customer";
import { normalizePhone } from "../lib/phone";
import { getAdminOrder, queryAdminOrders } from "../lib/orders";

const router: IRouter = Router();
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const lookupLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: "draft-8", legacyHeaders: false, message: { error: "Too many lookups. Please try again later." } });
const checkoutLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 15, standardHeaders: "draft-8", legacyHeaders: false, message: { error: "Too many order attempts. Please contact Voltura Center." } });

class OrderConflict extends Error {}
router.post("/orders", requireCustomer, checkoutLimit, async (req: CustomerRequest, res): Promise<void> => {
  const parsed = CreateOrderBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Please check your customer details and cart." }); return; }
  const phone = normalizePhone(parsed.data.phone);
  if (!phone) { res.status(400).json({ error: "Enter a valid Libyan mobile number, for example 09XXXXXXXX." }); return; }
  if (!uuid.test(parsed.data.requestId)) { res.status(400).json({ error: "Invalid order confirmation reference." }); return; }
  const [profile] = await db.select().from(customerProfilesTable).where(eq(customerProfilesTable.userId, req.customerId!));
  const email = await verifiedCustomerEmail(req.customerId!);
  if (!profile || !email) { res.status(403).json({ error: "Complete your name, verified email, phone and city in your account before ordering." }); return; }
  const quantities = new Map<string, number>();
  for (const item of parsed.data.items) {
    if (!uuid.test(item.productId)) { res.status(400).json({ error: "Invalid cart product." }); return; }
    quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
  }
  if ([...quantities.values()].some((quantity) => quantity > 25)) { res.status(400).json({ error: "Maximum quantity is 25 per product." }); return; }
  const fingerprint = createHash("sha256").update(JSON.stringify({ phone, note: parsed.data.note?.trim() || "", items: [...quantities.entries()].sort(), total: parsed.data.expectedTotalPrice })).digest("hex");
  try {
    const order = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${parsed.data.requestId},0))`);
      const [previous] = await tx.select().from(ordersTable).where(eq(ordersTable.requestId, parsed.data.requestId));
      if (previous) {
        if (previous.userId !== req.customerId || previous.requestFingerprint !== fingerprint) throw new OrderConflict("This confirmation reference belongs to a different order. Review your cart and try again.");
        return previous;
      }
      const products = await tx.select().from(productsTable).where(inArray(productsTable.id, [...quantities.keys()])).orderBy(productsTable.id).for("update");
      if (products.length !== quantities.size) throw new OrderConflict("A product in your cart is no longer available.");
      for (const product of products) {
        if (product.stock < quantities.get(product.id)!) throw new OrderConflict(`${product.nameEnglish} does not have enough stock.`);
      }
      const totalPrice = products.reduce((sum, product) => sum + product.price * quantities.get(product.id)!, 0);
      if (totalPrice !== parsed.data.expectedTotalPrice) throw new OrderConflict("Cart prices changed. Refresh your cart and review the new total before placing the order.");
      const [created] = await tx.insert(ordersTable).values({
        customerName: profile.name, customerEmail: email, userId: req.customerId!, phone,
        city: profile.city, address: "", note: parsed.data.note?.trim() || null,
        requestId: parsed.data.requestId, requestFingerprint: fingerprint,
        totalPrice, orderNumber: `VC-${Date.now().toString(36).toUpperCase()}-${randomBytes(2).toString("hex").toUpperCase()}`,
      }).returning();
      await tx.insert(orderItemsTable).values(products.map((product) => ({
        orderId: created!.id, productId: product.id, productName: product.nameArabic,
        unitPrice: product.price, quantity: quantities.get(product.id)!,
      })));
      for (const product of products) {
        await tx.update(productsTable).set({ stock: product.stock - quantities.get(product.id)! }).where(eq(productsTable.id, product.id));
      }
      return created!;
    });
    res.set("Cache-Control", "no-store").status(201).json(CreateOrderResponse.parse({ ...order, createdAt: order.createdAt.toISOString() }));
  } catch (error) {
    if (error instanceof OrderConflict) { res.status(409).json({ error: error.message }); return; }
    throw error;
  }
});

router.get("/orders/track", lookupLimit, async (req, res): Promise<void> => {
  const parsed = TrackOrdersQueryParams.safeParse(req.query);
  const phone = parsed.success ? normalizePhone(parsed.data.phone) : null;
  if (!phone) { res.status(400).json({ error: "Enter a valid Libyan mobile number." }); return; }
  // A phone-only public lookup intentionally returns status summaries, never addresses or customer names.
  const orders = await db.select({
    orderNumber: ordersTable.orderNumber, status: ordersTable.status, totalPrice: ordersTable.totalPrice,
    createdAt: ordersTable.createdAt, itemCount: sql<number>`coalesce(sum(${orderItemsTable.quantity}),0)::int`,
  }).from(ordersTable).leftJoin(orderItemsTable, eq(orderItemsTable.orderId, ordersTable.id))
    .where(eq(ordersTable.phone, phone)).groupBy(ordersTable.id).orderBy(desc(ordersTable.createdAt)).limit(20);
  res.set("Cache-Control", "no-store");
  res.json(TrackOrdersResponse.parse(orders));
});

router.get("/rewards", lookupLimit, async (req, res): Promise<void> => {
  const parsed = GetRewardsQueryParams.safeParse(req.query);
  const phone = parsed.success ? normalizePhone(parsed.data.phone) : null;
  if (!phone) { res.status(400).json({ error: "Enter a valid Libyan mobile number." }); return; }
  const [summary] = await db.select({
    // One point per completed order.
    points: sql<number>`count(*)::int`,
    completedOrders: sql<number>`count(*)::int`,
  }).from(ordersTable).where(and(eq(ordersTable.phone, phone), eq(ordersTable.status, "completed")));
  res.set("Cache-Control", "no-store");
  res.json(GetRewardsResponse.parse(summary));
});

router.get("/admin/orders", requireAdmin, async (req, res): Promise<void> => {
  const parsed = ListAdminOrdersQueryParams.safeParse(req.query);
  if (!parsed.success) { res.status(400).json({ error: "Invalid order filters." }); return; }
  res.set("Cache-Control", "no-store");
  res.json(ListAdminOrdersResponse.parse(await queryAdminOrders(parsed.data)));
});

router.patch("/admin/orders/:id", requireAdmin, async (req, res): Promise<void> => {
  const params = UpdateOrderStatusParams.safeParse(req.params);
  const parsed = UpdateOrderStatusBody.safeParse(req.body);
  if (!params.success || !uuid.test(params.data.id) || !parsed.success) { res.status(400).json({ error: "Invalid order status." }); return; }
  let failure: string | null = null;
  let found = true;
  await db.transaction(async (tx) => {
    const [order] = await tx.select().from(ordersTable).where(eq(ordersTable.id, params.data.id)).for("update");
    if (!order) { found = false; return; }
    if (order.status === parsed.data.status) return;
    if (order.status === "cancelled" || order.status === "completed") { failure = "Completed and cancelled orders cannot be reopened."; return; }
    if (parsed.data.status === "completed") { failure = "Only the customer can confirm receipt after shipment."; return; }
    if (parsed.data.status === "cancelled") {
       const items = await tx.select().from(orderItemsTable).where(eq(orderItemsTable.orderId, order.id)).orderBy(orderItemsTable.productId);
      for (const item of items) {
        if (item.productId) await tx.update(productsTable).set({ stock: sql`${productsTable.stock} + ${item.quantity}` }).where(eq(productsTable.id, item.productId));
      }
    }
    await tx.update(ordersTable).set({ status: parsed.data.status }).where(eq(ordersTable.id, order.id));
  });
  if (!found) { res.status(404).json({ error: "Order not found." }); return; }
  if (failure) { res.status(400).json({ error: failure }); return; }
  res.json(UpdateOrderStatusResponse.parse(await getAdminOrder(params.data.id)));
});
export default router;