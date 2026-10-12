import { pgTable, uuid, text, integer, timestamp, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

export type OrderStatus = "pending" | "confirmed" | "processing" | "shipped" | "completed" | "cancelled";
export const ordersTable = pgTable("orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderNumber: text("order_number").notNull().unique(),
  customerName: text("customer_name").notNull(),
  userId: text("user_id"),
  customerEmail: text("customer_email"),
  requestId: uuid("request_id").unique(),
  requestFingerprint: text("request_fingerprint"),
  receivedAt: timestamp("received_at", { withTimezone: true }),
  receiptReadAt: timestamp("receipt_read_at", { withTimezone: true }),
  phone: text("phone").notNull(),
  city: text("city").notNull(),
  address: text("address").notNull(),
  note: text("note"),
  status: text("status").$type<OrderStatus>().notNull().default("pending"),
  totalPrice: integer("total_price").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
}, (table) => [index("orders_phone_idx").on(table.phone), index("orders_user_idx").on(table.userId)]);
export const insertOrderSchema = createInsertSchema(ordersTable).omit({ id: true, createdAt: true, updatedAt: true });
export type OrderRecord = typeof ordersTable.$inferSelect;