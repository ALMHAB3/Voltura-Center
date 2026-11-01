import { Check, Undo2 } from 'lucide-react';
import { useLang, STATUS, FLOW } from '@/lib/i18n';

export function OrderStatusBar({ status }: { status: string }) {
  const { t } = useLang();
  if (status === 'returned' || status === 'rejected')
    return (
      <div className="flex items-center gap-2 rounded-full bg-destructive/10 px-3 py-2 text-sm font-bold text-destructive"><Undo2 size={16} /> {t(...STATUS[status])}</div>
    );
  const idx = FLOW.indexOf(status);
  return (
    <div className="flex items-center" dir="ltr">
      {FLOW.map((s, i) => (
        <div key={s} className="flex flex-1 items-center last:flex-none">
          <div className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] transition ${i <= idx ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
            {i < idx || status === 'completed' ? <Check size={13} /> : i + 1}
          </div>
          {i < FLOW.length - 1 && <div className={`h-0.5 flex-1 ${i < idx ? 'bg-primary' : 'bg-muted'}`} />}
        </div>
      ))}
    </div>
  );
}
