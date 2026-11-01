import { useState, type FormEvent } from 'react';
import { Redirect, useLocation } from 'wouter';
import { Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck } from 'lucide-react';
import { AuthWrap } from '@/components/auth-shell';
import { authErrorMessage } from '@/lib/auth-errors';
import { useLang } from '@/lib/i18n';
import { getSupabaseBrowserClient, useAuth } from '@/lib/supabase-auth';
import { btnPrimary, inputCls, useSeo } from '@/lib/util';

/** Store staff only. Customers never sign in: they order and track without an account. */
export default function AdminLogin() {
  const { t } = useLang();
  const [, setLocation] = useLocation();
  const { isLoaded, isSignedIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useSeo(t('دخول الإدارة', 'Admin sign in'), 'Voltura Center admin');
  if (isLoaded && isSignedIn) return <Redirect to="/admin" />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      const { error: signInError } = await getSupabaseBrowserClient().auth.signInWithPassword({ email: email.trim(), password });
      if (signInError) throw signInError;
      setLocation('/admin');
    } catch (err) {
      setError(authErrorMessage(err, t));
    } finally {
      setBusy(false);
    }
  };
  const icon = 'pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground';
  return (
    <AuthWrap>
      <form onSubmit={submit} className="w-full max-w-md space-y-5 rounded-3xl border border-white/10 bg-card p-7 text-foreground shadow-2xl sm:p-9" data-testid="form-admin-login">
        <div className="space-y-3 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground"><ShieldCheck className="h-6 w-6" aria-hidden /></div>
          <div>
            <h1 className="font-display text-2xl font-bold">{t('دخول الإدارة', 'Admin sign in')}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{t('هذه الصفحة مخصصة لإدارة المتجر فقط.', 'This page is for store staff only.')}</p>
          </div>
        </div>
        <label className="block space-y-1.5">
          <span className="text-xs font-bold text-muted-foreground">{t('البريد الإلكتروني', 'Email')}</span>
          <div className="relative"><Mail className={icon} aria-hidden /><input className={`${inputCls} ps-10`} type="email" dir="ltr" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} data-testid="input-admin-email" /></div>
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-bold text-muted-foreground">{t('كلمة المرور', 'Password')}</span>
          <div className="relative">
            <Lock className={icon} aria-hidden />
            <input className={`${inputCls} ps-10 pe-11`} type={show ? 'text' : 'password'} dir="ltr" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} data-testid="input-admin-password" />
            <button type="button" onClick={() => setShow((v) => !v)} className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label={show ? t('إخفاء كلمة المرور', 'Hide password') : t('إظهار كلمة المرور', 'Show password')}>{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
          </div>
        </label>
        {error && <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive" role="alert">{error}</p>}
        <button className={`${btnPrimary} flex w-full items-center justify-center gap-2`} disabled={busy} data-testid="button-admin-login">
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}{busy ? t('جارٍ الدخول...', 'Signing in...') : t('دخول', 'Sign in')}
        </button>
      </form>
    </AuthWrap>
  );
}
