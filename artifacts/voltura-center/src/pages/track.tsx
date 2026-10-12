import { Link } from 'wouter';
import { useAuth } from '@/lib/supabase-auth';
import { Shell, PageTitle } from '@/components/shell';
import { CustomerOrders } from '@/components/customer-orders';
import { useLang } from '@/lib/i18n';
import { btnPrimary, btnGhost, useSeo } from '@/lib/util';

export default function TrackPage() {
  const { t } = useLang();
  const { isLoaded, isSignedIn } = useAuth();
  useSeo(t('تتبع الطلب', 'Track orders'), t('تابع طلباتك القادمة وطلباتك المستلمة.', 'Follow your upcoming and received orders.'));
  return (
    <Shell>
      <PageTitle eyebrow={t('الطلبات', 'ORDERS')} title={t('تتبع طلباتك', 'Track your orders')} sub={t('طلبات حسابك فقط.', 'Orders from your account only.')} />
      <div className="mx-auto max-w-2xl space-y-5 px-4">
        {!isLoaded ? (
          <div className="skel h-32" />
        ) : !isSignedIn ? (
          <div className="space-y-4 rounded-3xl border border-dashed border-border p-8 text-center" data-testid="state-signed-out">
            <p className="text-sm text-muted-foreground">{t('سجّل الدخول لمتابعة طلباتك.', 'Sign in to follow your orders.')}</p>
            <div className="flex justify-center gap-2">
              <Link href="/sign-in?next=track" className={btnPrimary} data-testid="link-sign-in">{t('دخول', 'Sign in')}</Link>
              <Link href="/sign-up?next=track" className={btnGhost} data-testid="link-sign-up">{t('إنشاء حساب', 'Sign up')}</Link>
            </div>
          </div>
        ) : (
          <>
            <CustomerOrders />
            <p className="text-center text-xs text-muted-foreground">{t('تتحدث الحالة تلقائياً كل 15 ثانية', 'Status refreshes automatically every 15 seconds')}</p>
          </>
        )}
      </div>
    </Shell>
  );
}
