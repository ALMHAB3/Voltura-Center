import type { ReactNode } from 'react';
import type { CustomerProfile } from '@workspace/api-client-react';
import { act, fireEvent, screen } from '@testing-library/react';
import { beforeEach, expect, vi } from 'vitest';

type MutationCallbacks<T> = {
  onSuccess: (result: T) => void;
  onError: (error: unknown) => void;
};
type ProfileInput = { data: { name: string; phone: string; city: string } };
type OrderInput = {
  data: {
    phone: string;
    note?: string;
    items: { productId: number; quantity: number }[];
    expectedTotalPrice: number;
    requestId: string;
  };
};
type OrderResult = { orderNumber: string; totalPrice: number };

const mocks = vi.hoisted(() => ({
  auth: { isLoaded: true, isSignedIn: true },
  profileQuery: {
    data: undefined as CustomerProfile | undefined,
    isLoading: false, isError: false, refetch: vi.fn(),
  },
  cart: {
    lines: [{ productId: 42, quantity: 2, stock: 5, price: 100, nameArabic: 'منتج', nameEnglish: 'Private product' }],
    total: 200, clear: vi.fn(),
  },
  refresh: { isFetching: false, isLoading: false, isError: false },
  orderPending: false,
  profilePending: false,
  save: vi.fn<(input: ProfileInput, callbacks: MutationCallbacks<CustomerProfile>) => void>(),
  create: vi.fn<(input: OrderInput, callbacks: MutationCallbacks<OrderResult>) => void>(),
  setQueryData: vi.fn(),
  invalidateQueries: vi.fn(),
  invalidateAll: vi.fn(),
  setSavedPhone: vi.fn(),
  tracker: vi.fn<(name: string) => void | Promise<unknown>>(),
}));
export { mocks };

vi.mock('@/lib/supabase-auth', () => ({ useAuth: () => mocks.auth }));
vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({
    setQueryData: mocks.setQueryData, invalidateQueries: mocks.invalidateQueries,
  }),
}));
vi.mock('@workspace/api-client-react', () => ({
  useGetCustomerProfile: () => mocks.profileQuery,
  useSaveCustomerProfile: () => ({ mutate: mocks.save, isPending: mocks.profilePending }),
  useCreateOrder: () => ({ mutate: mocks.create, isPending: mocks.orderPending }),
  getGetCustomerProfileQueryKey: () => ['customerProfile'],
  getListCustomerOrdersQueryKey: () => ['customerOrders'],
}));
vi.mock('@/lib/cart', () => ({
  useCart: () => mocks.cart,
  useCartRefresh: () => mocks.refresh,
}));
vi.mock('@/lib/util', () => ({
  btnPrimary: '', btnDark: '', btnGhost: '', inputCls: '',
  useSavedPhone: () => ['', mocks.setSavedPhone],
  useSeo: () => {},
  invalidateAll: mocks.invalidateAll,
}));
vi.mock('@/lib/i18n', () => ({
  useLang: () => ({ lang: 'en', t: (_ar: string, en: string) => en }),
  money: (amount: number) => `${amount} LYD`,
  WA_NUMBER: '0000000',
}));
vi.mock('@/components/shell', () => ({
  Shell: ({ children }: { children: ReactNode }) => <main>{children}</main>,
  PageTitle: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
vi.mock('wouter', () => ({
  Link: ({ children, href, ...props }: { children: ReactNode; href: string }) => <a href={href} {...props}>{children}</a>,
  Redirect: ({ to }: { to: string }) => <div data-testid="redirect">{to}</div>,
}));

export const completeProfile: CustomerProfile = {
  name: 'Private Customer', email: 'private@example.invalid',
  phone: '0912345678', city: 'Private City', complete: true,
};
export const incompleteProfile: CustomerProfile = {
  ...completeProfile, name: null, phone: null, city: null, complete: false,
};
export const orderResult = { orderNumber: 'PRIVATE-ORDER-REFERENCE', totalPrice: 200 };

beforeEach(() => {
  vi.resetAllMocks();
  Object.assign(mocks.auth, { isLoaded: true, isSignedIn: true });
  Object.assign(mocks.profileQuery, { data: { ...completeProfile }, isLoading: false, isError: false });
  mocks.cart.lines = [{ productId: 42, quantity: 2, stock: 5, price: 100, nameArabic: 'منتج', nameEnglish: 'Private product' }];
  mocks.cart.total = 200;
  Object.assign(mocks.refresh, { isFetching: false, isLoading: false, isError: false });
  mocks.orderPending = false;
  mocks.profilePending = false;
  window.umami = { track: mocks.tracker };
});

export function fillProfile() {
  for (const field of ['name', 'phone', 'city'] as const) {
    fireEvent.change(screen.getByTestId(`input-profile-${field}`), { target: { value: completeProfile[field] } });
  }
}

export function submitProfile() {
  fireEvent.submit(screen.getByTestId('form-profile'));
}
export function submitOrder() {
  fireEvent.submit(screen.getByTestId('button-place-order').closest('form')!);
}
export function profileSuccess(profile = completeProfile, attempt = 0) {
  act(() => mocks.save.mock.calls[attempt][1].onSuccess(profile));
}
export function orderSuccess(attempt = 0) {
  act(() => mocks.create.mock.calls[attempt][1].onSuccess(orderResult));
}
export function orderFailure(error: unknown, attempt = 0) {
  act(() => mocks.create.mock.calls[attempt][1].onError(error));
}
export function expectEvents(...names: string[]) {
  // Exact argument lists guard against any private payload, IDs or metadata.
  expect(mocks.tracker.mock.calls).toEqual(names.map((name) => [name]));
}

export const brokenTrackers = ['absent', 'throwing', 'rejecting'] as const;
export function breakTracker(mode: typeof brokenTrackers[number]) {
  if (mode === 'absent') delete window.umami;
  if (mode === 'throwing') mocks.tracker.mockImplementation(() => { throw new Error('tracker unavailable'); });
  if (mode === 'rejecting') mocks.tracker.mockImplementation(() => Promise.reject(new Error('tracker unavailable')));
}
