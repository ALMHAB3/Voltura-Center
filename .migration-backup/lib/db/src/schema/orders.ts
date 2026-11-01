import { pgTable, uuid, text, integer, timestamp, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

/** pending -> approved -> shipped -> completed | returned */
export const ORDER_STATUSES = ["pending", "approved", "shipped", "completed", "returned"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const PAYMENT_METHODS = ["cash_on_delivery", "bank_transfer"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const ordersTable = pgTable("orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Public order tracking ID shown to the customer, e.g. VC-7K3M9QXA. */
  orderNumber: text("order_number").notNull().unique(),
  customerName: text("customer_name").notNull(),
  phone: text("phone").notNull(),
  /** Region / city (kept on the existing "city" column so no data migration is needed). */
  region: text("city").notNull(),
  paymentMethod: text("payment_method").$type<PaymentMethod>().notNull().default("cash_on_delivery"),
  note: text("note"),
  status: text("status").$type<OrderStatus>().notNull().default("pending"),
  totalPrice: integer("total_price").notNull(),
  /** Idempotency: a repeated submit of the same checkout never creates a second order. */
  requestId: uuid("request_id").unique(),
  requestFingerprint: text("request_fingerprint"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (table) => [index("orders_phone_idx").on(table.phone), index("orders_status_idx").on(table.status)]);
export const insertOrderSchema = createInsertSchema(ordersTable).omit({ id: true, createdAt: true, updatedAt: true });
export type OrderRecord = typeof ordersTable.$inferSelect;
