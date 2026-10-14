import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, Redirect, useLocation } from 'wouter';
import { Eye, EyeOff, Loader2, Lock, Mail, MailCheck, Phone, User } from 'lucide-react';
import { Shell } from '@/components/shell';
import { CitySelect } from '@/components/city-select';
import { authErrorMessage } from '@/lib/auth-errors';
import { useLang } from '@/lib/i18n';
import { toLocalPhone } from '@/lib/phone';
import { getSupabaseBrowserClient, useAuth } from '@/lib/supabase-auth';
import { btnPrimary, inputCls, useSeo } from '@/lib/util';

const icon = 'pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground';
const nextTarget = () => {
  const n = new URLSearchParams(window.location.search).get('next') ?? '';
  return n.startsWith('/') && !n.startsWith('//') && !n.startsWith('/admin') ? n : '/account';
};

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-bold text-muted-foreground">{label}</span>
      {children}
      {error && <span className="block text-xs text-destructive" role="alert">{error}</span>}
    </label>
  );
}

function PasswordInput({ value, onChange, autoComplete, testId }: { value: string; onChange: (v: string) => void; autoComplete: string; testId: string }) {
  const { t } = useLang();
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Lock className={icon} aria-hidden />
      <input className={`${inputCls} ps-10 pe-11`} type={show ? 'text' : 'password'} dir="ltr" autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} data-testid={testId} />
      <button type="button" onClick={() => setShow((v) => !v)} className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label={show ? t('إخفاء كلمة المرور', 'Hide password') : t('إظهار كلمة المرور', 'Show password')}>
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function Card({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return (
    <Shell>
      <div className="mx-auto max-w-md px-4 pt-10">
        <div className="space-y-5 rounded-3xl border border-card-border bg-card p-6 shadow-[0_0_40px_hsl(var(--primary)/0.08)] sm:p-8">
          <div className="text-center">
            <h1 className="font-display text-2xl font-bold">{title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{sub}</p>
          </div>
          {children}
        </div>
      </div>
    </Shell>
  );
}

export function LoginPage() {
  const { t } = useLang();
  const [, setLocation] = useLocation();
  const { isLoaded, isSignedIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useSeo(t('تسجيل الدخول', 'Sign in'), t('سجّل الدخول لمتابعة طلباتك.', 'Sign in to follow your orders.'));
  if (isLoaded && isSignedIn) return <Redirect to={nextTarget()} />;
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError('');
    if (!email.trim() || !password) return setError(t('أدخل البريد الإلكتروني وكلمة المرور.', 'Enter your email and password.'));
    setBusy(true);
    try {
      const { error: e } = await getSupabaseBrowserClient().auth.signInWithPassword({ email: email.trim(), password });
      if (e) throw e;
      setLocation(nextTarget());
    } catch (err) {
      setError(authErrorMessage(err, t));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card title={t('تسجيل الدخول', 'Sign in')} sub={t('ادخل إلى حسابك لمتابعة طلباتك بدون إدخال الرمز.', 'Access your account to follow your orders without entering codes.')}>
      <form onSubmit={submit} className="space-y-4" data-testid="form-login">
        <Field label={t('البريد الإلكتروني', 'Email')}>
          <div className="relative"><Mail className={icon} aria-hidden /><input className={`${inputCls} ps-10`} type="email" dir="ltr" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} data-testid="input-login-email" /></div>
        </Field>
        <Field label={t('كلمة المرور', 'Password')}><PasswordInput value={password} onChange={setPassword} autoComplete="current-password" testId="input-login-password" /></Field>
        {error && <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive" role="alert" data-testid="text-login-error">{error}</p>}
        <button className={`${btnPrimary} flex w-full`} disabled={busy} data-testid="button-login">
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}{busy ? t('جارٍ الدخول...', 'Signing in...') : t('دخول', 'Sign in')}
        </button>
      </form>
      <p className="text-center text-sm text-muted-foreground">
        {t('ليس لديك حساب؟', 'No account yet?')}{' '}
        <Link href={`/register${window.location.search}`} className="font-bold text-primary underline-offset-4 hover:underline" data-testid="link-to-register">{t('إنشاء حساب', 'Create one')}</Link>
      </p>
    </Card>
  );
}

type RForm = { fullName: string; phone: string; email: string; password: string; city: string };
export function RegisterPage() {
  const { t } = useLang();
  const [, setLocation] = useLocation();
  const { isLoaded, isSignedIn } = useAuth();
  const [f, setF] = useState<RForm>({ fullName: '', phone: '', email: '', password: '', city: '' });
  const [errors, setErrors] = useState<Partial<Record<keyof RForm, string>>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState(false);
  useSeo(t('إنشاء حساب', 'Create account'), t('أنشئ حساباً لمتابعة طلباتك وتسريع الدفع.', 'Create an account to follow your orders and check out faster.'));
  if (isLoaded && isSignedIn && !confirmEmail) return <Redirect to={nextTarget()} />;
  const set = (k: keyof RForm) => (v: string) => { setF((s) => ({ ...s, [k]: v })); setErrors((s) => ({ ...s, [k]: undefined })); };
  const validate = () => {
    const e: Partial<Record<keyof RForm, string>> = {};
    if (f.fullName.trim().length < 2) e.fullName = t('أدخل اسمك الكامل.', 'Enter your full name.');
    if (!toLocalPhone(f.phone)) e.phone = t('أدخل رقم هاتف ليبي صحيحاً مثل 0912345678.', 'Enter a valid Libyan mobile number, e.g. 0912345678.');
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) e.email = t('أدخل بريداً إلكترونياً صحيحاً.', 'Enter a valid email address.');
    if (f.password.length < 8) e.password = t('كلمة المرور 8 أحرف على الأقل.', 'Password must be at least 8 characters.');
    if (f.city.trim().length < 2) e.city = t('اختر مدينتك أو اكتبها.', 'Select or type your city.');
    return e;
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError('');
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const { data, error: e } = await getSupabaseBrowserClient().auth.signUp({
        email: f.email.trim(),
        password: f.password,
        options: { data: { full_name: f.fullName.trim(), phone: toLocalPhone(f.phone), city: f.city.trim() } },
      });
      if (e) throw e;
      if (data.session) setLocation(nextTarget());
      else setConfirmEmail(true);
    } catch (err) {
      setError(authErrorMessage(err, t));
    } finally {
      setBusy(false);
    }
  };
  if (confirmEmail)
    return (
      <Card title={t('تحقق من بريدك', 'Check your email')} sub={t('أرسلنا لك رسالة تأكيد.', 'We sent you a confirmation message.')}>
        <div className="flex flex-col items-center gap-4 text-center" data-testid="state-confirm-email">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground"><MailCheck size={26} /></div>
          <p className="text-sm text-muted-foreground">{t('افتح الرسالة وأكّد بريدك الإلكتروني، ثم سجّل الدخول.', 'Open the message and confirm your email, then sign in.')}</p>
          <Link href="/login" className={btnPrimary}>{t('تسجيل الدخول', 'Sign in')}</Link>
        </div>
      </Card>
    );
  return (
    <Card title={t('إنشاء حساب', 'Create account')} sub={t('سجّل لمتابعة طلباتك مباشرة من حسابك.', 'Register to follow your orders directly from your account.')}>
      <form onSubmit={submit} noValidate className="space-y-4" data-testid="form-register">
        <Field label={t('الاسم الكامل', 'Full name')} error={errors.fullName}>
          <div className="relative"><User className={icon} aria-hidden /><input className={`${inputCls} ps-10`} autoComplete="name" value={f.fullName} onChange={(e) => set('fullName')(e.target.value)} data-testid="input-reg-name" /></div>
        </Field>
        <Field label={t('رقم الهاتف', 'Phone number')} error={errors.phone}>
          <div className="relative"><Phone className={icon} aria-hidden /><input className={`${inputCls} ps-10`} type="tel" inputMode="numeric" dir="ltr" autoComplete="tel" placeholder="09XXXXXXXX" value={f.phone} onChange={(e) => set('phone')(e.target.value.replace(/[^\d+٠-٩\s]/g, ''))} data-testid="input-reg-phone" /></div>
        </Field>
        <Field label={t('البريد الإلكتروني', 'Email')} error={errors.email}>
          <div className="relative"><Mail className={icon} aria-hidden /><input className={`${inputCls} ps-10`} type="email" dir="ltr" autoComplete="email" value={f.email} onChange={(e) => set('email')(e.target.value)} data-testid="input-reg-email" /></div>
        </Field>
        <Field label={t('كلمة المرور', 'Password')} error={errors.password}><PasswordInput value={f.password} onChange={set('password')} autoComplete="new-password" testId="input-reg-password" /></Field>
        <Field label={t('المدينة', 'City')} error={errors.city}><CitySelect value={f.city} onChange={set('city')} testId="reg-city" /></Field>
        {error && <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive" role="alert" data-testid="text-register-error">{error}</p>}
        <button className={`${btnPrimary} flex w-full`} disabled={busy} data-testid="button-register">
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}{busy ? t('جارٍ إنشاء الحساب...', 'Creating account...') : t('إنشاء الحساب', 'Create account')}
        </button>
      </form>
      <p className="text-center text-sm text-muted-foreground">
        {t('لديك حساب؟', 'Already registered?')}{' '}
        <Link href={`/login${window.location.search}`} className="font-bold text-primary underline-offset-4 hover:underline">{t('تسجيل الدخول', 'Sign in')}</Link>
      </p>
    </Card>
  );
}
