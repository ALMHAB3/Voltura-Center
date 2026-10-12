import { useState } from 'react';
import { Link } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import { Bell, X } from 'lucide-react';
import { useListReceiptNotifications, getListReceiptNotificationsQueryKey, useMarkReceiptNotificationRead } from '@workspace/api-client-react';
import { useLang } from '@/lib/i18n';

/** Mounted only after admin authorization, so polling never runs for unapproved users. */
export function ReceiptNotifications() {
  const { t, lang } = useLang();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const q = useListReceiptNotifications({ query: { queryKey: getListReceiptNotificationsQueryKey(), refetchInterval: 15000 } });
  const mark = useMarkReceiptNotificationRead();
  const count = q.data?.unreadCount ?? 0;
  const items = q.data?.items ?? [];
  const read = (id: string) => mark.mutate({ id }, { onSuccess: () => qc.invalidateQueries({ queryKey: getListReceiptNotificationsQueryKey() }) });
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} aria-expanded={open} aria-label={t('إشعارات الاستلام', 'Receipt notifications')} className="relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/10 text-background" data-testid="button-receipt-bell">
        <Bell size={18} />
        {count > 0 && <span className="absolute -end-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 font-mono text-[11px] font-bold text-primary-foreground" data-testid="badge-receipt-count">{count}</span>}
      </button>
      {open && (
        <div role="dialog" aria-label={t('إشعارات الاستلام', 'Receipt notifications')} className="fixed inset-x-3 top-16 z-[90] max-h-[70dvh] overflow-y-auto rounded-3xl border border-card-border bg-background p-4 text-foreground shadow-xl md:absolute md:inset-x-auto md:start-0 md:top-12 md:w-80" data-testid="panel-receipts">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-bold">{t('تأكيدات استلام العملاء', 'Customer receipts')}</h2>
            <button onClick={() => setOpen(false)} aria-label="close" className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-muted" data-testid="button-receipts-close"><X size={14} /></button>
          </div>
          {q.isError ? (
            <p className="text-sm text-destructive" role="alert">{t('تعذر تحميل الإشعارات', 'Could not load notifications')}</p>
          ) : items.length === 0 ? (
            <p className="text-sm text-muted-foreground" data-testid="state-no-receipts">{t('لا إشعارات غير مقروءة', 'No unread notifications')}</p>
          ) : (
            <ul className="space-y-2">
              {items.map((n) => (
                <li key={n.id} className="rounded-2xl border border-card-border bg-card p-3 text-sm" data-testid={`notification-${n.id}`}>
                  <p>{t(`أكّد ${n.customerName} استلام الطلب `, `${n.customerName} confirmed receiving order `)}<span className="font-mono font-bold">{n.orderNumber}</span></p>
                  <div className="mt-1 text-xs text-muted-foreground">{new Date(n.receivedAt).toLocaleString(lang === 'ar' ? 'ar-LY-u-nu-latn' : 'en-GB')}</div>
                  <button onClick={() => read(n.id)} disabled={mark.isPending} className="mt-2 cursor-pointer text-xs font-bold underline disabled:opacity-40" data-testid={`button-mark-read-${n.id}`}>{t('تحديد كمقروء', 'Mark as read')}</button>
                </li>
              ))}
            </ul>
          )}
          {mark.isError && <p className="mt-2 text-sm text-destructive" role="alert">{t('تعذر التحديث', 'Update failed')}</p>}
          <Link href="/admin/orders" onClick={() => setOpen(false)} className="mt-3 inline-block text-sm font-bold underline" data-testid="link-receipts-orders">{t('فتح الطلبات', 'Open orders')}</Link>
        </div>
      )}
    </div>
  );
}
