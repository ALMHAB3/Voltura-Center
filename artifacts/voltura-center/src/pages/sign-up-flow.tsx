import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import { REGEXP_ONLY_DIGITS } from 'input-otp';
import { Eye, EyeOff, Loader2, Lock, Mail, MailCheck, MapPin, Phone, ShieldCheck, User } from 'lucide-react';
import { getGetCustomerProfileQueryKey, useSaveCustomerProfile } from '@workspace/api-client-react';
import { AuthWrap } from '@/components/auth-shell';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { nextPath, nextQuery, readNext, withBase } from '@/lib/auth-next';
import { authErrorMessage } from '@/lib/auth-errors';
import { useLang } from '@/lib/i18n';
import { getSupabaseBrowserClient, useAuth } from '@/lib/supabase-auth';
import { btnPrimary, inputCls, useSavedPhone } from '@/lib/util';

const CODE_LENGTH = 6;
const RESEND_SECONDS = 60;
const iconCls = 'pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground';

/** Accepts 09XXXXXXXX, 9XXXXXXXX, +2189XXXXXXXX, 002189XXXXXXXX (also Arabic digits). */
function toLocalPhone(value: string): string | null {
  const arabic = '٠١٢٣٤٥٦٧٨٩';
  let d = value.replace(/[٠-٩]/g, (c) => String(arabic.indexOf(c))).replace(/\D/g, '');
  if (d.startsWith('00218')) d = d.slice(2);
  if (d.startsWith('218')) d = d.slice(3);
  else if (d.startsWith('0')) d = d.slice(1);
  return /^9\d{8}$/.test(d) ? `0${d}` : null;
}

function Field({ label, icon, hint, children }: { label: string; icon: ReactNode; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-bold text-muted-foreground">{label}</span>
      <div className="relative">
        {icon}
        {children}
      </div>
      {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

export default function SignUpFlow() {
  const { t } = useLang();
  const [, setLocation] = useLocation();
  const qc = useQueryClient();
  const { isSignedIn } = useAuth();
  const [, setSavedPhone] = useSavedPhone();
  const save = useSaveCustomerProfile();
  const next = readNext();
  const destination = nextPath(next) ?? '/account';

  const [step, setStep] = useState<'details' | 'verify'>('details');
  const [form, setForm] = useState({ name: '', phone: '', city: '', email: '', password: '', confirm: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [verified, setVerified] = useState(false);
  const profileRef = useRef<{ name: string; phone: string; city: string } | null>(null);
  const finishingRef = useRef(false);

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((s) => ({ ...s, [key]: e.target.value }));
  const email = form.email.trim();
  const emailRedirectTo = `${window.location.origin}${withBase('/account')}`;

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [cooldown]);

  // Once the account is verified and the session exists, store name/phone/city, then continue.
  useEffect(() => {
    if (!verified || !isSignedIn || finishingRef.current) return;
    finishingRef.current = true;
    const profile = profileRef.current;
    if (!profile) { setLocation(destination); return; }
    save.mutate({ data: profile }, {
      onSuccess: (p) => {
        qc.setQueryData(getGetCustomerProfileQueryKey(), p);
        if (p.phone) setSavedPhone(p.phone);
      },
      onSettled: () => setLocation(destination),
    });
  }, [verified, isSignedIn]);

  const submitDetails = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError('');
    setNotice('');
    const name = form.name.trim();
    const city = form.city.trim();
    const phone = toLocalPhone(form.phone);
    if (name.length < 2) return setError(t('أدخل اسمك الكامل.', 'Enter your full name.'));
    if (!phone) return setError(t('أدخل رقم هاتف ليبي صحيحاً مثل 0912345678.', 'Enter a valid Libyan mobile number, e.g. 0912345678.'));
    if (city.length < 2) return setError(t('أدخل مدينتك أو منطقتك.', 'Enter your city or area.'));
    if (form.password.length < 8) return setError(t('يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.', 'Password must be at least 8 characters.'));
    if (form.password !== form.confirm) return setError(t('كلمتا المرور غير متطابقتين.', 'Passwords do not match.'));
    setBusy(true);
    try {
      const { data, error: signUpError } = await getSupabaseBrowserClient().auth.signUp({
        email,
        password: form.password,
        options: { emailRedirectTo, data: { full_name: name, phone, city } },
      });
      if (signUpError) throw signUpError;
      // Supabase hides existing accounts: no error, but no identities either.
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        throw { code: 'user_already_exists' };
      }
      profileRef.current = { name, phone, city };
      if (data.session) { setVerified(true); return; }
      setCode('');
      setCooldown(RESEND_SECONDS);
      setStep('verify');
    } catch (err) {
      setError(authErrorMessage(err, t));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (token: string) => {
    if (busy || verified || token.length !== CODE_LENGTH) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const { error: verifyError } = await getSupabaseBrowserClient().auth.verifyOtp({ email, token, type: 'signup' });
      if (verifyError) throw verifyError;
      setVerified(true);
    } catch (err) {
      setError(authErrorMessage(err, t));
      setCode('');
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (cooldown > 0 || busy) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const { error: resendError } = await getSupabaseBrowserClient().auth.resend({ type: 'signup', email, options: { emailRedirectTo } });
      if (resendError) throw resendError;
      setCooldown(RESEND_SECONDS);
      setNotice(t('أرسلنا رمزاً جديداً إلى بريدك.', 'We sent a new code to your email.'));
    } catch (err) {
      setError(authErrorMessage(err, t));
    } finally {
      setBusy(false);
    }
  };

  const cardCls = 'w-full max-w-md space-y-5 rounded-3xl border border-white/10 bg-card p-7 text-foreground shadow-2xl sm:p-9';
  const errorBox = error && <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive" role="alert">{error}</p>;
  const noticeBox = notice && <p className="rounded-xl border border-primary/40 bg-primary/10 px-3 py-2.5 text-sm" role="status">{notice}</p>;

  if (step === 'verify') {
    return (
      <AuthWrap>
        <div className={cardCls} data-testid="form-verify">
          <div className="space-y-3 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
              <MailCheck className="h-6 w-6" aria-hidden />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold">{t('أدخل رمز التحقق', 'Enter verification code')}</h1>
              <p className="mt-1 text-sm text-muted-foreground">{t('أرسلنا رمزاً من 6 أرقام إلى', 'We sent a 6-digit code to')}</p>
              <p className="mt-0.5 break-all text-sm font-bold" dir="ltr">{email}</p>
            </div>
          </div>
          <div className="flex justify-center" dir="ltr">
            <InputOTP maxLength={CODE_LENGTH} value={code} onChange={setCode} onComplete={verify} pattern={REGEXP_ONLY_DIGITS} inputMode="numeric" autoFocus disabled={busy || verified} data-testid="input-otp">
              <InputOTPGroup>
                {Array.from({ length: CODE_LENGTH }, (_, i) => <InputOTPSlot key={i} index={i} className="h-12 w-11 text-lg" />)}
              </InputOTPGroup>
            </InputOTP>
          </div>
          {errorBox}
          {noticeBox}
          <button type="button" className={`${btnPrimary} flex w-full items-center justify-center gap-2`} disabled={busy || verified || code.length !== CODE_LENGTH} onClick={() => verify(code)} data-testid="button-verify">
            {(busy || verified) && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {verified ? t('جارٍ تجهيز حسابك...', 'Setting up your account...') : busy ? t('جارٍ التحقق...', 'Verifying...') : t('تأكيد الحساب', 'Verify account')}
          </button>
          <div className="flex items-center justify-between text-sm">
            <button type="button" className="font-bold underline disabled:no-underline disabled:opacity-50" onClick={resend} disabled={cooldown > 0 || busy || verified} data-testid="button-resend">
              {cooldown > 0 ? t(`إعادة الإرسال بعد ${cooldown} ث`, `Resend in ${cooldown}s`) : t('إعادة إرسال الرمز', 'Resend code')}
            </button>
            <button type="button" className="text-muted-foreground underline" onClick={() => { setStep('details'); setError(''); setNotice(''); setCode(''); }} disabled={verified}>
              {t('تغيير البريد', 'Change email')}
            </button>
          </div>
          <p className="text-center text-xs text-muted-foreground">{t('لم يصلك الرمز؟ تحقق من مجلد الرسائل غير المرغوبة.', "Can't find it? Check your spam folder.")}</p>
        </div>
      </AuthWrap>
    );
  }

  return (
    <AuthWrap>
      <form onSubmit={submitDetails} className={cardCls} data-testid="form-sign-up" noValidate>
        <div className="space-y-3 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
            <ShieldCheck className="h-6 w-6" aria-hidden />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold">{t('إنشاء حساب جديد', 'Create your account')}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{t('انضم إلى فولتورا سنتر في أقل من دقيقة', 'Join Voltura Center in under a minute')}</p>
          </div>
        </div>
        <Field label={t('الاسم الكامل', 'Full name')} icon={<User className={iconCls} aria-hidden />}>
          <input className={`${inputCls} ps-10`} autoComplete="name" required value={form.name} onChange={set('name')} data-testid="input-signup-name" />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t('رقم الهاتف', 'Phone number')} icon={<Phone className={iconCls} aria-hidden />}>
            <input className={`${inputCls} ps-10`} dir="ltr" inputMode="tel" autoComplete="tel" placeholder="09XXXXXXXX" required value={form.phone} onChange={set('phone')} data-testid="input-signup-phone" />
          </Field>
          <Field label={t('المكان (المدينة)', 'Location (city)')} icon={<MapPin className={iconCls} aria-hidden />}>
            <input className={`${inputCls} ps-10`} autoComplete="address-level2" placeholder={t('مثال: طرابلس', 'e.g. Tripoli')} required value={form.city} onChange={set('city')} data-testid="input-signup-city" />
          </Field>
        </div>
        <Field label={t('البريد الإلكتروني', 'Email')} icon={<Mail className={iconCls} aria-hidden />} hint={t('سنرسل إليه رمز التحقق.', 'We will send your verification code here.')}>
          <input className={`${inputCls} ps-10`} type="email" inputMode="email" dir="ltr" autoComplete="email" placeholder="name@example.com" required value={form.email} onChange={set('email')} data-testid="input-signup-email" />
        </Field>
        <Field label={t('كلمة المرور', 'Password')} icon={<Lock className={iconCls} aria-hidden />} hint={t('8 أحرف على الأقل.', 'At least 8 characters.')}>
          <input className={`${inputCls} ps-10 pe-11`} type={showPassword ? 'text' : 'password'} dir="ltr" autoComplete="new-password" required value={form.password} onChange={set('password')} data-testid="input-signup-password" />
          <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label={showPassword ? t('إخفاء كلمة المرور', 'Hide password') : t('إظهار كلمة المرور', 'Show password')}>
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </Field>
        <Field label={t('تأكيد كلمة المرور', 'Confirm password')} icon={<Lock className={iconCls} aria-hidden />}>
          <input className={`${inputCls} ps-10`} type={showPassword ? 'text' : 'password'} dir="ltr" autoComplete="new-password" required value={form.confirm} onChange={set('confirm')} data-testid="input-signup-confirm" />
        </Field>
        {errorBox}
        <button className={`${btnPrimary} flex w-full items-center justify-center gap-2`} disabled={busy} data-testid="button-signup-submit">
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {busy ? t('جارٍ الإرسال...', 'Submitting...') : t('إنشاء الحساب', 'Create account')}
        </button>
        <p className="text-center text-sm text-muted-foreground">
          {t('لديك حساب؟', 'Already registered?')}{' '}
          <a className="font-bold text-foreground underline" href={`${withBase('/sign-in')}${nextQuery(next)}`}>{t('تسجيل الدخول', 'Sign in')}</a>
        </p>
      </form>
    </AuthWrap>
  );
}
