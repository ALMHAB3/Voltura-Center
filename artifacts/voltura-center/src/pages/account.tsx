import { Link, Redirect } from 'wouter';
import { useAuth } from '@/lib/supabase-auth';
import { LogOut, ShieldCheck, RefreshCw } from 'lucide-react';
import { useGetCustomerProfile, getGetCustomerProfileQueryKey } from '@workspace/api-client-react';
import { Shell, PageTitle } from '@/components/shell';
import { ProfileForm } from '@/components/profile-form';
import { CustomerOrders } from '@/components/customer-orders';
import { RewardsCard } from '@/pages/rewards';
import { useLang, PHONE } from '@/lib/i18n';
import { useIsAdmin } from '@/lib/admin-access';
import { readNext, nextPath } from '@/lib/auth-next';
import { btnDark, btnGhost, btnPrimary, useSeo } from '@/lib/util';

const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');

export default function AccountPage() {
  const { t } = useLang();
  const { isLoaded, isSignedIn, signOut } = useAuth();
  const isAdmin = useIsAdmin();
  const next = readNext();
  const target = nextPath(next);
  const q = useGetCustomerProfile({ query: { queryKey: getGetCustomerProfileQueryKey(), enabled: !!isSignedIn, retry: false } });
  useSeo(t('حسابي', 'Account'), t('بياناتك وطلباتك ونقاطك في مكان واحد.', 'Your details, orders and points in one place.'));
  const profile = q.data;

  if (!isLoaded || (isSignedIn && q.isLoading))
    return <Shell><div className="mx-auto max-w-2xl space-y-3 px-4 py-10"><div className="skel h-24" /><div className="skel h-64" /></div></Shell>;

  if (!isSignedIn)
    return (
      <Shell>
        <PageTitle eyebrow={t('حسابي', 'ACCOUNT')} title={t('سجّل الدخول', 'Sign in')} />
        <div className="mx-auto max-w-md space-y-4 px-4 text-center" data-testid="state-signed-out">
          <p className="text-sm text-muted-foreground">{t('الحساب مطلوب لإتمام الطلب ومتابعة طلباتك ونقاطك.', 'An account is needed to place orders and follow your orders and points.')}</p>
          <div className="flex justify-center gap-2">
            <Link href="/sign-in" className={btnPrimary} data-testid="link-sign-in">{t('دخول', 'Sign in')}</Link>
            <Link href="/sign-up" className={btnGhost} data-testid="link-sign-up">{t('إنشاء حساب', 'Sign up')}</Link>
          </div>
        </div>
      </Shell>
    );

  if (q.isError || !profile)
    return (
      <Shell>
        <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-24 text-center" data-testid="state-error">
          <p>{t('تعذر تحميل حسابك', 'Could not load your account')}</p>
          <button onClick={() => q.refetch()} className={btnDark} data-testid="button-retry"><RefreshCw size={16} /> {t('إعادة المحاولة', 'Retry')}</button>
        </div>
      </Shell>
    );

  // Complete profile + an intention to continue elsewhere: go there.
  if (profile.complete && target) return <Redirect to={target} />;

  if (!profile.complete)
    return (
      <Shell>
        <PageTitle eyebrow={t('خطوة أخيرة', 'ONE LAST STEP')} title={t('أكمل ملفك الشخصي', 'Complete your profile')} />
        <div className="mx-auto max-w-md space-y-4 px-4" data-testid="state-onboarding">
          <p className="text-sm text-muted-foreground">
            {next === 'checkout'
              ? t('نحتاج بياناتك مرة واحدة قبل إتمام الطلب.', 'We need your details once before you can check out.')
              : t('نحتاج بياناتك مرة واحدة لتجهيز طلباتك.', 'We need your details once to prepare your orders.')}
          </p>
          <ProfileForm profile={profile} submitLabel={t('حفظ ومتابعة', 'Save and continue')} />
        </div>
      </Shell>
    );

  return (
    <Shell>
      <PageTitle eyebrow={t('حسابي', 'ACCOUNT')} title={profile.name ?? t('معلوماتك', 'Your details')} />
      <div className="mx-auto max-w-2xl space-y-8 px-4">
        <section className="rounded-3xl border border-card-border bg-card p-5">
          <h2 className="mb-3 font-display text-lg font-bold">{t('بياناتي', 'My details')}</h2>
          <ProfileForm profile={profile} />
        </section>
        {profile.phone && <RewardsCard phone={profile.phone} />}
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold">{t('طلباتي', 'My orders')}</h2>
          <CustomerOrders />
        </section>
        <section className="flex flex-wrap gap-2">
          {isAdmin && <Link href="/admin" className={btnGhost} data-testid="link-account-admin"><ShieldCheck size={16} /> {t('مساحة المدير', 'Manager workspace')}</Link>}
          <button onClick={() => signOut({ redirectUrl: basePath || '/' })} className={btnDark} data-testid="button-sign-out"><LogOut size={16} /> {t('تسجيل الخروج', 'Sign out')}</button>
        </section>
        <p className="text-center text-sm text-muted-foreground" dir="ltr">{t('للمساعدة', 'Need help')}: {PHONE}</p>
      </div>
    </Shell>
  );
}
