import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useListProducts, useListCategories, useListBrands, useListTags } from '@workspace/api-client-react';
import { useLang } from '@/lib/i18n';
import { btnDark, btnGhost, btnPrimary, inputCls } from '@/lib/util';

export const PRICE_MAX = 5000;
export interface Filters {
  categoryIds: string[];
  brandIds: string[];
  tags: string[];
  inStock: boolean;
  trending: boolean;
  minPrice: number;
  maxPrice: number;
}
export const emptyFilters: Filters = {
  categoryIds: [],
  brandIds: [],
  tags: [],
  inStock: false,
  trending: false,
  minPrice: 0,
  maxPrice: PRICE_MAX,
};
type ListParams = NonNullable<Parameters<typeof useListProducts>[0]>;

export function toParams(f: Filters, extra: { q?: string; sort?: string; limit?: number } = {}): ListParams {
  const p: Record<string, unknown> = {};
  if (extra.q) p.q = extra.q;
  if (extra.sort) p.sort = extra.sort;
  if (extra.limit) p.limit = extra.limit;
  if (f.categoryIds.length) p.categoryIds = f.categoryIds;
  if (f.brandIds.length) p.brandIds = f.brandIds;
  if (f.tags.length) p.tags = f.tags;
  if (f.inStock) p.inStock = true;
  if (f.trending) p.trending = true;
  if (f.minPrice > 0) p.minPrice = f.minPrice;
  if (f.maxPrice < PRICE_MAX) p.maxPrice = f.maxPrice;
  return p as ListParams;
}

export function activeCount(f: Filters) {
  return (
    f.categoryIds.length + f.brandIds.length + f.tags.length + (f.inStock ? 1 : 0) + (f.trending ? 1 : 0) +
    (f.minPrice > 0 || f.maxPrice < PRICE_MAX ? 1 : 0)
  );
}

const toggle = (arr: string[], v: string) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

function Chip({ on, onClick, children, id }: { on: boolean; onClick: () => void; children: string; id: string }) {
  return (
    <button
      onClick={onClick}
      data-testid={id}
      aria-pressed={on}
      className={`cursor-pointer rounded-full border px-3.5 py-2 text-sm font-semibold transition active:scale-95 ${on ? 'border-foreground bg-foreground text-background' : 'border-border bg-card hover:border-foreground/40'}`}
    >
      {children}
    </button>
  );
}

function Switch({ on, onChange, label, id }: { on: boolean; onChange: (v: boolean) => void; label: string; id: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      data-testid={id}
      className="flex w-full cursor-pointer items-center justify-between rounded-2xl border border-border bg-card px-4 py-3"
    >
      <span className="text-sm font-semibold">{label}</span>
      <span dir="ltr" className={`relative h-6 w-11 rounded-full transition ${on ? 'bg-primary' : 'bg-muted'}`}>
        <motion.span
          animate={{ x: on ? 20 : 2 }}
          transition={{ type: 'spring', stiffness: 500, damping: 30 }}
          className="absolute top-1 h-4 w-4 rounded-full bg-foreground"
        />
      </span>
    </button>
  );
}

export function FilterDrawer({
  open,
  onClose,
  applied,
  onApply,
  q,
}: {
  open: boolean;
  onClose: () => void;
  applied: Filters;
  onApply: (f: Filters) => void;
  q: string;
}) {
  const { t, lang } = useLang();
  const [draft, setDraft] = useState<Filters>(applied);
  const [minText, setMinText] = useState(String(applied.minPrice));
  const [maxText, setMaxText] = useState(String(applied.maxPrice));

  useEffect(() => {
    if (open) {
      setDraft(applied);
      setMinText(String(applied.minPrice));
      setMaxText(String(applied.maxPrice));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const cats = useListCategories();
  const brands = useListBrands();
  const tags = useListTags();
  const params = useMemo(() => toParams(draft, { q, limit: 1 }), [draft, q]);
  const count = useListProducts(params, { query: { enabled: open, queryKey: ['/api/products', 'preview', params] } });

  const setPrice = (lo: number, hi: number) => {
    setDraft((d) => ({ ...d, minPrice: lo, maxPrice: hi }));
    setMinText(String(lo));
    setMaxText(String(hi));
  };
  const applyPrice = () => {
    let lo = Math.max(0, Math.min(PRICE_MAX, Number(minText) || 0));
    let hi = Math.max(0, Math.min(PRICE_MAX, Number(maxText) || PRICE_MAX));
    if (lo > hi) [lo, hi] = [hi, lo];
    setPrice(lo, hi);
  };
  const pct = (v: number) => (v / PRICE_MAX) * 100;

  const group = (title: string) => (
    <div className="mb-3 font-mono text-[11px] font-bold tracking-[0.25em] text-muted-foreground">{title}</div>
  );

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70]" data-testid="drawer-filters">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-foreground/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 40 }}
            className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[92dvh] max-w-xl flex-col rounded-t-[2rem] bg-background"
          >
            <div className="flex items-center justify-between px-5 pt-5 pb-3">
              <h2 className="font-display text-xl font-bold">{t('تصفية المنتجات', 'Filters')}</h2>
              <button onClick={onClose} aria-label={t('إغلاق', 'Close')} data-testid="button-close-filters" className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-muted">
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 space-y-7 overflow-y-auto px-5 pb-6">
              <section>
                {group(t('الفئات', 'CATEGORIES'))}
                <div className="flex flex-wrap gap-2">
                  {cats.data?.map((c) => (
                    <Chip key={c.id} id={`chip-category-${c.slug}`} on={draft.categoryIds.includes(c.id)} onClick={() => setDraft((d) => ({ ...d, categoryIds: toggle(d.categoryIds, c.id) }))}>
                      {lang === 'ar' ? c.nameArabic : c.nameEnglish}
                    </Chip>
                  ))}
                  {cats.isLoading && <div className="skel h-9 w-full" />}
                </div>
              </section>
              <section>
                {group(t('العلامات التجارية', 'BRANDS'))}
                <div className="flex flex-wrap gap-2">
                  {brands.data?.map((b) => (
                    <Chip key={b.id} id={`chip-brand-${b.slug}`} on={draft.brandIds.includes(b.id)} onClick={() => setDraft((d) => ({ ...d, brandIds: toggle(d.brandIds, b.id) }))}>
                      {b.name}
                    </Chip>
                  ))}
                  {brands.isLoading && <div className="skel h-9 w-full" />}
                </div>
              </section>
              {tags.data && tags.data.length > 0 && (
                <section>
                  {group(t('الوسوم والمواصفات', 'TAGS & SPECS'))}
                  <div className="flex flex-wrap gap-2">
                    {tags.data.map((g) => (
                      <Chip key={g.id} id={`chip-tag-${g.slug}`} on={draft.tags.includes(g.slug)} onClick={() => setDraft((d) => ({ ...d, tags: toggle(d.tags, g.slug) }))}>
                        {lang === 'ar' ? g.nameArabic : g.nameEnglish}
                      </Chip>
                    ))}
                  </div>
                </section>
              )}
              <section className="space-y-2">
                <Switch id="switch-in-stock" on={draft.inStock} onChange={(v) => setDraft((d) => ({ ...d, inStock: v }))} label={t('المتوفر فقط', 'In-Stock Only')} />
                <Switch id="switch-trending" on={draft.trending} onChange={(v) => setDraft((d) => ({ ...d, trending: v }))} label={t('الرائج فقط', 'Trending only')} />
              </section>
              <section>
                {group(t('السعر (د.ل)', 'PRICE (LYD)'))}
                <div dir="ltr" className="dual-range" data-testid="slider-price">
                  <div className="absolute inset-x-3 top-[12px] h-1 rounded-full bg-muted" />
                  <div className="absolute top-[12px] h-1 rounded-full bg-foreground" style={{ left: `calc(12px + (100% - 24px) * ${pct(draft.minPrice) / 100})`, right: `calc(12px + (100% - 24px) * ${1 - pct(draft.maxPrice) / 100})` }} />
                  <input type="range" min={0} max={PRICE_MAX} step={10} value={draft.minPrice} aria-label="min price" onChange={(e) => setPrice(Math.min(Number(e.target.value), draft.maxPrice), draft.maxPrice)} />
                  <input type="range" min={0} max={PRICE_MAX} step={10} value={draft.maxPrice} aria-label="max price" onChange={(e) => setPrice(draft.minPrice, Math.max(Number(e.target.value), draft.minPrice))} />
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <input className={inputCls} inputMode="numeric" value={minText} onChange={(e) => setMinText(e.target.value.replace(/\D/g, ''))} placeholder={t('الأدنى', 'Min')} data-testid="input-min-price" />
                  <span className="text-muted-foreground">-</span>
                  <input className={inputCls} inputMode="numeric" value={maxText} onChange={(e) => setMaxText(e.target.value.replace(/\D/g, ''))} placeholder={t('الأعلى', 'Max')} data-testid="input-max-price" />
                  <button onClick={applyPrice} className={`${btnDark} shrink-0`} data-testid="button-apply-price">{t('تطبيق السعر', 'Apply Price')}</button>
                </div>
              </section>
            </div>
            <div className="flex gap-3 border-t border-border bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <button
                onClick={() => {
                  setDraft(emptyFilters);
                  setMinText('0');
                  setMaxText(String(PRICE_MAX));
                }}
                className={btnGhost}
                data-testid="button-clear-all"
              >
                {t('مسح الكل', 'Clear All')}
              </button>
              <button
                onClick={() => {
                  onApply(draft);
                  onClose();
                }}
                className={`${btnPrimary} flex-1`}
                data-testid="button-show-products"
              >
                {count.isLoading || count.isFetching
                  ? t('عرض المنتجات...', 'Show Products...')
                  : t(`عرض النتائج (${count.data?.total ?? 0})`, `Show ${count.data?.total ?? 0} ${count.data?.total === 1 ? 'product' : 'products'}`)}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
