import { useState } from 'react';
import { Link } from 'wouter';
import { motion } from 'framer-motion';
import { Check, Plus, Gamepad2, Flame, RefreshCw, SearchX } from 'lucide-react';
import type { Product } from '@workspace/api-client-react';
import { useLang, money, img } from '@/lib/i18n';
import { useCart } from '@/lib/cart';
import { btnDark } from '@/lib/util';

export function ProductImage({ p, className = '' }: { p: Pick<Product, 'imageUrl' | 'nameArabic' | 'nameEnglish'>; className?: string }) {
  const { lang } = useLang();
  const src = img(p.imageUrl);
  return (
    <div className={`relative overflow-hidden bg-foreground ${className}`}>
      {src ? (
        <img src={src} alt={lang === 'ar' ? p.nameArabic : p.nameEnglish} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-primary/60">
          <Gamepad2 size={48} />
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
      className="group flex flex-col overflow-hidden rounded-3xl border border-card-border bg-card"
      data-testid={`card-product-${p.id}`}
    >
      <Link href={`/product/${p.id}`} className="relative block" data-testid={`link-product-${p.id}`}>
        <ProductImage p={p} className="aspect-square" />
        <div className="absolute start-2.5 top-2.5 flex flex-col gap-1.5">
          {p.trending && (
            <span className="flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-[10px] font-bold text-white">
              <Flame size={11} /> {t('رائج', 'Trending')}
            </span>
          )}
          {out && <span className="rounded-full bg-background px-2.5 py-1 text-[10px] font-bold">{t('نفد', 'Sold out')}</span>}
          {!out && p.stock <= 5 && (
            <span className="rounded-full bg-primary px-2.5 py-1 text-[10px] font-bold text-primary-foreground">
              {t(`باقي ${p.stock}`, `${p.stock} left`)}
            </span>
          )}
        </div>
      </Link>
      <div className="flex flex-1 flex-col gap-1 p-3.5">
        <div className="font-mono text-[10px] tracking-widest text-muted-foreground">{p.brandName ?? p.sku}</div>
        <Link href={`/product/${p.id}`} className="line-clamp-2 min-h-[2.6em] text-sm font-semibold leading-snug">
          {lang === 'ar' ? p.nameArabic : p.nameEnglish}
        </Link>
        <div className="mt-auto flex items-center justify-between gap-2 pt-3">
          <span className="font-display text-base font-bold" data-testid={`text-price-${p.id}`}>{money(p.price, lang)}</span>
          <button
            onClick={onAdd}
            disabled={out}
            aria-label={t('أضف للسلة', 'Add to cart')}
            data-testid={`button-add-${p.id}`}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground transition active:scale-90 disabled:opacity-30"
          >
            <motion.span key={flash ?? 'idle'} initial={{ scale: 0.4, rotate: -90 }} animate={{ scale: 1, rotate: 0 }}>
              {flash === 'added' ? <Check size={18} /> : <Plus size={18} />}
            </motion.span>
          </button>
        </div>
        {flash === 'limit' && <div className="text-[11px] text-accent">{t('وصلت للحد المتاح', 'Stock limit reached')}</div>}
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
