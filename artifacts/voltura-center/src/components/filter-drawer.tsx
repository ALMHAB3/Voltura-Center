import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, ChevronUp, SlidersHorizontal, X } from 'lucide-react';
import { useListProducts, useListCategories, useListBrands, useListTags } from '@workspace/api-client-react';
import { useLang } from '@/lib/i18n';
import { btnGhost, btnPrimary, inputCls } from '@/lib/util';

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
  return f.categoryIds.length + f.brandIds.length + f.tags.length + (f.inStock ? 1 : 0) +
    (f.trending ? 1 : 0) + (f.minPrice > 0 || f.maxPrice < PRICE_MAX ? 1 : 0);
}

const toggle = (arr: string[], value: string) => arr.includes(value)
  ? arr.filter((item) => item !== value)
  : [...arr, value];

function CheckRow({
  label,
  checked,
  onChange,
  id,
  prominent = false,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
  id: string;
  prominent?: boolean;
}) {
  return (
    <label
      htmlFor={id}
      className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl px-3 transition-colors hover:bg-muted/70 ${
        prominent ? 'bg-muted/70 font-bold' : ''
      }`}
    >
      <span className="text-sm">{label}</span>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="h-5 w-5 shrink-0 cursor-pointer accent-[hsl(var(--primary))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      />
    </label>
  );
}

function SwitchRow({ checked, onChange, label, id }: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  id: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      data-testid={id}
      className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-4 rounded-xl px-3 text-start transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <span className="text-sm">{label}</span>
      <span dir="ltr" className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? 'bg-primary' : 'bg-[hsl(var(--border))]'}`}>
        <motion.span
          animate={{ x: checked ? 20 : 2 }}
          transition={{ type: 'spring', stiffness: 500, damping: 32 }}
          className="absolute top-1 h-4 w-4 rounded-full bg-card shadow-sm"
        />
      </span>
    </button>
  );
}

function FilterSection({
  id,
  title,
  expanded,
  onToggle,
  count,
  children,
}: {
  id: string;
  title: string;
  expanded: boolean;
  onToggle: () => void;
  count?: number;
  children: ReactNode;
}) {
  const contentId = `filter-section-${id}`;
  return (
    <section className="border-b border-border/75 py-4">
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={contentId}
        onClick={onToggle}
        className="flex min-h-8 w-full items-center justify-between gap-3 text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <span className="flex items-center gap-2 font-display text-base font-bold">
          {title}
          {count !== undefined && count > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground">{count}</span>
          )}
        </span>
        {expanded ? <ChevronUp size={17} className="text-muted-foreground" /> : <ChevronDown size={17} className="text-muted-foreground" />}
      </button>
      <div id={contentId} hidden={!expanded} className="pt-3">
        {children}
      </div>
    </section>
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
  onApply: (filters: Filters) => void;
  q: string;
}) {
  const { t } = useLang();
  const [draft, setDraft] = useState<Filters>(applied);
  const [minText, setMinText] = useState(String(applied.minPrice));
  const [maxText, setMaxText] = useState(String(applied.maxPrice));
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    categories: true,
    availability: true,
    price: true,
    brands: true,
    tags: true,
  });
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    setDraft(applied);
    setMinText(String(applied.minPrice));
    setMaxText(String(applied.maxPrice));
    const previousOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
      }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const focusable = Array.from(panelRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
      previouslyFocused?.focus();
    };
  }, [open, applied]);

  const categories = useListCategories();
  const brands = useListBrands();
  const tags = useListTags();
  const params = useMemo(() => toParams(draft, { q, limit: 1 }), [draft, q]);
  const count = useListProducts(params, {
    query: { enabled: open, queryKey: ['/api/products', 'preview', params] },
  });
  const appliedCount = activeCount(applied);

  const setPrice = (minPrice: number, maxPrice: number) => {
    setDraft((current) => ({ ...current, minPrice, maxPrice }));
    setMinText(String(minPrice));
    setMaxText(String(maxPrice));
  };
  const applyPrice = () => {
    let minPrice = Math.max(0, Math.min(PRICE_MAX, Number(minText) || 0));
    let maxPrice = Math.max(0, Math.min(PRICE_MAX, Number(maxText) || PRICE_MAX));
    if (minPrice > maxPrice) [minPrice, maxPrice] = [maxPrice, minPrice];
    setPrice(minPrice, maxPrice);
  };
  const setSection = (key: string) => setExpanded((current) => ({ ...current, [key]: !current[key] }));
  const percentage = (value: number) => (value / PRICE_MAX) * 100;
  const groupSelectionCount = (values: string[]) => values.length;

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70]" data-testid="drawer-filters">
          <motion.button
            type="button"
            aria-label="إغلاق الفلاتر"
            tabIndex={-1}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 h-full w-full cursor-default bg-foreground/55 backdrop-blur-[2px]"
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="filter-drawer-title"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 38 }}
            className="absolute inset-y-0 end-0 flex w-[92vw] max-w-[30rem] flex-col border-s border-border bg-background shadow-2xl"
          >
            <header className="flex min-h-[5.1rem] shrink-0 items-center justify-between gap-4 border-b border-border bg-card px-5">
              <h2 id="filter-drawer-title" className="flex items-center gap-2 font-display text-xl font-bold">
                <SlidersHorizontal size={19} className="text-primary" />
                {t('فلترة', 'Filters')}
                {appliedCount > 0 && <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1.5 font-mono text-xs text-primary-foreground">{appliedCount}</span>}
              </h2>
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                aria-label="إغلاق"
                data-testid="button-close-filters"
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <X size={20} />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto px-5 pb-5">
              <FilterSection id="categories" title="الأقسام" expanded={expanded.categories} onToggle={() => setSection('categories')} count={groupSelectionCount(draft.categoryIds)}>
                <div className="space-y-1">
                  <CheckRow id="filter-all-categories" label="جميع الأقسام" checked={draft.categoryIds.length === 0} prominent={draft.categoryIds.length === 0} onChange={() => setDraft((current) => ({ ...current, categoryIds: [] }))} />
                  {categories.isLoading && <div className="space-y-2 py-2" aria-label="جارٍ تحميل الأقسام"><div className="skel h-10" /><div className="skel h-10" /></div>}
                  {categories.isError && <div role="alert" className="flex items-center justify-between gap-3 rounded-xl bg-muted p-3 text-sm"><span>تعذّر تحميل الأقسام</span><button type="button" onClick={() => categories.refetch()} className="font-bold text-primary underline">إعادة المحاولة</button></div>}
                  {categories.data?.map((category) => (
                    <CheckRow
                      key={category.id}
                      id={`filter-category-${category.slug}`}
                      label={category.nameArabic}
                      checked={draft.categoryIds.includes(category.id)}
                      onChange={() => setDraft((current) => ({ ...current, categoryIds: toggle(current.categoryIds, category.id) }))}
                    />
                  ))}
                </div>
              </FilterSection>

              <FilterSection id="availability" title="التوفر" expanded={expanded.availability} onToggle={() => setSection('availability')}>
                <div className="space-y-1">
                  <SwitchRow id="switch-in-stock" checked={draft.inStock} onChange={(value) => setDraft((current) => ({ ...current, inStock: value }))} label="المتوفر فقط" />
                  <SwitchRow id="switch-trending" checked={draft.trending} onChange={(value) => setDraft((current) => ({ ...current, trending: value }))} label="الأكثر رواجاً" />
                </div>
              </FilterSection>

              <FilterSection id="price" title="السعر" expanded={expanded.price} onToggle={() => setSection('price')} count={draft.minPrice > 0 || draft.maxPrice < PRICE_MAX ? 1 : 0}>
                <div className="space-y-4">
                  <div dir="ltr" className="dual-range" data-testid="slider-price">
                    <div className="absolute inset-x-3 top-3 h-1 rounded-full bg-muted" />
                    <div
                      className="absolute top-3 h-1 rounded-full bg-primary"
                      style={{
                        left: `calc(12px + (100% - 24px) * ${percentage(draft.minPrice) / 100})`,
                        right: `calc(12px + (100% - 24px) * ${1 - percentage(draft.maxPrice) / 100})`,
                      }}
                    />
                    <input
                      type="range"
                      min={0}
                      max={PRICE_MAX}
                      step={10}
                      value={draft.minPrice}
                      aria-label="السعر الأدنى"
                      onChange={(event) => setPrice(Math.min(Number(event.target.value), draft.maxPrice), draft.maxPrice)}
                    />
                    <input
                      type="range"
                      min={0}
                      max={PRICE_MAX}
                      step={10}
                      value={draft.maxPrice}
                      aria-label="السعر الأعلى"
                      onChange={(event) => setPrice(draft.minPrice, Math.max(Number(event.target.value), draft.minPrice))}
                    />
                  </div>
                  <div className="flex items-center gap-2" dir="rtl">
                    <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-input bg-card px-3">
                      <span className="shrink-0 text-xs text-muted-foreground">من</span>
                      <input className={`${inputCls} min-w-0 border-0 bg-transparent px-0 text-sm focus-visible:ring-0`} inputMode="numeric" value={minText} onChange={(event) => setMinText(event.target.value.replace(/\D/g, ''))} placeholder="0" aria-label="السعر من" data-testid="input-min-price" />
                      <span className="shrink-0 text-xs text-muted-foreground">دينار</span>
                    </label>
                    <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-input bg-card px-3">
                      <span className="shrink-0 text-xs text-muted-foreground">إلى</span>
                      <input className={`${inputCls} min-w-0 border-0 bg-transparent px-0 text-sm focus-visible:ring-0`} inputMode="numeric" value={maxText} onChange={(event) => setMaxText(event.target.value.replace(/\D/g, ''))} placeholder={String(PRICE_MAX)} aria-label="السعر إلى" data-testid="input-max-price" />
                      <span className="shrink-0 text-xs text-muted-foreground">دينار</span>
                    </label>
                  </div>
                  <button type="button" onClick={applyPrice} className="h-11 w-full rounded-full bg-primary text-sm font-bold text-primary-foreground transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" data-testid="button-apply-price">تطبيق السعر</button>
                </div>
              </FilterSection>

              <FilterSection id="brands" title="العلامات التجارية" expanded={expanded.brands} onToggle={() => setSection('brands')} count={groupSelectionCount(draft.brandIds)}>
                <div className="space-y-1">
                  <CheckRow id="filter-all-brands" label="جميع العلامات" checked={draft.brandIds.length === 0} prominent={draft.brandIds.length === 0} onChange={() => setDraft((current) => ({ ...current, brandIds: [] }))} />
                  {brands.isLoading && <div className="space-y-2 py-2" aria-label="جارٍ تحميل العلامات التجارية"><div className="skel h-10" /><div className="skel h-10" /></div>}
                  {brands.isError && <div role="alert" className="flex items-center justify-between gap-3 rounded-xl bg-muted p-3 text-sm"><span>تعذّر تحميل العلامات التجارية</span><button type="button" onClick={() => brands.refetch()} className="font-bold text-primary underline">إعادة المحاولة</button></div>}
                  {brands.data?.map((brand) => (
                    <CheckRow
                      key={brand.id}
                      id={`filter-brand-${brand.slug}`}
                      label={brand.name}
                      checked={draft.brandIds.includes(brand.id)}
                      onChange={() => setDraft((current) => ({ ...current, brandIds: toggle(current.brandIds, brand.id) }))}
                    />
                  ))}
                </div>
              </FilterSection>

              {tags.data && tags.data.length > 0 && (
                <FilterSection id="tags" title="المواصفات" expanded={expanded.tags} onToggle={() => setSection('tags')} count={groupSelectionCount(draft.tags)}>
                  <div className="space-y-1">
                    {tags.data.map((tag) => (
                      <CheckRow
                        key={tag.id}
                        id={`filter-tag-${tag.slug}`}
                        label={tag.nameArabic}
                        checked={draft.tags.includes(tag.slug)}
                        onChange={() => setDraft((current) => ({ ...current, tags: toggle(current.tags, tag.slug) }))}
                      />
                    ))}
                  </div>
                </FilterSection>
              )}
              {tags.isError && <div role="alert" className="py-4 text-sm text-muted-foreground">تعذّر تحميل المواصفات</div>}
            </div>

            <footer className="flex shrink-0 gap-3 border-t border-border bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={() => {
                  setDraft(emptyFilters);
                  setMinText('0');
                  setMaxText(String(PRICE_MAX));
                }}
                className={`${btnGhost} min-w-[7rem]`}
                data-testid="button-clear-all"
              >
                مسح الكل
              </button>
              <button
                type="button"
                onClick={() => {
                  onApply(draft);
                  onClose();
                }}
                className={`${btnPrimary} min-h-12 flex-1`}
                data-testid="button-show-products"
              >
                {count.isLoading || count.isFetching
                  ? 'جارٍ حساب النتائج…'
                  : count.isError
                    ? 'عرض المنتجات'
                    : `عرض ${Number(count.data?.total ?? 0).toLocaleString('ar')} منتج`}
              </button>
            </footer>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
