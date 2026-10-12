import { Router, type IRouter } from "express";
import { and, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { rateLimit } from "express-rate-limit";
import { db, ordersTable } from "@workspace/db";
import {
  ConfirmOrderReceiptParams, ConfirmOrderReceiptResponse,
  ListReceiptNotificationsResponse, MarkReceiptNotificationReadParams,
} from "@workspace/api-zod";
import { requireCustomer, type CustomerRequest } from "../middlewares/customer";
import { requireAdmin } from "../middlewares/admin";
import { getAdminOrder } from "../lib/orders";

const router: IRouter = Router();
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const receiptLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: "draft-8", legacyHeaders: false });
router.post("/account/orders/:id/receive", requireCustomer, receiptLimit, async (req: CustomerRequest, res): Promise<void> => {
  const parsed = ConfirmOrderReceiptParams.safeParse(req.params);
  if (!parsed.success || !uuid.test(parsed.data.id)) { res.status(400).json({ error: "Invalid order." }); return; }
  const outcome = await db.transaction(async (tx) => {
    // Ownership is part of the locked query, so another customer cannot discover an order.
    const [order] = await tx.select().from(ordersTable).where(and(
      eq(ordersTable.id, parsed.data.id), eq(ordersTable.userId, req.customerId!),
    )).for("update");
    if (!order) return "missing";
    // Repeating a successful confirmation must not create another notification or reset read state.
    if (order.status === "completed" && order.receivedAt) return "ok";
    if (order.status !== "shipped") return "not-shipped";
    await tx.update(ordersTable).set({ status: "completed", receivedAt: new Date(), receiptReadAt: null }).where(eq(ordersTable.id, order.id));
    return "ok";
  });
  res.set("Cache-Control", "no-store");
  if (outcome === "missing") { res.status(404).json({ error: "Order not found." }); return; }
  if (outcome === "not-shipped") { res.status(409).json({ error: "Receipt can only be confirmed after the administrator has sent your order." }); return; }
  res.json(ConfirmOrderReceiptResponse.parse(await getAdminOrder(parsed.data.id)));
});
router.get("/admin/receipt-notifications", requireAdmin, async (_req, res): Promise<void> => {
  const unread = and(isNotNull(ordersTable.receivedAt), isNull(ordersTable.receiptReadAt));
  const [items, counts] = await Promise.all([
    db.select({ id: ordersTable.id, orderNumber: ordersTable.orderNumber, customerName: ordersTable.customerName, receivedAt: ordersTable.receivedAt })
      .from(ordersTable).where(unread).orderBy(desc(ordersTable.receivedAt)).limit(100),
    db.select({ count: sql<number>`count(*)::int` }).from(ordersTable).where(unread),
  ]);
  res.set("Cache-Control", "no-store").json(ListReceiptNotificationsResponse.parse({
    unreadCount: counts[0]?.count ?? 0, items: items.map(item => ({ ...item, receivedAt: item.receivedAt!.toISOString() })),
  }));
});
router.post("/admin/receipt-notifications/:id/read", requireAdmin, async (req, res): Promise<void> => {
  const parsed = MarkReceiptNotificationReadParams.safeParse(req.params);
  if (!parsed.success || !uuid.test(parsed.data.id)) { res.status(400).json({ error: "Invalid notification." }); return; }
  const marked = await db.update(ordersTable).set({ receiptReadAt: sql`coalesce(${ordersTable.receiptReadAt}, now())` })
    .where(and(eq(ordersTable.id, parsed.data.id), isNotNull(ordersTable.receivedAt))).returning({ id: ordersTable.id });
  if (!marked.length) { res.status(404).json({ error: "Notification not found." }); return; }
  res.set("Cache-Control", "no-store").status(204).end();
});
export default router;
