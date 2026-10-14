import { OrderStatusBar } from '@/components/order-status-bar';
import { cityLabel } from '@/components/city-select';
import { useLang, money, STATUS, STATUS_HINT, PAYMENT } from '@/lib/i18n';

export interface CardOrder {
  orderNumber: string; status: string; paymentMethod: string; totalPrice: number; createdAt: string;
  city?: string; deliveryAddress?: string; items: { productName: string; quantity: number }[];
}

export function CustomerOrderCard({ o }: { o: CardOrder }) {
  const { t, lang } = useLang();
  const date = new Date(o.createdAt).toLocaleString(lang === 'ar' ? 'ar-LY-u-nu-latn' : 'en-GB');
  return (
    <article className="space-y-4 rounded-3xl border border-card-border bg-card p-5" data-testid={`card-order-${o.orderNumber}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="font-mono text-lg font-bold" dir="ltr">#{o.orderNumber}</div>
          <div className="text-xs text-muted-foreground">{date}</div>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${o.status === 'returned' ? 'bg-destructive text-white' : 'bg-primary text-primary-foreground'}`} data-testid={`status-${o.orderNumber}`}>{t(...STATUS[o.status]!)}</span>
      </div>
      <OrderStatusBar status={o.status} />
      <p className="text-sm">{t(...STATUS_HINT[o.status]!)}</p>
      {o.city && <p className="text-xs text-muted-foreground">{cityLabel(o.city, lang)}{o.deliveryAddress ? ` - ${o.deliveryAddress}` : ''}</p>}
      <ul className="space-y-1 border-t border-border pt-3 text-sm">
        {o.items.map((i, n) => <li key={n}>{i.quantity} × {i.productName}</li>)}
      </ul>
      <div className="flex items-center justify-between border-t border-border pt-3 text-sm">
        <span className="text-muted-foreground">{t(...PAYMENT[o.paymentMethod]!)}</span>
        <span className="font-display text-lg font-bold">{money(o.totalPrice, lang)}</span>
      </div>
    </article>
  );
}
