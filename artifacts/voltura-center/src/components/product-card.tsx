import { useState } from 'react';
import { Link } from 'wouter';
import { motion } from 'framer-motion';
import { Check, Clock, Eye, Flame, Gamepad2, RefreshCw, SearchX, ShoppingCart, TrendingDown } from 'lucide-react';
import type { Product } from '@workspace/api-client-react';
import { useLang, money, img } from '@/lib/i18n';
import { useCart } from '@/lib/cart';
import { btnDark } from '@/lib/util';
import { productBadges } from '@/lib/product-badges';

export function ProductImage({ p, className = '' }: { p: Pick<Product, 'imageUrl' | 'nameArabic' | 'nameEnglish'>; className?: string }) {
  const { lang } = useLang();
  const src = img(p.imageUrl);
  return (
    <div className={`relative overflow-hidden bg-muted ${className}`}>
      {src ? (
        <img
          src={src}
          alt={lang === 'ar' ? p.nameArabic : p.nameEnglish}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-contain p-4 transition duration-500 group-hover:scale-105"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-muted-foreground/50">
          <Gamepad2 size={48} strokeWidth={1.3} />
        </div>
      )}
    </div>
  );
}

const badge = 'flex w-fit items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold leading-none';

export function ProductCard({ p, index = 0 }: { p: Product; index?: number }) {
  const { lang } = useLang();
  const { add } = useCart();
  const [flash, setFlash] = useState<string | null>(null);
  const b = productBadges(p);
  const href = `/product/${p.id}`;
  const onAdd = () => {
    const r = add(p, 1);
    setFlash(r);
    setTimeout(() => setFlash(null), 1200);
  };
  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 8) * 0.04 }}
      className="group flex flex-col overflow-hidden rounded-xl border border-card-border bg-card shadow-[var(--shadow-card)] transition-shadow duration-300 hover:shadow-[var(--shadow-card-hover)]"
      data-testid={`card-product-${p.id}`}
    >
      <div className="relative">
        <Link href={href} className="block" data-testid={`link-product-${p.id}`} tabIndex={-1} aria-hidden="true">
          <ProductImage p={p} className="aspect-square" />
        </Link>
        {/* Badges sit outside the hidden image link so screen readers announce them. */}
        <div className="pointer-events-none absolute bottom-2.5 start-2.5 flex flex-col items-start gap-1.5">
          {b.discount && (
            <span className={`${badge} bg-accent text-accent-foreground`} dir="ltr">
              <TrendingDown size={12} aria-hidden="true" />-{b.discount}%
            </span>
          )}
          {b.trending && (
            <span className={`${badge} bg-primary text-primary-foreground`}>
              <Flame size={12} aria-hidden="true" />رائج
            </span>
          )}
          {b.limited && (
            <span className={`${badge} border border-accent-ink/40 bg-card text-accent-ink`}>
              <Clock size={12} aria-hidden="true" />كمية محدودة
            </span>
          )}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3 md:p-4">
        {p.brandName && <span className="text-xs text-muted-foreground" dir="ltr">{p.brandName}</span>}
        <Link href={href} className="line-clamp-2 min-h-[2.8em] text-sm font-bold leading-[1.4] hover:text-accent-ink">
          {p.nameEnglish || p.nameArabic}
        </Link>
        <div className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-2">
          <span className="text-lg font-black leading-none" data-testid={`text-price-${p.id}`}>{money(p.price, lang)}</span>
          {b.discount && <span className="text-xs text-muted-foreground line-through">{money(p.basePrice, lang)}</span>}
        </div>
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={onAdd}
            disabled={b.soldOut}
            data-testid={`button-add-${p.id}`}
            className={`flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-bold transition active:scale-[.98] sm:text-sm ${
              b.soldOut
                ? 'cursor-not-allowed bg-muted text-muted-foreground'
                : 'bg-primary text-primary-foreground shadow-[var(--shadow-primary)] hover:brightness-95'
            }`}
          >
            {b.soldOut ? (
              'نفد المخزون'
            ) : (
              <>
                <motion.span key={flash ?? 'idle'} initial={{ scale: 0.4 }} animate={{ scale: 1 }} aria-hidden="true">
                  {flash === 'added' ? <Check size={16} /> : <ShoppingCart size={16} />}
                </motion.span>
                <span>{flash === 'added' ? 'أضيفت' : 'أضف للسلة'}</span>
              </>
            )}
          </button>
          {!b.soldOut && (
            <Link
              href={href}
              aria-label="عرض المنتج"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border text-foreground transition hover:border-foreground"
            >
              <Eye size={17} />
            </Link>
          )}
        </div>
        {flash === 'limit' && <div role="status" className="pt-1 text-[11px] text-accent-ink">وصلت للحد المتاح</div>}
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
