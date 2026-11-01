import { describe, expect, it, vi } from 'vitest';
import { trackEvent } from '@/lib/analytics';

const events = [
  'customer_profile_completed', 'checkout_started',
  'order_confirmed', 'order_confirmation_failed',
] as const;

describe('non-blocking names-only analytics', () => {
  it.each(events)('passes only the %s event name', (event) => {
    const track = vi.fn();
    window.umami = { track };
    expect(trackEvent(event)).toBeUndefined();
    expect(track.mock.calls).toEqual([[event]]);
  });

  it('is safe without an injected tracker', () => {
    delete window.umami;
    for (const event of events) expect(() => trackEvent(event)).not.toThrow();
  });

  it('is safe outside the browser', () => {
    vi.stubGlobal('window', undefined);
    try {
      expect(() => trackEvent('order_confirmed')).not.toThrow();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('swallows synchronous tracker errors for every event', () => {
    const track = vi.fn(() => { throw new Error('tracker failure'); });
    window.umami = { track };
    for (const event of events) expect(() => trackEvent(event)).not.toThrow();
    expect(track.mock.calls).toEqual(events.map((event) => [event]));
  });

  it('handles rejected tracker requests without an unhandled rejection', async () => {
    const track = vi.fn(() => Promise.reject(new Error('tracker request rejected')));
    window.umami = { track };
    for (const event of events) expect(trackEvent(event)).toBeUndefined();
    // Give rejection handling a full event-loop turn; Vitest fails unhandled rejections.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(track.mock.calls).toEqual(events.map((event) => [event]));
  });

  it('accepts fulfilled tracker promises without returning or awaiting them', async () => {
    const track = vi.fn(() => Promise.resolve('accepted'));
    window.umami = { track };
    expect(trackEvent('order_confirmed')).toBeUndefined();
    await Promise.resolve();
    expect(track.mock.calls).toEqual([['order_confirmed']]);
  });
});
