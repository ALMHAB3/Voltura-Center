type PurchaseEvent =
  | 'customer_profile_completed'
  | 'checkout_started'
  | 'order_confirmed'
  | 'order_confirmation_failed';

declare global {
  interface Window {
    umami?: {
      track(name: string): void | Promise<unknown>;
    };
  }
}

// Event names only: never pass customer details, order references or form data.
export function trackEvent(name: PurchaseEvent): void {
  if (typeof window === 'undefined') return;
  try {
    const result = window.umami?.track(name);
    // Both synchronous errors and rejected tracker requests are non-blocking.
    if (result) void Promise.resolve(result).catch(() => {});
  } catch {
    // Analytics must never interrupt profile saving or checkout.
  }
}
