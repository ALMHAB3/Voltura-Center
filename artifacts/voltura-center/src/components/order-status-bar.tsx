import { Check, Undo2 } from 'lucide-react';
import { useLang, STATUS, FLOW } from '@/lib/i18n';

/** Four stages: Pending approval -> Processing -> Out for delivery -> Delivered (or Returned). */
export function OrderStatusBar({ status }: { status: string }) {
  const { t } = useLang();
  const returned = status === 'returned';
  const idx = returned ? FLOW.length - 1 : FLOW.indexOf(status);
  const labels = FLOW.map((s, i) => (i === FLOW.length - 1 && returned ? STATUS.returned! : STATUS[s]!));
  return (
    <ol className="grid grid-cols-4 gap-1" dir="ltr" aria-label={t('مراحل الطلب', 'Order progress')} data-testid="order-status-bar">
      {labels.map((label, i) => {
        const last = i === FLOW.length - 1;
        const done = returned ? i < FLOW.length - 1 : i < idx || (last && status === 'delivered');
        const current = i === idx && !done;
        const bad = returned && last;
        return (
          <li key={i} className="relative flex flex-col items-center gap-1.5 text-center">
            {i > 0 && <span className={`absolute end-1/2 top-3 -z-0 h-0.5 w-full ${i <= idx && !(returned && last) ? 'bg-primary' : bad ? 'bg-destructive' : 'bg-muted'}`} />}
            <span className={`relative z-10 flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold transition ${bad ? 'bg-destructive text-white' : done ? 'bg-primary text-primary-foreground' : current ? 'bg-primary text-primary-foreground ring-4 ring-primary/25' : 'bg-muted text-muted-foreground'}`}>
              {bad ? <Undo2 size={13} /> : done ? <Check size={13} /> : i + 1}
            </span>
            <span dir="auto" className={`text-[10px] font-semibold leading-tight ${bad ? 'text-destructive' : i <= idx ? 'text-foreground' : 'text-muted-foreground'}`}>{t(label[0], label[1])}</span>
          </li>
        );
      })}
    </ol>
  );
}
