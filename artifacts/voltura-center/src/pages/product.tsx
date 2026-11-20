import { useState } from 'react';
import { Link, useLocation, useParams } from 'wouter';
import { Check, Minus, Plus, ShoppingCart, RefreshCw, Truck, ShieldCheck, MessageCircle, ChevronLeft, ChevronRight } from 'lucide-react';
import { useGetProduct, useListTags } from '@workspace/api-client-react';
import { Shell } from '@/components/shell';
import { ProductImage } from '@/components/product-card';
import { useLang, money, img } from '@/lib/i18n';
import { useCart } from '@/lib/cart';
import { btnDark, btnPrimary, useSeo } from '@/lib/util';
import { productBadges } from '@/lib/product-badges';

export default function ProductPage() {
  const { id = '' } = useParams<{ id: string }>();
  const { t, lang } = useLang();
  const [, setLocation] = useLocation();
  const { add, lines, setQty, remove } = useCart();
  const { data: p, isLoading, isError, refetch } = useGetProduct(id);
  const tags = useListTags();
  const [msg, setMsg] = useState('');
  const [imageIndex, setImageIndex] = useState(0);

  const name = p ? (p.nameEnglish || p.nameArabic) : t('منتج', 'Product');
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
    if (qty === 0) {
      const result = add(p, 1);
      if (result === 'out') return setMsg('نفد من المخزون');
      if (result === 'limit') return setMsg('وصلت للحد المتاح في السلة');
    }
    setLocation('/checkout');
  };
  const gallery = [...new Set([p.imageUrl, ...p.imageUrls].filter((url): url is string => Boolean(url)))];
  const selectedImage = gallery[imageIndex] ?? p.imageUrl;

  return (
    <Shell>
      <div className="mx-auto max-w-7xl px-4 pt-5 pb-28 md:py-10">
        <div className="grid gap-6 md:grid-cols-[1.05fr_.95fr] md:gap-12">
          <div>
            <div className="product-gallery group relative aspect-square overflow-hidden rounded-xl md:rounded-2xl">
              {selectedImage ? <img src={img(selectedImage) ?? ''} alt={name} className="h-full w-full object-contain p-5 md:p-10" /> : <ProductImage p={p} className="h-full w-full" />}
              {productBadges(p).discount && <span className="absolute start-4 top-4 rounded-md bg-accent px-3 py-1.5 text-xs font-bold text-accent-foreground">خصم {productBadges(p).discount}%</span>}
              {gallery.length > 1 && <>
                <button onClick={() => setImageIndex((i) => (i - 1 + gallery.length) % gallery.length)} aria-label="الصورة السابقة" className="absolute start-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card/90 shadow-sm"><ChevronRight size={18} /></button>
                <button onClick={() => setImageIndex((i) => (i + 1) % gallery.length)} aria-label="الصورة التالية" className="absolute end-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card/90 shadow-sm"><ChevronLeft size={18} /></button>
              </>}
              {gallery.length > 1 && <div className="absolute inset-x-0 bottom-4 flex justify-center gap-1.5">{gallery.map((_, i) => <button key={i} onClick={() => setImageIndex(i)} aria-label={`عرض الصورة ${i + 1}`} className={`h-2 rounded-full transition-all ${i === imageIndex ? 'w-6 bg-primary' : 'w-2 bg-foreground/25'}`} />)}</div>}
            </div>
            {gallery.length > 1 && <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">{gallery.map((image, i) => <button key={image} onClick={() => setImageIndex(i)} className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 bg-card ${i === imageIndex ? 'border-primary' : 'border-border'}`}><img src={img(image) ?? ''} alt="" className="h-full w-full object-contain" /></button>)}</div>}
          </div>
          <div className="flex flex-col md:pt-3">
            <div className="flex flex-wrap gap-2"><span className="rounded-full bg-muted px-3 py-1 text-xs font-bold">{p.categoryNameArabic}</span>{p.brandName && <span dir="ltr" className="rounded-full bg-muted px-3 py-1 text-xs font-semibold">{p.brandName}</span>}</div>
            <h1 className="mt-4 font-display text-2xl font-bold leading-tight md:text-4xl" data-testid="text-product-name">{name}</h1>
            <div className="mt-5 flex items-center justify-between gap-4">
              <div className="flex items-baseline gap-3"><span className="font-display text-2xl font-bold md:text-3xl" data-testid="text-product-price">{money(p.price, lang)}</span>{productBadges(p).discount && <span className="text-sm text-muted-foreground line-through">{money(p.basePrice, lang)}</span>}</div>
              <span className={`text-sm font-bold ${out ? 'text-destructive' : 'text-primary-ink'}`} data-testid="text-stock">{out ? 'نفد من المخزون' : 'متوفر'}</span>
            </div>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">تُحدّد رسوم التوصيل عند إتمام الطلب</p>
            <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
              <span className="rounded-full border border-border bg-card px-4 py-2.5">توصيل سريع</span><span className="rounded-full border border-border bg-card px-4 py-2.5">منتجات أصلية</span><span className="rounded-full border border-border bg-card px-4 py-2.5">خدمة عملاء</span>
            </div>
            {p.tags.length > 0 && <div className="mt-4 flex flex-wrap gap-2">{p.tags.map((s) => <span key={s} className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold">{tagMap.get(s) ?? s}</span>)}</div>}
            {!out && <div className="mt-6 hidden items-center gap-3 md:flex">
              <div className="flex h-12 items-center rounded-full border border-input bg-card">
                <button onClick={() => changeQty(qty - 1)} disabled={qty === 0} className="flex h-12 w-11 items-center justify-center disabled:opacity-40" aria-label="تقليل الكمية" data-testid="button-qty-minus"><Minus size={16} /></button>
                <span className="w-8 text-center font-mono font-bold" data-testid="text-qty">{qty}</span>
                <button onClick={() => changeQty(qty + 1)} disabled={qty >= max} className="flex h-12 w-11 items-center justify-center disabled:opacity-40" aria-label="زيادة الكمية" data-testid="button-qty-plus"><Plus size={16} /></button>
              </div>
              <button onClick={handleCartAction} className={`${btnPrimary} flex-1`} data-testid="button-add-to-cart">{msg === 'أضيف إلى السلة' ? <Check size={18} /> : <ShoppingCart size={18} />}{qty > 0 ? 'عرض السلة' : 'أضف إلى السلة'}</button>
            </div>}
            {!out && <button onClick={buyNow} disabled={qty === 0} className={`${btnDark} mt-3 hidden md:flex`} data-testid="button-buy-now">إتمام الشراء</button>}
            <div className="mt-8 border-t border-border pt-6">
              <h2 className="font-display text-xl font-bold">تفاصيل المنتج</h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-8 text-muted-foreground">{p.descriptionArabic}</p>
              <div className="mt-5 space-y-3 border-t border-border pt-4 text-sm">
                <div className="flex items-center gap-3"><Truck size={18} className="text-primary" /><span>تُحدّد رسوم التوصيل عند إتمام الطلب</span></div>
                <div className="flex items-center gap-3"><ShieldCheck size={18} className="text-primary" /><span>طلب سهل من دون إنشاء حساب</span></div>
                <div className="flex items-center gap-3"><MessageCircle size={18} className="text-primary" /><span>تواصل معنا لأي استفسار</span></div>
              </div>
              <div className="mt-5 font-mono text-[10px] tracking-widest text-muted-foreground">SKU {p.sku}</div>
            </div>
          </div>
        </div>
      </div>
      {!out && <div className="fixed inset-x-3 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 rounded-2xl border border-border bg-card/95 p-3 shadow-lg backdrop-blur md:hidden">
        <div className="flex items-center gap-2">
          <button onClick={handleCartAction} className={`${btnPrimary} flex-1`} data-testid="button-add-to-cart-mobile">{qty > 0 ? 'عرض السلة' : 'أضف إلى السلة'} <ShoppingCart size={17} /></button>
          <div className="flex h-11 items-center rounded-full border border-border">
            <button onClick={() => changeQty(qty - 1)} disabled={qty === 0} className="h-10 w-9 disabled:opacity-40" aria-label="تقليل الكمية" data-testid="button-qty-minus-mobile"><Minus size={14} className="mx-auto" /></button><span className="w-5 text-center text-sm font-bold" data-testid="text-qty-mobile">{qty}</span><button onClick={() => changeQty(qty + 1)} disabled={qty >= max} className="h-10 w-9 disabled:opacity-40" aria-label="زيادة الكمية" data-testid="button-qty-plus-mobile"><Plus size={14} className="mx-auto" /></button>
          </div>
          <strong className="min-w-[4rem] text-center text-sm">{money(p.price, lang)}</strong>
        </div>
      </div>}
      {msg && <div role="status" className="fixed bottom-36 left-1/2 z-40 -translate-x-1/2 rounded-full bg-foreground px-4 py-2 text-sm font-semibold text-background">{msg}</div>}
    </Shell>
  );
}
