import { RefreshCw, Gift } from 'lucide-react';
import { useGetRewards, getGetRewardsQueryKey } from '@workspace/api-client-react';
import { Shell, PageTitle } from '@/components/shell';
import { useLang } from '@/lib/i18n';
import { btnDark, useSavedPhone, useSeo } from '@/lib/util';

export function RewardsCard({ phone }: { phone: string }) {
  const { t } = useLang();
  const ok = phone.length >= 7;
  const q = useGetRewards({ phone }, { query: { enabled: ok, queryKey: getGetRewardsQueryKey({ phone }) } });
  if (!ok) return null;
  if (q.isLoading) return <div className="skel h-48" />;
  if (q.isError)
    return (
      <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-border py-10" data-testid="state-error">
        <p>{t('تعذر جلب النقاط', 'Could not load points')}</p>
        <button onClick={() => q.refetch()} className={btnDark} data-testid="button-retry"><RefreshCw size={16} /> {t('إعادة المحاولة', 'Retry')}</button>
      </div>
    );
  const r = q.data;
  return (
    <div className="relative overflow-hidden rounded-[2rem] bg-foreground p-7 text-background" data-testid="card-rewards">
      <Gift className="absolute -end-4 -top-4 text-primary/15" size={140} />
      <div className="font-mono text-xs tracking-[0.3em] text-background/50">{t('رصيد النقاط', 'POINTS BALANCE')}</div>
      <div className="mt-2 font-display text-7xl font-bold text-primary" data-testid="text-points">{(r?.points ?? 0).toLocaleString('en-US')}</div>
      <div className="mt-4 border-t border-background/15 pt-4 text-sm font-semibold text-primary" data-testid="text-points-discount">
        {t('نقطة واحدة عن كل طلب مكتمل', '1 point for every completed order')}
      </div>
      <div className="mt-3 text-sm text-background/70" data-testid="text-completed-orders">
        {t(`من ${r?.completedOrders ?? 0} طلب مكتمل`, `From ${r?.completedOrders ?? 0} completed orders`)}
      </div>
      {(r?.completedOrders ?? 0) === 0 && <p className="mt-3 text-xs text-background/50">{t('تُحتسب النقاط بعد اكتمال الطلب.', 'Points are counted once an order is completed.')}</p>}
    </div>
  );
}

export default function RewardsPage() {
  const { t } = useLang();
  const [phone] = useSavedPhone();
  useSeo(t('المكافآت', 'Rewards'), t('تابع نقاط الولاء والخصم من طلباتك المكتملة.', 'View loyalty points and discounts from completed orders.'));
  return (
    <Shell>
      <PageTitle eyebrow={t('الولاء', 'LOYALTY')} title={t('مكافآتك', 'Your rewards')} sub={t('كل طلب مكتمل يضيف نقاطاً إلى رصيدك.', 'Every completed order adds points to your balance.')} />
      <div className="mx-auto max-w-2xl space-y-5 px-4">
        {phone ? (
          <RewardsCard phone={phone} />
        ) : (
          <p className="rounded-xl border border-border px-4 py-5 text-center text-sm text-muted-foreground">
            {t('احفظ رقم هاتفك في حسابك لعرض نقاط الولاء.', 'Save your phone number in your account to view loyalty points.')}
          </p>
        )}
      </div>
    </Shell>
  );
}
