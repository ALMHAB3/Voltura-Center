import { pgTable, uuid, text, integer, timestamp, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

/** pending -> processing -> delivering -> delivered | returned */
export const ORDER_STATUSES = ["pending", "processing", "delivering", "delivered", "returned"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const PAYMENT_METHODS = ["cash_on_delivery", "bank_transfer"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const ordersTable = pgTable("orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Public order tracking ID shown to the customer, e.g. VC-1024. */
  orderNumber: text("order_number").notNull().unique(),
  customerName: text("customer_name").notNull(),
  phone: text("phone").notNull(),
  /** Registered customer (Supabase Auth user id). Null for guest orders. */
  userId: uuid("user_id"),
  /** One of the listed Libyan cities, or a custom city typed by the customer. */
  city: text("city").notNull(),
  deliveryAddress: text("delivery_address").notNull().default(""),
  paymentMethod: text("payment_method").$type<PaymentMethod>().notNull().default("cash_on_delivery"),
  note: text("note"),
  status: text("status").$type<OrderStatus>().notNull().default("pending"),
  totalPrice: integer("total_price").notNull(),
  /** Sum of unit_cost x quantity at the time of the order (wholesale cost). */
  totalCost: integer("total_cost").notNull().default(0),
  /** total_price minus total_cost. */
  profitAmount: integer("profit_amount").notNull().default(0),
  /** Idempotency: a repeated submit of the same checkout never creates a second order. */
  requestId: uuid("request_id").unique(),
  requestFingerprint: text("request_fingerprint"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (table) => [index("orders_phone_idx").on(table.phone), index("orders_status_idx").on(table.status), index("orders_user_idx").on(table.userId)]);
export const insertOrderSchema = createInsertSchema(ordersTable).omit({ id: true, createdAt: true, updatedAt: true });
export type OrderRecord = typeof ordersTable.$inferSelect;
