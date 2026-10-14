import { db, ordersTable, orderItemsTable, type OrderRecord, type OrderItemRecord } from "@workspace/db";
import { and, desc, eq, ilike, inArray, isNotNull, isNull, or, sql, type SQL } from "drizzle-orm";

/** Full record for store staff (includes cost and profit). */
export function serializeOrder(order: OrderRecord, items: OrderItemRecord[]) {
  const { requestId: _requestId, requestFingerprint: _fingerprint, ...rest } = order;
  return {
    ...rest,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    items: items.map(({ orderId: _orderId, ...item }) => item),
  };
}

/** Customer-safe record: never exposes cost, profit, user id or idempotency data. */
export function serializeCustomerOrder(order: OrderRecord, items: OrderItemRecord[]) {
  return {
    orderNumber: order.orderNumber,
    status: order.status,
    paymentMethod: order.paymentMethod,
    totalPrice: order.totalPrice,
    city: order.city,
    deliveryAddress: order.deliveryAddress,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    items: items.map((i) => ({ productName: i.productName, quantity: i.quantity, unitPrice: i.unitPrice })),
  };
}

export async function getAdminOrder(id: string) {
  const [order] = await db.select().from(ordersTable).where(eq(ordersTable.id, id));
  if (!order) return null;
  const items = await db.select().from(orderItemsTable).where(eq(orderItemsTable.orderId, id));
  return serializeOrder(order, items);
}

export async function queryAdminOrders(filters: { status?: string; customer?: "guest" | "registered"; q?: string; limit: number; offset: number }) {
  const conditions: SQL[] = [];
  if (filters.status) conditions.push(eq(ordersTable.status, filters.status as OrderRecord["status"]));
  if (filters.customer === "guest") conditions.push(isNull(ordersTable.userId));
  if (filters.customer === "registered") conditions.push(isNotNull(ordersTable.userId));
  if (filters.q) {
    const like = `%${filters.q.replace(/[%_]/g, "").replace(/^#/, "")}%`;
    conditions.push(or(ilike(ordersTable.orderNumber, like), ilike(ordersTable.customerName, like), ilike(ordersTable.phone, like), ilike(ordersTable.city, like))!);
  }
  const where = conditions.length ? and(...conditions) : undefined;
  const [orders, counts] = await Promise.all([
    db.select().from(ordersTable).where(where).orderBy(desc(ordersTable.createdAt)).limit(filters.limit).offset(filters.offset),
    db.select({ total: sql<number>`count(*)::int` }).from(ordersTable).where(where),
  ]);
  const items = orders.length ? await db.select().from(orderItemsTable).where(inArray(orderItemsTable.orderId, orders.map((order) => order.id))) : [];
  return { items: orders.map((order) => serializeOrder(order, items.filter((item) => item.orderId === order.id))), total: counts[0]?.total ?? 0 };
}

export async function queryCustomerOrders(userId: string) {
  const orders = await db.select().from(ordersTable).where(eq(ordersTable.userId, userId)).orderBy(desc(ordersTable.createdAt)).limit(100);
  const items = orders.length ? await db.select().from(orderItemsTable).where(inArray(orderItemsTable.orderId, orders.map((o) => o.id))) : [];
  return orders.map((o) => serializeCustomerOrder(o, items.filter((i) => i.orderId === o.id)));
}
