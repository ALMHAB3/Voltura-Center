import { customFetch } from '@workspace/api-client-react';

export type OrderStatus = 'pending' | 'approved' | 'shipped' | 'completed' | 'returned';
export type PaymentMethod = 'cash_on_delivery' | 'bank_transfer';

export interface NewOrder {
  requestId: string;
  customerName: string;
  region: string;
  phone: string;
  paymentMethod: PaymentMethod;
  note?: string;
  expectedTotalPrice: number;
  items: { productId: string; quantity: number }[];
}
export interface PlacedOrder { orderNumber: string; status: OrderStatus; paymentMethod: PaymentMethod; totalPrice: number; createdAt: string }
export interface TrackedOrder {
  orderNumber: string; status: OrderStatus; paymentMethod: PaymentMethod; totalPrice: number;
  createdAt: string; updatedAt: string; items: { productName: string; quantity: number }[];
}
export interface AdminOrder {
  id: string; orderNumber: string; customerName: string; phone: string; region: string; paymentMethod: PaymentMethod;
  note: string | null; status: OrderStatus; totalPrice: number; createdAt: string; updatedAt: string;
  items: { id: string; productId: string | null; productName: string; unitPrice: number; quantity: number }[];
}

const json = { 'Content-Type': 'application/json' };
export const placeOrder = (body: NewOrder) => customFetch<PlacedOrder>('/api/orders', { method: 'POST', headers: json, body: JSON.stringify(body) });
export const trackOrders = (q: string) => customFetch<TrackedOrder[]>(`/api/orders/track?q=${encodeURIComponent(q)}`);
export const fetchAdminOrders = (status: string, q: string) => {
  const params = new URLSearchParams({ limit: '100' });
  if (status) params.set('status', status);
  if (q) params.set('q', q);
  return customFetch<{ items: AdminOrder[]; total: number }>(`/api/admin/orders?${params}`);
};
export const updateOrderStatus = (id: string, status: Exclude<OrderStatus, 'pending'>) =>
  customFetch<AdminOrder>(`/api/admin/orders/${id}`, { method: 'PATCH', headers: json, body: JSON.stringify({ status }) });

/** Machine-readable error code returned by the API (see routes/orders.ts), or '' for network errors. */
export function orderErrorCode(err: unknown): string {
  const e = err as { data?: { code?: string } | null; status?: number };
  return e?.data?.code ?? (e?.status === undefined ? 'network' : '');
}
