import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Loader2, PackageSearch, Radio, Search } from 'lucide-react';
import { Shell, PageTitle } from '@/components/shell';
import { CustomerOrderCard } from '@/components/customer-order-card';
import { useLang } from '@/lib/i18n';
import { trackOrders, orderErrorCode } from '@/lib/orders-api';
import { btnPrimary, inputCls, useSeo } from '@/lib/util';

function initialQuery() {
  try { return new URLSearchParams(window.location.search).get('q') ?? localStorage.getItem('voltura-last-order') ?? ''; } catch { return ''; }
}

export default function TrackPage() {
  const { t } = useLang();
  const [input, setInput] = useState(initialQuery);
  const [query, setQuery] = useState(() => initialQuery().trim());
  useSeo(t('تتبع الطلب', 'Track order'), t('تابع حالة طلبك برقم التتبع أو رقم الهاتف.', 'Follow your order status with your tracking ID or phone number.'));
  const result = useQuery({
    queryKey: ['track-order', query],
    queryFn: () => trackOrders(query),
    enabled: query.length > 0,
    refetchInterval: 15000,
    retry: false,
  });
  const submit = (event: FormEvent) => { event.preventDefault(); setQuery(input.trim()); };
  const code = result.isError ? orderErrorCode(result.error) : '';
  const errorText = code === 'invalid_query'
    ? t('أدخل رقم تتبع صحيحاً (مثل VC-1024) أو رقم هاتف ليبي صحيحاً.', 'Enter a valid tracking ID (like VC-1024) or a valid Libyan phone number.')
    : code === 'rate_limited'
      ? t('محاولات كثيرة. حاول مجدداً بعد قليل.', 'Too many attempts. Please try again shortly.')
      : t('تعذر جلب حالة الطلب. حاول مرة أخرى.', 'Could not load the order status. Please try again.');

  return (
    <Shell>
      <PageTitle eyebrow={t('الطلبات', 'ORDERS')} title={t('تتبع طلبك', 'Track your order')} />
      <div className="mx-auto max-w-2xl px-4">
        <form onSubmit={submit} className="flex gap-2" data-testid="form-track">
          <input className={inputCls} dir="ltr" value={input} onChange={(e) => setInput(e.target.value)} placeholder={t('رقم الطلب (VC-1024) أو رقم الهاتف', 'Order code (VC-1024) or phone number')} aria-label={t('رقم التتبع أو رقم الهاتف', 'Tracking ID or phone number')} data-testid="input-track" />
          <button className={`${btnPrimary} shrink-0`} disabled={!input.trim() || result.isFetching} data-testid="button-track">
            {result.isFetching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search size={16} />} {t('بحث', 'Track')}
          </button>
        </form>
        {query && (
          <div className="mt-6 space-y-4" aria-live="polite">
            {result.isLoading && <div className="skel h-40 rounded-3xl" />}
            {result.isError && <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive" role="alert">{errorText}</p>}
            {result.data?.length === 0 && (
              <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-border py-12 text-center" data-testid="state-no-order">
                <PackageSearch size={28} />
                <p className="font-bold">{t('لم نعثر على طلب بهذه البيانات', 'No order found for these details')}</p>
                <p className="text-sm text-muted-foreground">{t('تأكد من رقم التتبع أو الهاتف الذي أدخلته عند الطلب.', 'Check the tracking ID or the phone number you used when ordering.')}</p>
              </div>
            )}
            {result.data?.map((o) => <CustomerOrderCard key={o.orderNumber} o={o} />)}
            {result.data && result.data.length > 0 && (
              <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground"><Radio size={13} className={result.isFetching ? 'animate-pulse' : ''} />{t('تتحدث الحالة تلقائياً كل 15 ثانية.', 'Status refreshes automatically every 15 seconds.')}</p>
            )}
          </div>
        )}
      </div>
    </Shell>
  );
}
