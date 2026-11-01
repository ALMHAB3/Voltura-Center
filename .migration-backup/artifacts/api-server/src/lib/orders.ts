import { db, ordersTable, orderItemsTable, type OrderRecord, type OrderItemRecord } from "@workspace/db";
import { and, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";

export function serializeOrder(order: OrderRecord, items: OrderItemRecord[]) {
  const { requestId: _requestId, requestFingerprint: _fingerprint, ...rest } = order;
  return {
    ...rest,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    items: items.map(({ orderId: _orderId, ...item }) => item),
  };
}
export async function getAdminOrder(id: string) {
  const [order] = await db.select().from(ordersTable).where(eq(ordersTable.id, id));
  if (!order) return null;
  const items = await db.select().from(orderItemsTable).where(eq(orderItemsTable.orderId, id));
  return serializeOrder(order, items);
}
export async function queryAdminOrders(filters: { status?: string; q?: string; limit: number; offset: number }) {
  const conditions: SQL[] = [];
  if (filters.status) conditions.push(eq(ordersTable.status, filters.status as OrderRecord["status"]));
  if (filters.q) {
    const like = `%${filters.q.replace(/[%_]/g, "")}%`;
    conditions.push(or(ilike(ordersTable.orderNumber, like), ilike(ordersTable.customerName, like), ilike(ordersTable.phone, like), ilike(ordersTable.region, like))!);
  }
  const where = conditions.length ? and(...conditions) : undefined;
  const [orders, counts] = await Promise.all([
    db.select().from(ordersTable).where(where).orderBy(desc(ordersTable.createdAt)).limit(filters.limit).offset(filters.offset),
    db.select({ total: sql<number>`count(*)::int` }).from(ordersTable).where(where),
  ]);
  const items = orders.length ? await db.select().from(orderItemsTable).where(inArray(orderItemsTable.orderId, orders.map((order) => order.id))) : [];
  return { items: orders.map((order) => serializeOrder(order, items.filter((item) => item.orderId === order.id))), total: counts[0]?.total ?? 0 };
}
