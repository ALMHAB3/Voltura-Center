import { customFetch } from '@workspace/api-client-react';

export type OrderStatus = 'pending' | 'processing' | 'delivering' | 'delivered' | 'returned';
export type PaymentMethod = 'cash_on_delivery' | 'bank_transfer';

export interface NewOrder {
  requestId: string;
  customerName: string;
  city: string;
  deliveryAddress: string;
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
  id: string; orderNumber: string; userId: string | null; customerName: string; phone: string; city: string; deliveryAddress: string;
  paymentMethod: PaymentMethod; note: string | null; status: OrderStatus; totalPrice: number; totalCost: number; profitAmount: number;
  createdAt: string; updatedAt: string;
  items: { id: string; productId: string | null; productName: string; unitPrice: number; unitCost: number; quantity: number }[];
}
export interface CustomerProfile { fullName: string; phone: string; email: string; city: string; complete: boolean; createdAt: string }
export interface CustomerOrder {
  orderNumber: string; status: OrderStatus; paymentMethod: PaymentMethod; totalPrice: number; city: string; deliveryAddress: string;
  createdAt: string; updatedAt: string; items: { productName: string; quantity: number; unitPrice: number }[];
}

const json = { 'Content-Type': 'application/json' };
export const placeOrder = (body: NewOrder) => customFetch<PlacedOrder>('/api/orders', { method: 'POST', headers: json, body: JSON.stringify(body) });
export const trackOrders = (q: string) => customFetch<TrackedOrder[]>(`/api/orders/track?q=${encodeURIComponent(q)}`);
export const fetchAdminOrders = (status: string, q: string, customer = '') => {
  const params = new URLSearchParams({ limit: '100' });
  if (status) params.set('status', status);
  if (customer) params.set('customer', customer);
  if (q) params.set('q', q);
  return customFetch<{ items: AdminOrder[]; total: number }>(`/api/admin/orders?${params}`);
};
export const getProfile = () => customFetch<CustomerProfile>('/api/account/profile');
export const saveProfile = (body: { fullName: string; phone: string; city: string }) =>
  customFetch<CustomerProfile>('/api/account/profile', { method: 'PUT', headers: json, body: JSON.stringify(body) });
export const fetchMyOrders = () => customFetch<CustomerOrder[]>('/api/account/orders');
export const updateOrderStatus = (id: string, status: Exclude<OrderStatus, 'pending'>) =>
  customFetch<AdminOrder>(`/api/admin/orders/${id}`, { method: 'PATCH', headers: json, body: JSON.stringify({ status }) });

/** Machine-readable error code returned by the API (see routes/orders.ts), or '' for network errors. */
export function orderErrorCode(err: unknown): string {
  const e = err as { data?: { code?: string } | null; status?: number };
  return e?.data?.code ?? (e?.status === undefined ? 'network' : '');
}
