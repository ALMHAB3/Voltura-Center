import { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { listProducts, getListProductsQueryKey } from '@workspace/api-client-react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Shell, PageTitle } from '@/components/shell';
import { ProductGrid } from '@/components/product-card';
import { FilterDrawer, activeCount, emptyFilters, toParams, type Filters } from '@/components/filter-drawer';
import { useLang } from '@/lib/i18n';
import { btnDark, inputCls, useDebounced, useSeo } from '@/lib/util';

type SortKey = 'featured' | 'price-asc' | 'price-desc' | 'newest';

export default function StorePage() {
  const { t } = useLang();
  useSeo(t('المتجر', 'Store'), t('تصفح سماعات وماوسات وكيبوردات وملحقات الألعاب بالأسعار بالدينار الليبي.', 'Browse gaming headsets, mice, keyboards and accessories, priced in Libyan dinars.'));
  const initial = new URLSearchParams(window.location.search);
  const [q, setQ] = useState(initial.get('q') ?? '');
  const dq = useDebounced(q.trim());
  const [filters, setFilters] = useState<Filters>(() => ({
    ...emptyFilters,
    categoryIds: initial.get('category') ? [initial.get('category') as string] : [],
  }));
  const [sort, setSort] = useState<SortKey>('featured');
  const [open, setOpen] = useState(false);

  const params = useMemo(() => toParams(filters, { q: dq, sort, limit:12 }), [filters, dq, sort]);
  const list = useInfiniteQuery({
    queryKey:[...getListProductsQueryKey(params),'infinite'],
    initialPageParam:0,
    queryFn:({pageParam,signal})=>listProducts({...params,limit:12,offset:pageParam},{signal}),
    getNextPageParam:(page,pages)=>{
      const loaded=pages.reduce((count,p)=>count+p.items.length,0);
      return page.items.length>0&&loaded<page.total?loaded:undefined;
    },
  });
  const items=list.data?.pages.flatMap(page=>page.items)??[];
  const n = activeCount(filters);
  const total = list.data?.pages.at(-1)?.total ?? 0;

  return (
    <Shell>
      <PageTitle eyebrow={t('الكتالوج', 'CATALOG')} title={t('المتجر', 'The Store')} />
      <div className="mx-auto max-w-6xl px-4">
        <div className="sticky top-16 z-30 -mx-4 flex gap-2 bg-background/90 px-4 py-3 backdrop-blur">
          <div className="relative flex-1">
            <Search size={17} className="absolute start-3.5 top-3.5 text-muted-foreground" />
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
              }}
              placeholder={t('ابحث عن سماعة، ماوس...', 'Search headset, mouse...')}
              className={`${inputCls} ps-10`}
              data-testid="input-search"
            />
            {q && (
              <button onClick={() => setQ('')} aria-label="clear" className="absolute end-2 top-2 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-muted" data-testid="button-clear-search">
                <X size={14} />
              </button>
            )}
          </div>
          <button onClick={() => setOpen(true)} className={`${btnDark} relative`} data-testid="button-open-filters">
            <SlidersHorizontal size={16} />
            <span className="hidden sm:inline">{t('تصفية', 'Filter')}</span>
            {n > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 font-mono text-[11px] text-primary-foreground">{n}</span>}
          </button>
        </div>
        <div className="mb-4 flex items-center justify-between gap-3 text-sm">
          <span className="text-muted-foreground" data-testid="text-result-count">
            {list.data ? t(`${total} منتج`, `${total} products`) : '...'}
          </span>
          <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="h-9 cursor-pointer rounded-full border border-input bg-card px-3 text-sm font-semibold" data-testid="select-sort">
            <option value="featured">{t('المميز', 'Featured')}</option>
            <option value="newest">{t('الأحدث', 'Newest')}</option>
            <option value="price-asc">{t('السعر: من الأقل إلى الأعلى', 'Price: low to high')}</option>
            <option value="price-desc">{t('السعر: من الأعلى إلى الأقل', 'Price: high to low')}</option>
          </select>
        </div>
        <ProductGrid
          items={items}
          isLoading={list.isLoading}
          isError={list.isError&&!items.length}
          refetch={list.refetch}
          onReset={() => {
            setFilters(emptyFilters);
            setQ('');
          }}
        />
        {list.isFetchNextPageError&&<p role="alert" className="mt-4 text-center text-sm text-destructive">{t('تعذر تحميل المزيد. حاول مرة أخرى.', 'Could not load more products. Please try again.')}</p>}
        {list.hasNextPage && (
          <div className="mt-8 flex justify-center">
            <button disabled={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()} className={btnDark} data-testid="button-load-more">
              {list.isFetchingNextPage?t('جارٍ التحميل...', 'Loading...'):t('عرض المزيد', 'Load more')}
            </button>
          </div>
        )}
      </div>
      <FilterDrawer
        open={open}
        onClose={() => setOpen(false)}
        applied={filters}
        q={dq}
        onApply={(f) => {
          setFilters(f);
        }}
      />
    </Shell>
  );
}
