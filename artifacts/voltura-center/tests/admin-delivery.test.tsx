import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LangProvider } from '../src/lib/i18n';
import { OrdersPanel } from '../src/components/admin/orders-panel';
import type { AdminOrder } from '../src/lib/orders-api';

const mocks = vi.hoisted(() => ({
  fetchAdminOrders: vi.fn(),
  updateOrderStatus: vi.fn(),
  returnOrderFromCourier: vi.fn(),
  updateOrderDeliveryOutcome: vi.fn(),
  invalidateAll: vi.fn(),
}));
vi.mock('../src/lib/orders-api', () => ({
  fetchAdminOrders: mocks.fetchAdminOrders,
  updateOrderStatus: mocks.updateOrderStatus,
  returnOrderFromCourier: mocks.returnOrderFromCourier,
  updateOrderDeliveryOutcome: mocks.updateOrderDeliveryOutcome,
}));
vi.mock('../src/lib/util', () => ({
  inputCls: '',
  useDebounced: (value: unknown) => value,
  invalidateAll: mocks.invalidateAll,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const shippedOrder = (): AdminOrder => ({
  id: '42', orderNumber: 'VC-0123456789ABCDEF', customerName: 'Test customer', phone: '0912345678',
  region: 'Tripoli', paymentMethod: 'cash_on_delivery', note: null, status: 'shipped',
  deliveryOutcome: null, deliveryAttempts: [], totalPrice: 20, createdAt: '2026-11-01T12:00:00.000Z',
  updatedAt: '2026-11-01T12:00:00.000Z',
  items: [{ id: '1', productId: '2', productName: 'Test product', unitPrice: 20, quantity: 1 }],
});
const pendingOrder = (): AdminOrder => ({ ...shippedOrder(), status: 'pending' });

describe('admin delivery confirmation', () => {
  it('records not received without completing the order, then records receipt as completed', async () => {
    let current = shippedOrder();
    mocks.fetchAdminOrders.mockImplementation(async () => ({ items: [current], total: 1 }));
    mocks.updateOrderDeliveryOutcome.mockImplementation(async (_id: string, outcome: 'received' | 'not_received') => {
      current = { ...current, deliveryOutcome: outcome,
        deliveryAttempts: [...current.deliveryAttempts, { outcome, recordedAt: new Date().toISOString() }],
        ...(outcome === 'received' ? { status: 'completed' as const } : {}) };
      return current;
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><LangProvider><OrdersPanel /></LangProvider></QueryClientProvider>);
    await screen.findByTestId('row-order-42');
    fireEvent.click(screen.getByTestId('button-toggle-order-42'));

    fireEvent.click(screen.getByTestId('button-delivery-not-received-42'));
    await screen.findByTestId('delivery-outcome-42');
    expect(screen.getByTestId('delivery-outcome-42').textContent).toContain('لم يستلم');
    expect(current.status).toBe('shipped');
    expect(screen.getByTestId('delivery-attempt-42-0').textContent).toContain('لم يستلم');

    fireEvent.click(screen.getByTestId('button-delivery-received-42'));
    await waitFor(() => expect(current.status).toBe('completed'));
    await waitFor(() => expect(screen.queryByTestId('delivery-confirmation-42')).toBeNull());
    expect(screen.getByTestId('delivery-attempt-42-0').textContent).toContain('لم يستلم');
    expect(screen.getByTestId('delivery-attempt-42-1').textContent).toContain('استلم العميل');
    expect(screen.getByTestId('delivery-attempts-42').querySelectorAll('time')).toHaveLength(2);
    expect(mocks.updateOrderDeliveryOutcome.mock.calls.map((call) => call[1])).toEqual(['not_received', 'received']);
    client.clear();
  });

  it('allows rejecting a pending order', async () => {
    let current = pendingOrder();
    mocks.fetchAdminOrders.mockImplementation(async () => ({ items: [current], total: 1 }));
    mocks.updateOrderStatus.mockImplementation(async (_id: string, status: 'approved' | 'rejected') => {
      current = { ...current, status };
      return current;
    });
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><LangProvider><OrdersPanel /></LangProvider></QueryClientProvider>);
    await screen.findByTestId('row-order-42');

    fireEvent.click(screen.getByTestId('button-status-42-rejected'));
    await waitFor(() => expect(current.status).toBe('rejected'));
    expect(mocks.updateOrderStatus).toHaveBeenCalledWith('42', 'rejected');
    client.clear();
  });

  it('keeps a failed delivery with the courier until the admin records its return', async () => {
    let current = shippedOrder();
    mocks.fetchAdminOrders.mockImplementation(async () => ({ items: [current], total: 1 }));
    mocks.updateOrderDeliveryOutcome.mockImplementation(async (_id: string, outcome: 'received' | 'not_received') => {
      current = { ...current, deliveryOutcome: outcome,
        deliveryAttempts: [...current.deliveryAttempts, { outcome, recordedAt: new Date().toISOString() }],
        ...(outcome === 'received' ? { status: 'completed' as const } : {}) };
      return current;
    });
    mocks.returnOrderFromCourier.mockImplementation(async (_id: string) => {
      current = { ...current, status: 'returned' };
      return current;
    });
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><LangProvider><OrdersPanel /></LangProvider></QueryClientProvider>);
    await screen.findByTestId('row-order-42');
    fireEvent.click(screen.getByTestId('button-toggle-order-42'));

    fireEvent.click(screen.getByTestId('button-delivery-not-received-42'));
    await screen.findByTestId('button-courier-returned-42');
    expect(current.status).toBe('shipped');
    expect(screen.getByTestId('delivery-outcome-42').textContent).toContain('شركة التوصيل');

    fireEvent.click(screen.getByTestId('button-courier-returned-42'));
    await waitFor(() => expect(current.status).toBe('returned'));
    expect(mocks.returnOrderFromCourier).toHaveBeenCalledWith('42');
    expect(mocks.updateOrderStatus).not.toHaveBeenCalledWith('42', 'returned');
    await waitFor(() => expect(screen.queryByTestId('delivery-confirmation-42')).toBeNull());
    client.clear();
  });
});
