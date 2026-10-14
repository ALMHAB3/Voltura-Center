import { Link } from 'wouter';
import { Minus, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { SideDrawer } from '@/components/side-drawer';
import { useLang, money, img } from '@/lib/i18n';
import { useCart, useCartRefresh } from '@/lib/cart';
import { btnGhost, btnPrimary } from '@/lib/util';

function Lines({ onClose }: { onClose: () => void }) {
  const { t, lang } = useLang();
  const { lines, total, setQty, remove } = useCart();
  const q = useCartRefresh();
  const blocked = lines.some((l) => l.quantity > l.stock);
  if (lines.length === 0)
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center" data-testid="state-empty-cart-drawer">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted"><ShoppingCart size={28} /></div>
        <p className="font-display text-lg font-bold">{t('سلتك فارغة', 'Your cart is empty')}</p>
        <Link href="/store" onClick={onClose} className={btnPrimary}>{t('تصفح المتجر', 'Browse the store')}</Link>
      </div>
    );
  return (
    <div className="flex h-full flex-col">
      <ul className="flex-1 space-y-3 overflow-y-auto p-4">
        {lines.map((l) => {
          const src = img(l.imageUrl);
          return (
            <li key={l.productId} className="flex gap-3 rounded-2xl border border-card-border bg-card p-2.5" data-testid={`row-drawer-cart-${l.productId}`}>
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-ink">{src && <img src={src} alt="" className="h-full w-full object-cover" />}</div>
              <div className="flex min-w-0 flex-1 flex-col justify-between">
                <div className="flex justify-between gap-2">
                  <span className="line-clamp-2 text-sm font-semibold leading-snug">{lang === 'ar' ? l.nameArabic : l.nameEnglish}</span>
                  <button onClick={() => remove(l.productId)} aria-label={t('حذف', 'Remove')} className="shrink-0 cursor-pointer text-muted-foreground hover:text-destructive"><Trash2 size={15} /></button>
                </div>
                {l.quantity > l.stock && <p className="text-[11px] text-destructive">{t(`المتوفر: ${l.stock}`, `Available: ${l.stock}`)}</p>}
                <div className="flex items-center justify-between">
                  <div className="flex h-8 items-center rounded-full border border-input">
                    <button onClick={() => setQty(l.productId, l.quantity - 1)} className="flex h-8 w-8 cursor-pointer items-center justify-center" aria-label="-"><Minus size={13} /></button>
                    <span className="w-6 text-center font-mono text-xs font-bold">{l.quantity}</span>
                    <button onClick={() => setQty(l.productId, l.quantity + 1)} disabled={l.quantity >= Math.min(l.stock, 25)} className="flex h-8 w-8 cursor-pointer items-center justify-center disabled:opacity-30" aria-label="+"><Plus size={13} /></button>
                  </div>
                  <span className="font-display text-sm font-bold">{money(l.price * l.quantity, lang)}</span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="space-y-3 border-t border-border bg-ink p-4">
        <div className="flex items-center justify-between">
          <span className="text-ink-foreground/70">{t('الإجمالي', 'Total')}</span>
          <span className="font-display text-2xl font-bold text-primary" data-testid="text-drawer-total">{money(total, lang)}</span>
        </div>
        {blocked || q.isError ? (
          <button disabled className={`${btnPrimary} w-full`}>{t('راجع الكميات في السلة', 'Review quantities in your cart')}</button>
        ) : (
          <Link href="/checkout" onClick={onClose} className={`${btnPrimary} w-full`} data-testid="link-drawer-checkout">{t('إتمام الشراء', 'Checkout')}</Link>
        )}
        <Link href="/cart" onClick={onClose} className={`${btnGhost} w-full`} data-testid="link-drawer-view-cart">{t('عرض السلة', 'View cart')}</Link>
      </div>
    </div>
  );
}

export function CartDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useLang();
  return (
    <SideDrawer open={open} onClose={onClose} title={t('سلة التسوق', 'Shopping Cart')} testId="drawer-cart">
      {open && <Lines onClose={onClose} />}
    </SideDrawer>
  );
}
