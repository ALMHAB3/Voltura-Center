import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Loader2, PackageSearch, Radio, Search } from 'lucide-react';
import { Shell, PageTitle } from '@/components/shell';
import { OrderStatusBar } from '@/components/order-status-bar';
import { useLang, money, STATUS, STATUS_HINT, PAYMENT } from '@/lib/i18n';
import { trackOrders, orderErrorCode } from '@/lib/orders-api';
import { btnPrimary, inputCls, useSeo } from '@/lib/util';

function initialQuery() {
  try { return new URLSearchParams(window.location.search).get('q') ?? localStorage.getItem('voltura-last-order') ?? ''; } catch { return ''; }
}

export default function TrackPage() {
  const { t, lang } = useLang();
  const [input, setInput] = useState(initialQuery);
  const [query, setQuery] = useState(() => initialQuery().trim());
  useSeo(t('تتبع الطلب', 'Track order'), t('تابع حالة طلبك برمز التتبع من تأكيد الطلب.', 'Follow your order status with the tracking code from your confirmation.'));
  const result = useQuery({
    queryKey: ['track-order', query],
    queryFn: () => trackOrders(query),
    enabled: query.length > 0,
    refetchInterval: 15000,
    retry: false,
  });
  const submit = (event: FormEvent) => { event.preventDefault(); setQuery(input.trim()); };
  const code = result.isError ? orderErrorCode(result.error) : '';
  const errorText = code === 'invalid_query' || code === 'tracking_id_required'
    ? t('لحماية خصوصيتك، أدخل رمز التتبع من تأكيد الطلب (مثل VC-XXXXXXXX). لا يمكن البحث برقم الهاتف فقط.', 'For your privacy, enter the tracking code from your order confirmation (like VC-XXXXXXXX). Phone-only lookup is not available.')
    : code === 'rate_limited'
      ? t('محاولات كثيرة. حاول مجدداً بعد قليل.', 'Too many attempts. Please try again shortly.')
      : t('تعذر جلب حالة الطلب. حاول مرة أخرى.', 'Could not load the order status. Please try again.');
  const date = (iso: string) => {
    const parsed=new Date(iso);
    return Number.isNaN(parsed.getTime())?'—':parsed.toLocaleString(lang === 'ar' ? 'ar-LY-u-nu-latn' : 'en-GB');
  };
  const statusLabel=(status:string)=>t(...(STATUS[status]??['حالة غير معروفة','Status unavailable']));
  const statusHint=(status:string)=>t(...(STATUS_HINT[status]??['يرجى التواصل مع المتجر لمزيد من المعلومات.','Please contact the store for more information.']));

  return (
    <Shell>
      <PageTitle eyebrow={t('الطلبات', 'ORDERS')} title={t('تتبع طلبك', 'Track your order')} />
      <div className="mx-auto max-w-2xl px-4">
        <form onSubmit={submit} className="flex gap-2" data-testid="form-track">
          <input className={inputCls} dir="ltr" value={input} onChange={(e) => setInput(e.target.value)} placeholder={t('رمز التتبع', 'Tracking code')} aria-label={t('رمز التتبع', 'Tracking code')} data-testid="input-track" />
          <button className={`${btnPrimary} shrink-0`} disabled={!input.trim() || result.isFetching} data-testid="button-track">
            {result.isFetching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search size={16} />} {t('بحث', 'Track')}
          </button>
        </form>
        <p className="mt-3 text-xs text-muted-foreground">{t('استخدم الرمز الموجود في تأكيد طلبك. تواصل مع المتجر إذا فقدت الرمز.', 'Use the code from your order confirmation. Contact the store if you have lost it.')}</p>
        {query && (
          <div className="mt-6 space-y-4" aria-live="polite">
            {result.isLoading && <div className="skel h-40 rounded-3xl" />}
            {result.isError && <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive" role="alert">{errorText}</p>}
            {result.data?.length === 0 && (
              <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-border py-12 text-center" data-testid="state-no-order">
                <PackageSearch size={28} />
                <p className="font-bold">{t('لم نعثر على طلب بهذه البيانات', 'No order found for these details')}</p>
                <p className="text-sm text-muted-foreground">{t('تأكد من رمز التتبع الموجود في تأكيد الطلب.', 'Check the tracking code from your order confirmation.')}</p>
              </div>
            )}
            {result.data?.map((o) => (
              <article key={o.orderNumber} className="space-y-4 rounded-3xl border border-card-border bg-card p-5" data-testid={`card-order-${o.orderNumber}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-mono text-lg font-bold" dir="ltr">{o.orderNumber}</div>
                    <div className="text-xs text-muted-foreground">{date(o.createdAt)}</div>
                  </div>
                   <span className="rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground" data-testid={`status-${o.orderNumber}`}>{statusLabel(o.status)}</span>
                </div>
                <OrderStatusBar status={o.status} />
                <p className="text-sm">{statusHint(o.status)}</p>
                <ul className="space-y-1 border-t border-border pt-3 text-sm">
                  {(Array.isArray(o.items)?o.items:[]).map((i, n) => <li key={n} className="flex justify-between gap-3"><span>{i.quantity} × {i.productName||t('منتج','Product')}</span></li>)}
                </ul>
                <div className="flex items-center justify-between border-t border-border pt-3 text-sm">
                  <span className="text-muted-foreground">{t(...PAYMENT[o.paymentMethod]!)}</span>
                  <span className="font-display text-lg font-bold">{money(o.totalPrice, lang)}</span>
                </div>
              </article>
            ))}
            {result.data && result.data.length > 0 && (
              <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground"><Radio size={13} className={result.isFetching ? 'animate-pulse' : ''} />{t('تتحدث الحالة تلقائياً كل 15 ثانية.', 'Status refreshes automatically every 15 seconds.')}</p>
            )}
          </div>
        )}
      </div>
    </Shell>
  );
}
