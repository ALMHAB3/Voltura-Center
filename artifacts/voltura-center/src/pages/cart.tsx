import { Link } from 'wouter';
import { Minus, Plus, Trash2, ShoppingCart } from 'lucide-react';
import { Shell, PageTitle } from '@/components/shell';
import { useLang, money, img } from '@/lib/i18n';
import { useCart, useCartRefresh } from '@/lib/cart';
import { btnPrimary, btnDark, useSeo } from '@/lib/util';

export default function CartPage() {
  const { t, lang } = useLang();
  const { lines, total, setQty, remove, clear } = useCart();
  const cartQuery = useCartRefresh();
  const unavailable = lines.some((line) => line.quantity > line.stock);
  useSeo(t('السلة', 'Cart'), t('راجع منتجاتك قبل إتمام الطلب.', 'Review your items before checkout.'));
  return (
    <Shell>
      <PageTitle eyebrow={t('طلبك', 'YOUR ORDER')} title={t('السلة', 'Cart')} />
      <div className="mx-auto max-w-3xl px-4">
        {lines.length === 0 ? (
          <div className="flex flex-col items-center gap-4 rounded-3xl border border-dashed border-border py-16 text-center" data-testid="state-empty-cart">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted"><ShoppingCart size={28} /></div>
            <p className="font-display text-xl font-bold">{t('سلتك فارغة', 'Your cart is empty')}</p>
            <Link href="/store" className={btnPrimary} data-testid="link-browse-store">{t('تصفح المتجر', 'Browse the store')}</Link>
          </div>
        ) : (
          <>
            <ul className="space-y-3">
              {lines.map((l) => {
                const src = img(l.imageUrl);
                return (
                  <li key={l.productId} className="flex gap-3 rounded-3xl border border-card-border bg-card p-3" data-testid={`row-cart-${l.productId}`}>
                    <Link href={`/product/${l.productId}`} className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-foreground">
                      {src && <img src={src} alt={lang === 'ar' ? l.nameArabic : l.nameEnglish} width={96} height={96} className="h-full w-full object-cover" />}
                    </Link>
                    <div className="flex flex-1 flex-col justify-between">
                      <div className="flex justify-between gap-2">
                        <span className="text-sm font-semibold leading-snug">{lang === 'ar' ? l.nameArabic : l.nameEnglish}</span>
                        <button onClick={() => remove(l.productId)} aria-label={t('حذف', 'Remove')} className="h-8 w-8 shrink-0 cursor-pointer text-muted-foreground hover:text-destructive" data-testid={`button-remove-${l.productId}`}><Trash2 size={17} /></button>
                      </div>
                      {l.quantity > l.stock && <p className="text-xs text-destructive">{t('الكمية المطلوبة غير متوفرة. عدّل الكمية أو احذف المنتج.', 'The requested quantity is unavailable. Adjust the quantity or remove the item.')}</p>}
                      <div className="flex items-center justify-between">
                        <div className="flex h-9 items-center rounded-full border border-input">
                          <button onClick={() => setQty(l.productId, l.quantity - 1)} className="flex h-9 w-9 cursor-pointer items-center justify-center" aria-label="-" data-testid={`button-dec-${l.productId}`}><Minus size={14} /></button>
                          <span className="w-7 text-center font-mono text-sm font-bold" data-testid={`text-cart-qty-${l.productId}`}>{l.quantity}</span>
                          <button onClick={() => setQty(l.productId, l.quantity + 1)} disabled={l.quantity >= Math.min(l.stock, 25)} className="flex h-9 w-9 cursor-pointer items-center justify-center disabled:opacity-30" aria-label="+" data-testid={`button-inc-${l.productId}`}><Plus size={14} /></button>
                        </div>
                        <span className="font-display font-bold">{money(l.price * l.quantity, lang)}</span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="mt-6 rounded-3xl bg-foreground p-5 text-background">
              <div className="flex items-center justify-between">
                <span className="text-background/70">{t('الإجمالي', 'Total')}</span>
                <span className="font-display text-3xl font-bold text-primary" data-testid="text-cart-total">{money(total, lang)}</span>
              </div>
              <p className="mt-1 text-xs text-background/50">{t('الدفع عند الاستلام أو بالتحويل المصرفي', 'Cash on delivery or bank transfer')}</p>
              {cartQuery.isError && <p className="mt-2 text-sm text-accent" role="alert">{t('تعذر تحديث الأسعار والمخزون.', 'Could not refresh prices and stock.')}</p>}
              <div className="mt-4 flex gap-2">
                {!unavailable && !cartQuery.isError && !cartQuery.isFetching ? <Link href="/checkout" className={`${btnPrimary} flex-1`} data-testid="link-checkout">{t('متابعة إلى إتمام الشراء', 'Proceed to Checkout')}</Link> : <button disabled className={`${btnPrimary} flex-1`} data-testid="button-checkout-unavailable">{t('جارٍ مراجعة السلة', 'Reviewing cart')}</button>}
                <button onClick={clear} className={`${btnDark} border border-background/20 bg-transparent text-background`} data-testid="button-clear-cart">{t('تفريغ السلة', 'Clear cart')}</button>
              </div>
            </div>
          </>
        )}
      </div>
    </Shell>
  );
}
