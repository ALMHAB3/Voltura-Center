import { useState } from 'react';
import { Link } from 'wouter';
import { motion } from 'framer-motion';
import { Check, Gamepad2, Flame, RefreshCw, SearchX, ShoppingCart } from 'lucide-react';
import type { Product } from '@workspace/api-client-react';
import { useLang, money, img } from '@/lib/i18n';
import { useCart } from '@/lib/cart';
import { btnDark } from '@/lib/util';

export function ProductImage({ p, className = '' }: { p: Pick<Product, 'imageUrl' | 'nameArabic' | 'nameEnglish'>; className?: string }) {
  const { lang } = useLang();
  const src = img(p.imageUrl);
  return (
    <div className={`relative overflow-hidden bg-white ${className}`}>
      {src ? (
        <img src={src} alt={lang === 'ar' ? p.nameArabic : p.nameEnglish} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-muted-foreground/40">
          <Gamepad2 size={48} strokeWidth={1.3} />
        </div>
      )}
    </div>
  );
}

export function ProductCard({ p, index = 0 }: { p: Product; index?: number }) {
  const { t, lang } = useLang();
  const { add } = useCart();
  const [flash, setFlash] = useState<string | null>(null);
  const out = p.stock <= 0;
  const onAdd = () => {
    const r = add(p, 1);
    setFlash(r);
    setTimeout(() => setFlash(null), 1200);
  };
  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 8) * 0.04 }}
      className="store-card group flex flex-col overflow-hidden rounded-[1.35rem] border border-card-border bg-card"
      data-testid={`card-product-${p.id}`}
    >
      <Link href={`/product/${p.id}`} className="relative block" data-testid={`link-product-${p.id}`}>
        <ProductImage p={p} className="aspect-square" />
        <div className="absolute start-2.5 top-2.5 flex flex-col gap-1.5">
          {p.discountPercent > 0 && <span className="rounded-full bg-accent px-2.5 py-1 text-[10px] font-bold text-white">-{p.discountPercent}%</span>}
          {p.trending && !p.discountPercent && <span className="flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-[10px] font-bold text-white"><Flame size={11} /> رائج</span>}
          {out && <span className="rounded-full bg-background px-2.5 py-1 text-[10px] font-bold">{t('نفد', 'Sold out')}</span>}
          {!out && p.stock <= 5 && (
            <span className="rounded-full bg-primary px-2.5 py-1 text-[10px] font-bold text-primary-foreground">
              {t(`باقي ${p.stock}`, `${p.stock} left`)}
            </span>
          )}
        </div>
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <span className="w-fit rounded-full bg-muted px-2.5 py-1 text-[10px] font-bold text-muted-foreground">{p.categoryNameArabic || 'إكسسوارات'}</span>
        <Link href={`/product/${p.id}`} className="line-clamp-2 min-h-[2.7em] text-[13px] font-bold leading-[1.4]">
          {p.nameEnglish || p.nameArabic}
        </Link>
        <div className="mt-auto flex items-baseline justify-between gap-1 pt-2">
          <span className="font-display text-sm font-bold md:text-base" data-testid={`text-price-${p.id}`}>{money(p.price, lang)}</span>
          {p.discountPercent > 0 && <span className="text-[11px] text-destructive line-through">{money(p.basePrice, lang)}</span>}
        </div>
        <div className="flex items-center justify-between gap-2 pt-1">
          <span className={`flex items-center gap-1 text-[10px] font-bold ${out ? 'text-destructive' : 'text-emerald-700'}`}>{!out && <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />}{out ? 'نفد المخزون' : 'متوفر'}</span>
          <button
            onClick={onAdd}
            disabled={out}
            aria-label="أضف إلى السلة"
            data-testid={`button-add-${p.id}`}
            className="flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-primary px-2 text-[11px] font-bold text-primary-foreground transition active:scale-[.98] disabled:opacity-40 sm:max-w-[9rem] sm:text-xs"
          >
            <motion.span key={flash ?? 'idle'} initial={{ scale: 0.4, rotate: -90 }} animate={{ scale: 1, rotate: 0 }}>
              {flash === 'added' ? <Check size={15} /> : <ShoppingCart size={14} />}
            </motion.span>
            <span>{flash === 'added' ? 'أضيفت' : 'أضف للسلة'}</span>
          </button>
        </div>
        {flash === 'limit' && <div role="status" className="text-[11px] text-accent">وصلت للحد المتاح</div>}
      </div>
    </motion.article>
  );
}

export function ProductGrid({
  items,
  isLoading,
  isError,
  refetch,
  onReset,
  cols = 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4',
}: {
  items?: Product[];
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
  onReset?: () => void;
  cols?: string;
}) {
  const { t } = useLang();
  if (isLoading)
    return (
      <div className={`grid gap-3 md:gap-5 ${cols}`}>
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="skel aspect-[3/4]" />
        ))}
      </div>
    );
  if (isError)
    return (
      <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-border py-14 text-center" data-testid="state-error">
        <p className="font-semibold">{t('تعذر تحميل المنتجات', 'Could not load products')}</p>
        <button onClick={refetch} className={btnDark} data-testid="button-retry">
          <RefreshCw size={16} /> {t('إعادة المحاولة', 'Retry')}
        </button>
      </div>
    );
  if (!items || items.length === 0)
    return (
      <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-border py-16 text-center" data-testid="state-empty">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted"><SearchX size={28} /></div>
        <p className="font-display text-lg font-bold">{t('لا توجد منتجات مطابقة', 'No matching products')}</p>
        <p className="text-sm text-muted-foreground">{t('جرّب تغيير الفلاتر أو كلمات البحث', 'Try changing filters or search terms')}</p>
        {onReset && (
          <button onClick={onReset} className={btnDark} data-testid="button-reset-filters">{t('مسح الكل', 'Clear all')}</button>
        )}
      </div>
    );
  return (
    <div className={`grid gap-3 md:gap-5 ${cols}`}>
      {items.map((p, i) => (
        <ProductCard key={p.id} p={p} index={i} />
      ))}
    </div>
  );
}
