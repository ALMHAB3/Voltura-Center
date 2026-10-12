import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { RefreshCw, PackageOpen, PackageCheck } from 'lucide-react';
import { useListCustomerOrders, getListCustomerOrdersQueryKey, useConfirmOrderReceipt, type AdminOrder } from '@workspace/api-client-react';
import { OrderStatusBar } from '@/components/order-status-bar';
import { useLang, money, STATUS } from '@/lib/i18n';
import { btnDark, btnGhost, btnPrimary } from '@/lib/util';

const UPCOMING = ['pending', 'confirmed', 'processing', 'shipped'];

function OrderCard({ o }: { o: AdminOrder }) {
  const { t, lang } = useLang();
  const qc = useQueryClient();
  const confirm = useConfirmOrderReceipt();
  const [asking, setAsking] = useState(false);
  const [err, setErr] = useState('');
  const receive = () => {
    setErr('');
    confirm.mutate({ id: o.id }, {
      onSuccess: () => {
        setAsking(false);
        qc.invalidateQueries({ queryKey: getListCustomerOrdersQueryKey() });
        qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('/api/rewards') });
      },
      onError: (e) => setErr((e as { data?: { error?: string } })?.data?.error ?? t('تعذر تأكيد الاستلام، حاول مرة أخرى', 'Could not confirm receipt, please retry')),
    });
  };
  return (
    <li className="space-y-4 rounded-3xl border border-card-border bg-card p-4" data-testid={`card-order-${o.orderNumber}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="font-mono text-lg font-bold">{o.orderNumber}</div>
          <div className="text-xs text-muted-foreground">{new Date(o.createdAt).toLocaleDateString(lang === 'ar' ? 'ar-LY-u-nu-latn' : 'en-GB')}</div>
        </div>
        <div className="text-end">
          <div className="font-display font-bold">{money(o.totalPrice, lang)}</div>
          <div className="text-xs font-bold text-accent" data-testid={`status-order-${o.orderNumber}`}>{t(...STATUS[o.status])}</div>
        </div>
      </div>
      <ul className="space-y-0.5 text-sm text-muted-foreground">
        {o.items.map((i) => <li key={i.id}>{i.quantity} x {i.productName}</li>)}
      </ul>
      <OrderStatusBar status={o.status} />
      {o.status === 'completed' && o.receivedAt && (
        <div className="text-xs text-muted-foreground" data-testid={`text-received-${o.orderNumber}`}>{t('تم الاستلام', 'Received')}: {new Date(o.receivedAt).toLocaleString(lang === 'ar' ? 'ar-LY-u-nu-latn' : 'en-GB')}</div>
      )}
      {o.status === 'shipped' && !asking && (
        <button onClick={() => setAsking(true)} disabled={confirm.isPending} className={`${btnPrimary} w-full`} data-testid={`button-receive-${o.orderNumber}`}>
          <PackageCheck size={16} /> {t('استلمت الطلب', 'I received the order')}
        </button>
      )}
      {o.status === 'shipped' && asking && (
        <div className="space-y-3 rounded-2xl border border-foreground/20 bg-muted/50 p-4" role="alertdialog" data-testid={`confirm-receive-${o.orderNumber}`}>
          <p className="text-sm font-semibold">{t('هل استلمت الطلب فعلاً؟ لا يمكن التراجع، وسيصل التأكيد إلى المتجر.', 'Did you really receive this order? This cannot be undone and the store will be notified.')}</p>
          <div className="flex gap-2">
            <button onClick={receive} disabled={confirm.isPending} className={btnDark} data-testid={`button-receive-yes-${o.orderNumber}`}>{confirm.isPending ? t('جارٍ التأكيد...', 'Confirming...') : t('نعم، استلمته', 'Yes, I received it')}</button>
            <button onClick={() => { setAsking(false); setErr(''); }} disabled={confirm.isPending} className={btnGhost} data-testid={`button-receive-no-${o.orderNumber}`}>{t('رجوع', 'Back')}</button>
          </div>
        </div>
      )}
      {err && <p className="text-sm text-destructive" role="alert" data-testid={`text-receive-error-${o.orderNumber}`}>{err}</p>}
    </li>
  );
}

function Group({ title, id, orders }: { title: string; id: string; orders: AdminOrder[] }) {
  const { t } = useLang();
  return (
    <section className="space-y-3" data-testid={`group-${id}`}>
      <h3 className="font-display text-base font-bold">{title} <span className="font-mono text-xs text-muted-foreground">({orders.length})</span></h3>
      {orders.length === 0 ? <p className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted-foreground">{t('لا توجد طلبات هنا', 'Nothing here')}</p> : <ul className="space-y-3">{orders.map((o) => <OrderCard key={o.id} o={o} />)}</ul>}
    </section>
  );
}

export function CustomerOrders() {
  const { t } = useLang();
  const q = useListCustomerOrders({ query: { queryKey: getListCustomerOrdersQueryKey(), refetchInterval: 15000 } });
  if (q.isLoading) return <div className="space-y-3">{[0, 1].map((i) => <div key={i} className="skel h-32" />)}</div>;
  if (q.isError)
    return (
      <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-border py-10 text-center" data-testid="state-error">
        <p>{t('تعذر جلب الطلبات', 'Could not load orders')}</p>
        <button onClick={() => q.refetch()} className={btnDark} data-testid="button-retry"><RefreshCw size={16} /> {t('إعادة المحاولة', 'Retry')}</button>
      </div>
    );
  const all = q.data ?? [];
  const upcoming = all.filter((o) => UPCOMING.includes(o.status));
  const received = all.filter((o) => o.status === 'completed');
  if (upcoming.length + received.length === 0)
    return (
      <div className="flex flex-col items-center gap-2 rounded-3xl border border-dashed border-border py-12 text-center" data-testid="state-empty-orders">
        <PackageOpen size={36} className="text-muted-foreground" />
        <p className="font-semibold">{t('لا توجد طلبات بعد', 'No orders yet')}</p>
      </div>
    );
  return (
    <div className="space-y-6">
      <Group id="upcoming" title={t('الطلبات القادمة', 'Upcoming orders')} orders={upcoming} />
      <Group id="received" title={t('الطلبات المستلمة', 'Received orders')} orders={received} />
    </div>
  );
}
