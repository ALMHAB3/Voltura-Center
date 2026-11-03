import { customFetch } from '@workspace/api-client-react';
import { TrackOrdersResponse } from '@workspace/api-zod';

export type OrderStatus = 'pending' | 'approved' | 'shipped' | 'completed' | 'returned' | 'rejected';
export type DeliveryOutcome = 'received' | 'not_received';
export interface DeliveryAttempt { outcome: DeliveryOutcome; recordedAt: string }
export type PaymentMethod = 'cash_on_delivery' | 'bank_transfer';
export type RecordedPaymentMethod = PaymentMethod | 'stripe';

export interface NewOrder {
  requestId: string;
  customerName: string;
  region: string;
  deliveryAddress: string;
  phone: string;
  paymentMethod: PaymentMethod;
  note?: string;
  expectedTotalPrice: number;
  items: { productId: string; quantity: number }[];
}
export interface PlacedOrder { orderNumber: string; status: OrderStatus; paymentMethod: PaymentMethod; totalPrice: number; createdAt: string; whatsappUrl: string | null }
export interface TrackedOrder {
  orderNumber: string; status: OrderStatus; paymentMethod: RecordedPaymentMethod; totalPrice: number;
  createdAt: string; updatedAt: string; items: { productName: string; quantity: number }[];
}
export interface AdminOrder {
  id: string; orderNumber: string; customerName: string; phone: string; region: string; paymentMethod: RecordedPaymentMethod;
   note: string | null; status: OrderStatus; deliveryOutcome: DeliveryOutcome | null; deliveryAttempts: DeliveryAttempt[];
   totalPrice: number; createdAt: string; updatedAt: string;
  items: { id: string; productId: string | null; productName: string; unitPrice: number; quantity: number }[];
}

const json = { 'Content-Type': 'application/json' };
export const placeOrder = (body: NewOrder) => customFetch<PlacedOrder>('/api/orders', { method: 'POST', headers: json, body: JSON.stringify(body) });
export async function trackOrders(q: string): Promise<TrackedOrder[]> {
  const payload=await customFetch<unknown>(`/api/orders/track?q=${encodeURIComponent(q)}`);
  const parsed=TrackOrdersResponse.safeParse(payload);
  if(!parsed.success) throw new TypeError('The order tracking response was invalid.');
  return parsed.data.map(order=>({
    ...order,
    createdAt:order.createdAt.toISOString(),
    updatedAt:order.updatedAt.toISOString(),
  }));
}
export const fetchAdminOrders = (status: string, q: string) => {
  const params = new URLSearchParams({ limit: '100' });
  if (status) params.set('status', status);
  if (q) params.set('q', q);
  return customFetch<{ items: AdminOrder[]; total: number }>(`/api/admin/orders?${params}`);
};
export const updateOrderStatus = (id: string, status: Exclude<OrderStatus, 'pending'>) =>
  customFetch<AdminOrder>(`/api/admin/orders/${id}`, { method: 'PATCH', headers: json, body: JSON.stringify({ status }) });
export const returnOrderFromCourier = (id: string) =>
  customFetch<AdminOrder>(`/api/admin/orders/${id}/courier-return`, { method: 'PATCH' });
export const updateOrderDeliveryOutcome = (id: string, outcome: DeliveryOutcome) =>
  customFetch<AdminOrder>(`/api/admin/orders/${id}/delivery-outcome`, { method: 'PATCH', headers: json, body: JSON.stringify({ outcome }) });

/** Machine-readable error code returned by the API (see routes/orders.ts), or '' for network errors. */
export function orderErrorCode(err: unknown): string {
  const e = err as { data?: { code?: string } | null; status?: number };
  return e?.data?.code ?? (e?.status === undefined ? 'network' : '');
}
