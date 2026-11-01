import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { customFetch } from '@workspace/api-client-react';
import { CartProvider, useCart } from '../src/lib/cart';
import { LangProvider, useLang } from '../src/lib/i18n';
import { trackOrders } from '../src/lib/orders-api';

vi.mock('@workspace/api-client-react',()=>({customFetch:vi.fn()}));
afterEach(()=>vi.restoreAllMocks());

function LanguageProbe() {
  const {lang,setLang}=useLang();
  return <button onClick={()=>setLang('en')}>{lang}</button>;
}
function CartProbe() {
  const {count,clear}=useCart();
  return <button onClick={clear}>{count}</button>;
}

describe('browser and API error handling',()=>{
  it('keeps language switching usable when browser storage is blocked',()=>{
    vi.spyOn(Storage.prototype,'getItem').mockImplementation(()=>{throw new DOMException('Blocked','SecurityError');});
    vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw new DOMException('Blocked','SecurityError');});
    render(<LangProvider><LanguageProbe/></LangProvider>);
    expect(screen.getByRole('button').textContent).toBe('ar');
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('button').textContent).toBe('en');
  });

  it('keeps the in-memory cart usable when persistence fails',()=>{
    vi.spyOn(Storage.prototype,'getItem').mockReturnValue(JSON.stringify([{productId:'1',quantity:1,price:10,stock:1}]));
    vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw new DOMException('Full','QuotaExceededError');});
    render(<CartProvider><CartProbe/></CartProvider>);
    expect(screen.getByRole('button').textContent).toBe('1');
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('button').textContent).toBe('0');
  });

  it('rejects null tracking responses instead of crashing the tracking page',async()=>{
    vi.mocked(customFetch).mockResolvedValueOnce(null);
    await expect(trackOrders('VC-TEST')).rejects.toThrow('tracking response was invalid');
  });

  it('accepts card-payment tracking data and returns ISO date strings',async()=>{
    vi.mocked(customFetch).mockResolvedValueOnce([{
      orderNumber:'VC-TEST',status:'pending',paymentMethod:'stripe',totalPrice:10,
      createdAt:'2026-11-01T12:00:00.000Z',updatedAt:'2026-11-01T12:00:00.000Z',
      items:[{productName:'Test product',quantity:1}],
    }]);
    const [order]=await trackOrders('VC-TEST');
    expect(order.paymentMethod).toBe('stripe');
    expect(order.createdAt).toBe('2026-11-01T12:00:00.000Z');
  });
});
