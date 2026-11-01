import { useState } from 'react';
import { Link, useLocation, useParams } from 'wouter';
import { Check, Minus, Plus, ShoppingCart, RefreshCw } from 'lucide-react';
import { useGetProduct, useListTags } from '@workspace/api-client-react';
import { Shell } from '@/components/shell';
import { ProductImage } from '@/components/product-card';
import { useLang, money, img } from '@/lib/i18n';
import { useCart } from '@/lib/cart';
import { btnDark, btnPrimary, useSeo } from '@/lib/util';

export default function ProductPage() {
  const { id = '' } = useParams<{ id: string }>();
  const { t, lang } = useLang();
  const [, setLocation] = useLocation();
  const { add, lines, setQty, remove } = useCart();
  const { data: p, isLoading, isError, refetch } = useGetProduct(id);
  const tags = useListTags();
  const [msg, setMsg] = useState('');

  const name = p ? (lang === 'ar' ? p.nameArabic : p.nameEnglish) : t('منتج', 'Product');
  useSeo(name, p ? (lang === 'ar' ? p.descriptionArabic : p.descriptionEnglish).slice(0, 150) || name : t('تفاصيل المنتج', 'Product details'), p ? img(p.imageUrl) : null);

  if (isLoading)
    return (
      <Shell>
        <div className="mx-auto grid max-w-5xl gap-8 px-4 py-8 md:grid-cols-2">
          <div className="skel aspect-square" />
          <div className="space-y-4"><div className="skel h-10" /><div className="skel h-24" /><div className="skel h-14" /></div>
        </div>
      </Shell>
    );
  if (isError || !p)
    return (
      <Shell>
        <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-24 text-center" data-testid="state-error">
          <h1 className="font-display text-2xl font-bold">{t('المنتج غير موجود', 'Product not found')}</h1>
          <div className="flex gap-2">
            <button onClick={() => refetch()} className={btnDark} data-testid="button-retry"><RefreshCw size={16} /> {t('إعادة المحاولة', 'Retry')}</button>
            <Link href="/store" className={btnPrimary}>{t('العودة للمتجر', 'Back to store')}</Link>
          </div>
        </div>
      </Shell>
    );

  const out = p.stock <= 0;
  const max = Math.min(p.stock, 25);
  const qty = lines.find((line) => line.productId === p.id)?.quantity ?? 0;
  const tagMap = new Map(tags.data?.map((x) => [x.slug, lang === 'ar' ? x.nameArabic : x.nameEnglish]));
  const changeQty = (next: number) => {
    if (next <= 0) {
      remove(p.id);
      setMsg('');
      return;
    }
    if (next > max) {
      setMsg(t('وصلت للحد المتاح في السلة', 'Cart already at available stock'));
      return;
    }
    if (qty === 0) {
      const result = add(p, next);
      if (result === 'out') return setMsg(t('نفد من المخزون', 'Out of stock'));
      if (result === 'limit') return setMsg(t('وصلت للحد المتاح في السلة', 'Cart already at available stock'));
    } else {
      setQty(p.id, next);
    }
    setMsg('');
  };
  const handleCartAction = () => {
    if (qty > 0) {
      setLocation('/cart');
      return;
    }
    const result = add(p, 1);
    if (result === 'out') return setMsg(t('نفد من المخزون', 'Out of stock'));
    if (result === 'limit') return setMsg(t('وصلت للحد المتاح في السلة', 'Cart already at available stock'));
    setMsg(t('أضيف إلى السلة', 'Added to cart'));
  };
  const buyNow = () => {
    if (qty > 0) setLocation('/checkout');
  };

  return (
    <Shell>
      <div className="mx-auto grid max-w-5xl gap-8 px-4 py-8 md:grid-cols-2">
        <ProductImage p={p} className="aspect-square rounded-[2rem]" />
        <div className="flex flex-col gap-4">
          <div className="font-mono text-xs tracking-[0.25em] text-accent">
            {[p.brandName, lang === 'ar' ? p.categoryNameArabic : p.categoryNameEnglish].filter(Boolean).join(' / ')}
          </div>
          <h1 className="font-display text-3xl font-bold leading-tight" data-testid="text-product-name">{name}</h1>
          <div className="font-display text-3xl font-bold" data-testid="text-product-price">{money(p.price, lang)}</div>
          <p className="leading-relaxed text-muted-foreground">{lang === 'ar' ? p.descriptionArabic : p.descriptionEnglish}</p>
          {p.tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {p.tags.map((s) => (
                <span key={s} className="rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold">{tagMap.get(s) ?? s}</span>
              ))}
            </div>
          )}
          <div className={`text-sm font-semibold ${out ? 'text-destructive' : 'text-foreground'}`} data-testid="text-stock">
            {out ? t('نفد من المخزون', 'Out of stock') : p.stock <= 5 ? t(`باقي ${p.stock} فقط`, `Only ${p.stock} left`) : t('متوفر', 'In stock')}
            <span className="ms-3 font-mono text-xs font-normal text-muted-foreground">SKU {p.sku}</span>
          </div>
          {!out && (
            <div className="flex items-center gap-3">
              <div className="flex h-11 items-center rounded-full border border-input bg-card">
                <button onClick={() => changeQty(qty - 1)} disabled={qty === 0} className="flex h-11 w-11 cursor-pointer items-center justify-center disabled:cursor-not-allowed disabled:opacity-40" aria-label="-" data-testid="button-qty-minus"><Minus size={16} /></button>
                <span className="w-8 text-center font-mono font-bold" data-testid="text-qty">{qty}</span>
                <button onClick={() => changeQty(qty + 1)} disabled={qty >= max} className="flex h-11 w-11 cursor-pointer items-center justify-center disabled:cursor-not-allowed disabled:opacity-40" aria-label="+" data-testid="button-qty-plus"><Plus size={16} /></button>
              </div>
              <button onClick={handleCartAction} className={`${btnPrimary} flex-1`} data-testid="button-add-to-cart">
                {msg === t('أضيف إلى السلة', 'Added to cart') ? <Check size={18} /> : <ShoppingCart size={18} />} {qty > 0 ? t('عرض السلة', 'View cart') : t('أضف للسلة', 'Add to cart')}
              </button>
            </div>
          )}
          {!out && <button onClick={buyNow} disabled={qty === 0} className={btnDark} data-testid="button-buy-now">{t('اشترِ الآن', 'Buy now')}</button>}
          {msg && <p className="text-sm text-muted-foreground" data-testid="text-cart-msg">{msg}</p>}
        </div>
      </div>
    </Shell>
  );
}
