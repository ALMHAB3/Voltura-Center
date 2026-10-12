import { StrictMode } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  breakTracker, brokenTrackers, completeProfile, expectEvents, incompleteProfile,
  mocks, orderFailure, orderResult, orderSuccess, submitOrder,
} from './purchase-harness';
import CheckoutPage from '@/pages/checkout';

describe('checkout purchase analytics', () => {
  it('counts once under StrictMode, rerenders and input changes, and again on a new mounted visit', () => {
    const view = render(<StrictMode><CheckoutPage /></StrictMode>);
    expectEvents('checkout_started');
    fireEvent.change(screen.getByTestId('input-note'), { target: { value: 'PRIVATE delivery note' } });
    fireEvent.change(screen.getByTestId('input-phone'), { target: { value: '0999999999' } });
    mocks.profileQuery.data = { ...completeProfile };
    mocks.cart.lines = [...mocks.cart.lines];
    view.rerender(<StrictMode><CheckoutPage /></StrictMode>);
    expectEvents('checkout_started');
    view.unmount();
    render(<StrictMode><CheckoutPage /></StrictMode>);
    expectEvents('checkout_started', 'checkout_started');
  });

  it.each(['signed-out', 'incomplete-profile', 'empty-cart', 'auth-loading', 'profile-loading', 'profile-error', 'missing-profile'])(
    'emits nothing on %s routes', (route) => {
      if (route === 'signed-out') mocks.auth.isSignedIn = false;
      if (route === 'incomplete-profile') mocks.profileQuery.data = incompleteProfile;
      if (route === 'empty-cart') mocks.cart.lines = [];
      if (route === 'auth-loading') mocks.auth.isLoaded = false;
      if (route === 'profile-loading') {
        mocks.profileQuery.data = undefined;
        mocks.profileQuery.isLoading = true;
      }
      if (route === 'profile-error') mocks.profileQuery.isError = true;
      if (route === 'missing-profile') mocks.profileQuery.data = undefined;
      render(<StrictMode><CheckoutPage /></StrictMode>);
      expectEvents();
      expect(mocks.create).not.toHaveBeenCalled();
      expect(screen.queryByTestId('button-place-order')).toBeNull();
      if (route === 'signed-out') expect(screen.getByTestId('redirect').textContent).toBe('/sign-in?next=checkout');
      if (route === 'incomplete-profile') expect(screen.getByTestId('redirect').textContent).toBe('/account?next=checkout');
      if (route === 'empty-cart') expect(screen.getByTestId('state-empty-checkout')).toBeTruthy();
    },
  );

  it('counts once when an initially ineligible visit becomes eligible', () => {
    mocks.auth.isLoaded = false;
    mocks.profileQuery.data = undefined;
    mocks.cart.lines = [];
    const view = render(<StrictMode><CheckoutPage /></StrictMode>);
    expectEvents();
    mocks.auth.isLoaded = true;
    mocks.profileQuery.data = completeProfile;
    view.rerender(<StrictMode><CheckoutPage /></StrictMode>);
    expectEvents();
    mocks.cart.lines = [{ productId: 42, quantity: 1, stock: 5, price: 200, nameArabic: 'منتج', nameEnglish: 'Private product' }];
    view.rerender(<StrictMode><CheckoutPage /></StrictMode>);
    expectEvents('checkout_started');
    mocks.cart.lines = [];
    view.rerender(<StrictMode><CheckoutPage /></StrictMode>);
    mocks.cart.lines = [{ productId: 42, quantity: 1, stock: 5, price: 200, nameArabic: 'منتج', nameEnglish: 'Private product' }];
    view.rerender(<StrictMode><CheckoutPage /></StrictMode>);
    expectEvents('checkout_started');
  });

  it('confirms only after server success, with names only despite private form/order data', () => {
    render(<CheckoutPage />);
    fireEvent.change(screen.getByTestId('input-note'), { target: { value: ' PRIVATE delivery address ' } });
    submitOrder();
    expect(mocks.create).toHaveBeenCalledTimes(1);
    expect(mocks.create.mock.calls[0][0].data).toEqual({
      phone: completeProfile.phone, note: 'PRIVATE delivery address',
      items: [{ productId: 42, quantity: 2 }], expectedTotalPrice: 200,
      requestId: expect.any(String),
    });
    expectEvents('checkout_started');
    expect(screen.queryByTestId('state-order-success')).toBeNull();
    expect(mocks.cart.clear).not.toHaveBeenCalled();
    orderSuccess();
    expectEvents('checkout_started', 'order_confirmed');
    expect(screen.getByTestId('text-order-number').textContent).toBe(orderResult.orderNumber);
    expect(mocks.cart.clear).toHaveBeenCalledTimes(1);
    expect(mocks.setSavedPhone).toHaveBeenCalledWith(completeProfile.phone);
    expect(mocks.invalidateAll).toHaveBeenCalledTimes(1);
    expect(mocks.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['customerOrders'] });
  });

  it('does not count local validation as a failed submission', () => {
    render(<CheckoutPage />);
    fireEvent.change(screen.getByTestId('input-phone'), { target: { value: '12' } });
    submitOrder();
    expect(screen.getByTestId('text-checkout-error').textContent).toContain('valid phone');
    expect(mocks.create).not.toHaveBeenCalled();
    expectEvents('checkout_started');
    fireEvent.change(screen.getByTestId('input-phone'), { target: { value: completeProfile.phone } });
    submitOrder();
    orderSuccess();
    expectEvents('checkout_started', 'order_confirmed');
  });

  it.each(['pending', 'refreshing', 'loading-prices', 'price-error', 'stock'])('blocked %s submission never emits a failure or calls the server', (reason) => {
    if (reason === 'pending') mocks.orderPending = true;
    if (reason === 'refreshing') mocks.refresh.isFetching = true;
    if (reason === 'loading-prices') mocks.refresh.isLoading = true;
    if (reason === 'price-error') mocks.refresh.isError = true;
    if (reason === 'stock') mocks.cart.lines[0].stock = 0;
    render(<CheckoutPage />);
    expect((screen.getByTestId('button-place-order') as HTMLButtonElement).disabled).toBe(true);
    submitOrder();
    expect(mocks.create).not.toHaveBeenCalled();
    expectEvents('checkout_started');
  });

  it('counts each server/network rejection and one eventual success, never another start, keeping the retry key', () => {
    const view = render(<StrictMode><CheckoutPage /></StrictMode>);
    submitOrder();
    expectEvents('checkout_started');
    orderFailure({ data: { error: 'Server rejected PRIVATE order details' } });
    expect(screen.getByTestId('text-checkout-error').textContent).toContain('Server rejected');
    expect(mocks.cart.clear).not.toHaveBeenCalled();
    expect(mocks.setSavedPhone).not.toHaveBeenCalled();
    expect(mocks.invalidateAll).not.toHaveBeenCalled();
    expect(screen.queryByTestId('state-order-success')).toBeNull();
    expectEvents('checkout_started', 'order_confirmation_failed');
    submitOrder();
    orderFailure(new TypeError('Network rejected private@example.invalid'), 1);
    expect(screen.getByTestId('text-checkout-error').textContent).toContain('Your cart is kept');
    expectEvents('checkout_started', 'order_confirmation_failed', 'order_confirmation_failed');
    view.rerender(<StrictMode><CheckoutPage /></StrictMode>);
    submitOrder();
    expect(mocks.create).toHaveBeenCalledTimes(3);
    const ids = mocks.create.mock.calls.map(([input]) => input.data.requestId);
    expect(new Set(ids).size).toBe(1);
    orderSuccess(2);
    expectEvents('checkout_started', 'order_confirmation_failed', 'order_confirmation_failed', 'order_confirmed');
    expect(mocks.cart.clear).toHaveBeenCalledTimes(1);
    view.rerender(<StrictMode><CheckoutPage /></StrictMode>);
    expectEvents('checkout_started', 'order_confirmation_failed', 'order_confirmation_failed', 'order_confirmed');
  });

  it('uses a new request key after editing a rejected submission without recounting entry', () => {
    render(<CheckoutPage />);
    submitOrder();
    orderFailure(new Error('network'));
    fireEvent.change(screen.getByTestId('input-note'), { target: { value: 'PRIVATE changed note' } });
    submitOrder();
    expect(mocks.create.mock.calls[1][0].data.requestId).not.toBe(mocks.create.mock.calls[0][0].data.requestId);
    orderSuccess(1);
    expectEvents('checkout_started', 'order_confirmation_failed', 'order_confirmed');
  });

  it.each(brokenTrackers)('tracker %s cannot disrupt rejection feedback, retry or successful purchase', async (mode) => {
    breakTracker(mode);
    render(<CheckoutPage />);
    submitOrder();
    orderFailure(new TypeError('network'));
    expect(screen.getByTestId('text-checkout-error')).toBeTruthy();
    expect(mocks.cart.clear).not.toHaveBeenCalled();
    submitOrder();
    orderSuccess(1);
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByTestId('state-order-success')).toBeTruthy();
    expect(mocks.create).toHaveBeenCalledTimes(2);
    expect(mocks.cart.clear).toHaveBeenCalledTimes(1);
    expect(mocks.setSavedPhone).toHaveBeenCalledWith(completeProfile.phone);
    expect(mocks.invalidateAll).toHaveBeenCalledTimes(1);
    expect(mocks.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['customerOrders'] });
    expectEvents(...(mode === 'absent' ? [] : ['checkout_started', 'order_confirmation_failed', 'order_confirmed']));
  });
});
