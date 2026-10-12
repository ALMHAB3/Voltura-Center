import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Mail, Lock } from 'lucide-react';
import { useSaveCustomerProfile, getGetCustomerProfileQueryKey, type CustomerProfile } from '@workspace/api-client-react';
import { useLang } from '@/lib/i18n';
import { btnPrimary, inputCls, useSavedPhone } from '@/lib/util';
import { trackEvent } from '@/lib/analytics';

export function ProfileForm({ profile, onSaved, submitLabel }: { profile: CustomerProfile; onSaved?: (p: CustomerProfile) => void; submitLabel?: string }) {
  const { t } = useLang();
  const qc = useQueryClient();
  const [, setSavedPhone] = useSavedPhone();
  const save = useSaveCustomerProfile();
  const [f, setF] = useState({ name: profile.name ?? '', phone: profile.phone ?? '', city: profile.city ?? '' });
  const [err, setErr] = useState('');
  const [ok, setOk] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => { setOk(false); setF((s) => ({ ...s, [k]: e.target.value })); };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    const data = { name: f.name.trim(), phone: f.phone.trim(), city: f.city.trim() };
    if (data.name.length < 2 || data.city.length < 2 || data.phone.length < 7)
      return setErr(t('أدخل الاسم والمدينة ورقم هاتف صحيح', 'Enter your name, city and a valid phone number'));
    save.mutate({ data }, {
      onSuccess: (p) => {
        if (!profile.complete && p.complete) trackEvent('customer_profile_completed');
        qc.setQueryData(getGetCustomerProfileQueryKey(), p);
        if (p.phone) setSavedPhone(p.phone);
        setOk(true);
        onSaved?.(p);
      },
      onError: (e2) => setErr((e2 as { data?: { error?: string } })?.data?.error ?? t('تعذر حفظ البيانات، حاول مرة أخرى', 'Could not save, please retry')),
    });
  };

  return (
    <form onSubmit={submit} className="space-y-3" data-testid="form-profile">
      <label className="block space-y-1.5">
        <span className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground"><Mail size={13} /> {t('البريد الإلكتروني (موثّق)', 'Email (verified)')}</span>
        <div className="flex h-11 items-center justify-between gap-2 rounded-xl border border-border bg-muted px-3.5 text-sm" data-testid="text-profile-email">
          <span dir="ltr" className="truncate">{profile.email}</span>
          <Lock size={14} className="shrink-0 text-muted-foreground" />
        </div>
        <span className="text-[11px] text-muted-foreground">{t('هويتك في الحساب. لا يمكن تعديله هنا.', 'Your sign-in identity. It cannot be edited here.')}</span>
      </label>
      <label className="block space-y-1.5"><span className="text-xs font-bold text-muted-foreground">{t('الاسم الكامل', 'Full name')}</span>
        <input className={inputCls} value={f.name} onChange={set('name')} autoComplete="name" data-testid="input-profile-name" /></label>
      <label className="block space-y-1.5"><span className="text-xs font-bold text-muted-foreground">{t('رقم الهاتف', 'Phone number')}</span>
        <input className={inputCls} dir="ltr" inputMode="tel" placeholder="09XXXXXXXX" value={f.phone} onChange={set('phone')} autoComplete="tel" data-testid="input-profile-phone" /></label>
      <label className="block space-y-1.5"><span className="text-xs font-bold text-muted-foreground">{t('المدينة', 'City')}</span>
        <input className={inputCls} value={f.city} onChange={set('city')} data-testid="input-profile-city" /></label>
      {err && <p className="text-sm text-destructive" role="alert" data-testid="text-profile-error">{err}</p>}
      {ok && <p className="text-sm font-semibold" role="status" data-testid="text-profile-saved">{t('تم حفظ بياناتك', 'Profile saved')}</p>}
      <button disabled={save.isPending} className={`${btnPrimary} w-full`} data-testid="button-save-profile">
        {save.isPending ? t('جارٍ الحفظ...', 'Saving...') : submitLabel ?? t('حفظ', 'Save')}
      </button>
    </form>
  );
}
