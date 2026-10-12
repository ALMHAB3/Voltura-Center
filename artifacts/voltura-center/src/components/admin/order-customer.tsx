import type { AdminOrder } from '@workspace/api-client-react';
import { useLang } from '@/lib/i18n';

export function OrderCustomer({ o }: { o: AdminOrder }) {
  const { t, lang } = useLang();
  const row = (k: string, v: string | null | undefined, ltr?: boolean, id?: string) => (
    <div className="flex justify-between gap-3 border-b border-border/60 py-1.5 last:border-0">
      <dt className="text-xs font-bold text-muted-foreground">{k}</dt>
      <dd dir={ltr ? 'ltr' : undefined} className="min-w-0 truncate text-end" data-testid={id}>{v || '-'}</dd>
    </div>
  );
  return (
    <dl className="rounded-2xl bg-muted/50 px-3" data-testid={`customer-${o.id}`}>
      {row(t('الاسم', 'Name'), o.customerName, false, `text-order-name-${o.id}`)}
      {row(t('البريد', 'Email'), o.customerEmail, true, `text-order-email-${o.id}`)}
      {row(t('المدينة', 'City'), o.city, false, `text-order-city-${o.id}`)}
      {row(t('الهاتف', 'Phone'), o.phone, true, `text-order-phone-${o.id}`)}
      {row(t('ملاحظة', 'Note'), o.note, false, `text-order-note-${o.id}`)}
      {row(t('التاريخ', 'Placed'), new Date(o.createdAt).toLocaleString(lang === 'ar' ? 'ar-LY-u-nu-latn' : 'en-GB'))}
    </dl>
  );
}
