import { useEffect, useState, type FormEvent } from 'react';
import { Link, Redirect } from 'wouter';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Loader2, LogOut, PackageSearch, Radio } from 'lucide-react';
import { Shell, PageTitle } from '@/components/shell';
import { CitySelect } from '@/components/city-select';
import { CustomerOrderCard } from '@/components/customer-order-card';
import { useLang } from '@/lib/i18n';
import { fetchMyOrders, getProfile, saveProfile, orderErrorCode } from '@/lib/orders-api';
import { displayPhone, toLocalPhone } from '@/lib/phone';
import { useAuth } from '@/lib/supabase-auth';
import { btnGhost, btnPrimary, inputCls, useSeo } from '@/lib/util';

type Tab = 'orders' | 'profile';

function ProfileForm() {
  const { t } = useLang();
  const qc = useQueryClient();
  const profile = useQuery({ queryKey: ['account-profile'], queryFn: getProfile, retry: false });
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (profile.data) { setName(profile.data.fullName); setPhone(profile.data.phone ? displayPhone(profile.data.phone) : ''); setCity(profile.data.city); }
  }, [profile.data]);
  const save = useMutation({
    mutationFn: () => saveProfile({ fullName: name.trim(), phone: toLocalPhone(phone)!, city: city.trim() }),
    onSuccess: (data) => { qc.setQueryData(['account-profile'], data); setSaved(true); window.setTimeout(() => setSaved(false), 2500); },
    onError: (e) => setError(orderErrorCode(e) === 'invalid_phone' ? t('أدخل رقم هاتف ليبي صحيحاً.', 'Enter a valid Libyan mobile number.') : t('تعذر حفظ البيانات. حاول مجدداً.', 'Could not save your details. Please try again.')),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2) return setError(t('أدخل اسمك الكامل.', 'Enter your full name.'));
    if (!toLocalPhone(phone)) return setError(t('أدخل رقم هاتف ليبي صحيحاً مثل 0912345678.', 'Enter a valid Libyan mobile number, e.g. 0912345678.'));
    if (city.trim().length < 2) return setError(t('اختر مدينتك أو اكتبها.', 'Select or type your city.'));
    save.mutate();
  };
  if (profile.isLoading) return <div className="skel h-64 rounded-3xl" />;
  if (profile.isError) return <p className="text-destructive" role="alert">{t('تعذر تحميل بياناتك.', 'Could not load your details.')} <button className="underline" onClick={() => profile.refetch()}>{t('إعادة المحاولة', 'Retry')}</button></p>;
  return (
    <form onSubmit={submit} noValidate className="space-y-4 rounded-3xl border border-card-border bg-card p-5 md:p-7" data-testid="form-profile">
      <label className="block space-y-1.5"><span className="text-xs font-bold text-muted-foreground">{t('الاسم الكامل', 'Full name')}</span><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} data-testid="input-profile-name" /></label>
      <label className="block space-y-1.5"><span className="text-xs font-bold text-muted-foreground">{t('رقم الهاتف', 'Phone number')}</span><input className={inputCls} type="tel" inputMode="numeric" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^\d+٠-٩\s]/g, ''))} data-testid="input-profile-phone" /></label>
      <label className="block space-y-1.5"><span className="text-xs font-bold text-muted-foreground">{t('البريد الإلكتروني', 'Email')}</span><input className={`${inputCls} opacity-60`} dir="ltr" value={profile.data?.email ?? ''} readOnly data-testid="input-profile-email" /></label>
      <div className="space-y-1.5"><span className="text-xs font-bold text-muted-foreground">{t('المدينة', 'City')}</span><CitySelect value={city} onChange={setCity} testId="profile-city" /></div>
      {error && <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive" role="alert">{error}</p>}
      <button className={`${btnPrimary} flex w-full`} disabled={save.isPending} data-testid="button-save-profile">
        {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : saved ? <Check size={16} /> : null}
        {saved ? t('تم الحفظ', 'Saved') : t('حفظ التغييرات', 'Save changes')}
      </button>
    </form>
  );
}

function MyOrders() {
  const { t } = useLang();
  const q = useQuery({ queryKey: ['account-orders'], queryFn: fetchMyOrders, refetchInterval: 15000, retry: false });
  if (q.isLoading) return <div className="skel h-40 rounded-3xl" />;
  if (q.isError) return <p className="text-destructive" role="alert">{t('تعذر تحميل طلباتك.', 'Could not load your orders.')} <button className="underline" onClick={() => q.refetch()}>{t('إعادة المحاولة', 'Retry')}</button></p>;
  if (!q.data?.length)
    return (
      <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-border py-14 text-center" data-testid="state-no-my-orders">
        <PackageSearch size={28} />
        <p className="font-bold">{t('لا توجد طلبات بعد', 'No orders yet')}</p>
        <Link href="/store" className={btnPrimary}>{t('تصفح المتجر', 'Browse the store')}</Link>
      </div>
    );
  return (
    <div className="space-y-4" data-testid="list-my-orders">
      {q.data.map((o) => <CustomerOrderCard key={o.orderNumber} o={o} />)}
      <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground"><Radio size={13} className={q.isFetching ? 'animate-pulse' : ''} />{t('تتحدث الحالة تلقائياً كل 15 ثانية.', 'Status refreshes automatically every 15 seconds.')}</p>
    </div>
  );
}

export default function AccountPage() {
  const { t } = useLang();
  const { isLoaded, isSignedIn, signOut } = useAuth();
  const [tab, setTab] = useState<Tab>('orders');
  useSeo(t('حسابي', 'My account'), t('طلباتك وبياناتك الشخصية.', 'Your orders and personal details.'));
  if (isLoaded && !isSignedIn) return <Redirect to="/login" />;
  const tabs: [Tab, string][] = [['orders', t('طلباتي', 'My Orders')], ['profile', t('بياناتي', 'Profile')]];
  return (
    <Shell>
      <PageTitle eyebrow={t('حسابي', 'MY ACCOUNT')} title={tab === 'orders' ? t('طلباتي', 'My Orders') : t('بياناتي', 'My Profile')} />
      <div className="mx-auto max-w-2xl px-4">
        <div className="mb-5 flex items-center justify-between gap-2">
          <div className="flex gap-1.5" role="tablist">
            {tabs.map(([id, label]) => (
              <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} data-testid={`tab-${id}`}
                className={`cursor-pointer rounded-full border px-4 py-2 text-sm font-semibold ${tab === id ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card'}`}>{label}</button>
            ))}
          </div>
          <button onClick={() => void signOut({ redirectUrl: '/' })} className={btnGhost} data-testid="button-signout"><LogOut size={15} /> {t('خروج', 'Sign out')}</button>
        </div>
        {isLoaded && isSignedIn ? (tab === 'orders' ? <MyOrders /> : <ProfileForm />) : <div className="skel h-40 rounded-3xl" />}
      </div>
    </Shell>
  );
}
