import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, Loader2, Radio } from 'lucide-react';
import { useLang, money, STATUS, PAYMENT } from '@/lib/i18n';
import { fetchAdminOrders, updateOrderStatus, returnOrderFromCourier, updateOrderDeliveryOutcome, type AdminOrder, type OrderStatus, type DeliveryOutcome } from '@/lib/orders-api';
import { displayPhone } from '@/lib/phone';
import { invalidateAll, inputCls, useDebounced } from '@/lib/util';

type Next = Exclude<OrderStatus, 'pending'>;
const FILTERS: ('' | OrderStatus)[] = ['', 'pending', 'approved', 'shipped', 'completed', 'returned', 'rejected'];

function OrderCard({ o }: { o: AdminOrder }) {
  const { t, lang } = useLang();
  const qc = useQueryClient();
  const deliveryAttempts = o.deliveryAttempts ?? [];
  const [open, setOpen] = useState(o.status === 'pending');
  const m = useMutation({
    mutationFn: (status: Next) => updateOrderStatus(o.id, status),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['admin-orders'] }); invalidateAll(qc); },
  });
  const delivery = useMutation({
    mutationFn: (outcome: DeliveryOutcome) => updateOrderDeliveryOutcome(o.id, outcome),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['admin-orders'] }); invalidateAll(qc); },
  });
  const courierReturn = useMutation({
    mutationFn: () => returnOrderFromCourier(o.id),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['admin-orders'] }); invalidateAll(qc); },
  });
  // Rejections and returns use the database's one-time stock-restoration rules.
  const actions: { status: Next; label: string; tone: 'primary' | 'danger' }[] =
    o.status === 'pending' ? [
      { status: 'approved', label: t('قبول الطلب', 'Approve Order'), tone: 'primary' },
      { status: 'rejected', label: t('رفض الطلب', 'Reject Order'), tone: 'danger' },
    ]
    : o.status === 'approved' ? [{ status: 'shipped', label: t('تسليم لشركة التوصيل', 'Handed to Delivery Company'), tone: 'primary' }]
    : o.status === 'shipped' ? []
    : o.status === 'completed' ? [
      { status: 'returned', label: t('مرتجع', 'Returned'), tone: 'danger' },
    ] : [];
  const run = (a: { status: Next }) => {
    if (a.status === 'rejected' && !window.confirm(t('رفض هذا الطلب؟ ستُعاد الكميات إلى المخزون.', 'Reject this order? Its quantities will be restored to stock.'))) return;
    if (a.status === 'returned' && !window.confirm(t('تأكيد تحويل الطلب إلى مرتجع؟ ستُعاد الكميات إلى المخزون ولا يمكن التراجع.', 'Mark this order as returned? The items go back to stock and this cannot be undone.'))) return;
    m.mutate(a.status);
  };
  const markCourierReturn = () => {
    if (!window.confirm(t('هل عاد الطرد فعلياً إلى المتجر؟ ستُعاد الكميات إلى المخزون.', 'Has the parcel physically returned to the store? Its quantities will be restored to stock.'))) return;
    courierReturn.mutate();
  };
  const phone = displayPhone(o.phone);
  const row = (label: string, value: string, mono?: boolean) => (
    <div><div className="text-xs font-bold text-muted-foreground">{label}</div><div className={mono ? 'font-mono' : ''}>{value}</div></div>
  );
  return (
    <li className="rounded-2xl border border-card-border bg-card" data-testid={`row-order-${o.id}`}>
      <button onClick={() => setOpen(!open)} className="flex w-full cursor-pointer items-center justify-between gap-3 p-4 text-start" data-testid={`button-toggle-order-${o.id}`}>
        <div className="min-w-0">
          <div className="font-mono font-bold" dir="ltr">{o.orderNumber}</div>
          <div className="truncate text-sm text-muted-foreground">{o.customerName} - {o.region}</div>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-end">
            <div className="font-bold">{money(o.totalPrice, lang)}</div>
            <div className="text-xs font-bold text-accent" data-testid={`status-admin-order-${o.id}`}>{t(...STATUS[o.status]!)}</div>
          </div>
          <ChevronDown size={18} className={`transition ${open ? 'rotate-180' : ''}`} />
        </div>
      </button>
      {open && (
        <div className="space-y-4 border-t border-border p-4 text-sm">
          <div className="grid gap-3 sm:grid-cols-2">
            {row(t('اسم العميل', 'Customer name'), o.customerName)}
            <div><div className="text-xs font-bold text-muted-foreground">{t('رقم الهاتف', 'Phone')}</div><a href={`tel:${phone}`} className="font-mono underline" dir="ltr">{phone}</a>{o.paymentMethod === 'bank_transfer' && <a href={`https://wa.me/${o.phone}`} target="_blank" rel="noopener noreferrer" className="ms-3 text-xs font-bold underline" data-testid={`link-whatsapp-${o.id}`}>{t('واتساب', 'WhatsApp')}</a>}</div>
            {row(t('المنطقة / المدينة', 'Region / City'), o.region)}
            {row(t('طريقة الدفع', 'Payment method'), t(...PAYMENT[o.paymentMethod]!))}
            {row(t('تاريخ الطلب', 'Order date'), new Date(o.createdAt).toLocaleString(lang === 'ar' ? 'ar-LY-u-nu-latn' : 'en-GB'))}
            {row(t('ملاحظات العميل', 'Customer notes'), o.note || t('لا توجد', 'None'))}
          </div>
          <ul className="space-y-1 border-t border-border pt-3">
            {o.items.map((i) => <li key={i.id} className="flex justify-between gap-3"><span>{i.quantity} × {i.productName}</span><span className="font-mono">{(i.quantity * i.unitPrice).toLocaleString('en-US')}</span></li>)}
            <li className="flex justify-between border-t border-border pt-2 font-bold"><span>{t('الإجمالي', 'Total')}</span><span>{money(o.totalPrice, lang)}</span></li>
          </ul>
          {deliveryAttempts.length > 0 && (
            <section className="space-y-2 border-t border-border pt-3" data-testid={`delivery-attempts-${o.id}`}>
              <h3 className="text-xs font-bold text-muted-foreground">{t('سجل محاولات التوصيل', 'Delivery attempt history')}</h3>
              <ol className="space-y-2">
                {deliveryAttempts.map((attempt, index) => (
                  <li key={`${attempt.recordedAt}-${index}`} className="flex flex-wrap justify-between gap-x-3 gap-y-1">
                    <span className={attempt.outcome === 'received' ? 'font-semibold' : 'font-semibold text-destructive'} data-testid={`delivery-attempt-${o.id}-${index}`}>
                      {attempt.outcome === 'received'
                        ? t('استلم العميل الطلب', 'Customer received the order')
                        : t('لم يستلم العميل الطلب', 'Customer did not receive the order')}
                    </span>
                    <time className="text-xs text-muted-foreground" dateTime={attempt.recordedAt}>
                      {new Date(attempt.recordedAt).toLocaleString(lang === 'ar' ? 'ar-LY-u-nu-latn' : 'en-GB')}
                    </time>
                  </li>
                ))}
              </ol>
            </section>
          )}
          {actions.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {actions.map((a) => (
                <button key={a.status} disabled={m.isPending} onClick={() => run(a)} data-testid={`button-status-${o.id}-${a.status}`}
                  className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-5 text-sm font-bold transition active:scale-95 disabled:opacity-50 ${a.tone === 'danger' ? 'border border-destructive/40 text-destructive' : 'bg-primary text-primary-foreground'}`}>
                  {m.isPending && m.variables === a.status && <Loader2 className="h-4 w-4 animate-spin" />}{a.label}
                </button>
              ))}
            </div>
          ) : o.status === 'shipped' ? (
            <div className="space-y-2" data-testid={`delivery-confirmation-${o.id}`}>
              <p className="text-xs font-bold text-muted-foreground">{t('سجّل نتيجة التوصيل مع العميل.', 'Record whether the customer received the order.')}</p>
              {o.deliveryOutcome && <p className="text-sm font-semibold" data-testid={`delivery-outcome-${o.id}`}>
                {o.deliveryOutcome === 'received'
                  ? t('أكد العميل استلام الطلب.', 'Customer confirmed receiving the order.')
                  : t('لم يستلم العميل الطلب. بقي لدى شركة التوصيل؛ عند رجوعه للمتجر اضغط «رجع إلى المتجر».', 'Customer did not receive it. It remains with the delivery company; when it returns to the store, mark it returned.')}
              </p>}
              <div className="flex flex-wrap gap-2">
                <button disabled={delivery.isPending || m.isPending} onClick={() => delivery.mutate('received')}
                  data-testid={`button-delivery-received-${o.id}`}
                  className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground disabled:opacity-50">
                  {delivery.isPending && delivery.variables === 'received' && <Loader2 className="h-4 w-4 animate-spin" />}
                  {t('استلم العميل الطلب', 'Customer received it')}
                </button>
                <button disabled={delivery.isPending || m.isPending} onClick={() => delivery.mutate('not_received')}
                  data-testid={`button-delivery-not-received-${o.id}`}
                  className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-destructive/40 px-5 text-sm font-bold text-destructive disabled:opacity-50">
                  {delivery.isPending && delivery.variables === 'not_received' && <Loader2 className="h-4 w-4 animate-spin" />}
                  {t('لم يستلم العميل الطلب', 'Customer did not receive it')}
                </button>
                {o.deliveryOutcome === 'not_received' && (
                  <button disabled={m.isPending || courierReturn.isPending} onClick={markCourierReturn}
                    data-testid={`button-courier-returned-${o.id}`}
                    className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-destructive/40 px-5 text-sm font-bold text-destructive disabled:opacity-50">
                    {courierReturn.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                    {t('رجع إلى المتجر', 'Returned to Store')}
                  </button>
                )}
              </div>
              {delivery.isError && <p className="text-destructive" role="alert">{t('تعذر حفظ نتيجة التوصيل. حدّث الصفحة وحاول مجدداً.', 'Could not save the delivery result. Reload and try again.')}</p>}
            </div>
          ) : <p className="text-xs font-bold text-muted-foreground">{t('الحالة نهائية ولا يمكن تغييرها.', 'This is a final status and cannot be changed.')}</p>}
          {m.isError && <p className="text-destructive" role="alert">{t('تعذر تحديث الحالة. حدّث الصفحة وحاول مجدداً.', 'Could not update the status. Reload and try again.')}</p>}
          {courierReturn.isError && <p className="text-destructive" role="alert">{t('تعذر تأكيد رجوع الطرد إلى المتجر.', 'Could not confirm the parcel returned to the store.')}</p>}
        </div>
      )}
    </li>
  );
}

export function OrdersPanel() {
  const { t } = useLang();
  const [status, setStatus] = useState<'' | OrderStatus>('');
  const [search, setSearch] = useState('');
  const dq = useDebounced(search.trim());
  const q = useQuery({ queryKey: ['admin-orders', status, dq], queryFn: () => fetchAdminOrders(status, dq), refetchInterval: 15000 });
  const items = q.data?.items ?? [];
  return (
    <>
      <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('بحث برقم التتبع أو الهاتف أو الاسم', 'Search tracking ID, phone or name')} className={`${inputCls} mb-3`} data-testid="input-order-search" />
      <div className="no-scrollbar mb-5 flex gap-1.5 overflow-x-auto">
        {FILTERS.map((s) => (
          <button key={s || 'all'} onClick={() => setStatus(s)} data-testid={`filter-status-${s || 'all'}`} className={`shrink-0 cursor-pointer rounded-full border px-4 py-2 text-sm font-semibold ${status === s ? 'border-foreground bg-foreground text-background' : 'border-border bg-card'}`}>
            {s ? t(...STATUS[s]!) : t('الكل', 'All')}
          </button>
        ))}
      </div>
      <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-muted-foreground" data-testid="status-orders-live">
        <Radio size={14} className={q.isFetching ? 'animate-pulse text-primary-foreground' : ''} />
        {t('تتحدث الطلبات تلقائياً كل 15 ثانية. الطلبات الجديدة من العملاء تظهر هنا.', 'Orders refresh every 15 seconds. New customer orders appear here.')}
        {q.dataUpdatedAt > 0 && <span className="font-mono">{new Date(q.dataUpdatedAt).toLocaleTimeString('en-GB')}</span>}
      </div>
      {q.isLoading && <div className="skel h-24 rounded-2xl" />}
      {q.isError && <p className="text-destructive" role="alert">{t('تعذر تحميل الطلبات.', 'Could not load orders.')} <button className="underline" onClick={() => q.refetch()}>{t('إعادة المحاولة', 'Retry')}</button></p>}
      {q.isSuccess && items.length === 0 && <p className="py-10 text-center text-muted-foreground" data-testid="state-no-orders">{t('لا توجد طلبات بعد.', 'No orders yet.')}</p>}
      <ul className="space-y-2">{items.map((o) => <OrderCard key={o.id} o={o} />)}</ul>
    </>
  );
}
