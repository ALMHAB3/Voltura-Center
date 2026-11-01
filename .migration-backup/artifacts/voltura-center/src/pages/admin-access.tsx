import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Crown, Trash2, UserPlus, RefreshCw } from 'lucide-react';
import { useGetAdminAccess, getGetAdminAccessQueryKey, useGrantAdminAccess, useRevokeAdminAccess } from '@workspace/api-client-react';
import { Gate } from '@/components/admin/admin-gate';
import { useLang } from '@/lib/i18n';
import { btnDark, btnGhost, btnPrimary, inputCls } from '@/lib/util';

const errText = (e: unknown, fb: string) => (e as { data?: { error?: string } })?.data?.error ?? fb;

function Panel() {
  const { t, lang } = useLang();
  const qc = useQueryClient();
  const q = useGetAdminAccess({ query: { queryKey: getGetAdminAccessQueryKey(), retry: false } });
  const grant = useGrantAdminAccess();
  const revoke = useRevokeAdminAccess();
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [revErr, setRevErr] = useState('');
  const refresh = () => qc.invalidateQueries({ queryKey: getGetAdminAccessQueryKey() });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const v = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return setMsg({ ok: false, text: t('أدخل بريداً إلكترونياً صحيحاً', 'Enter a valid email address') });
    grant.mutate({ data: { email: v } }, {
      onSuccess: () => { setEmail(''); setMsg({ ok: true, text: t('تمت إضافة الصلاحية', 'Access granted') }); refresh(); },
      onError: (er) => setMsg({ ok: false, text: errText(er, t('تعذر منح الصلاحية', 'Could not grant access')) }),
    });
  };
  const confirmRevoke = () => {
    if (!target) return;
    setRevErr('');
    revoke.mutate({ email: encodeURIComponent(target) }, {
      onSuccess: () => { setTarget(null); refresh(); },
      onError: (er) => setRevErr(errText(er, t('تعذر سحب الصلاحية', 'Could not revoke access'))),
    });
  };

  return (
    <div className="max-w-2xl space-y-6">
      <p className="text-sm text-muted-foreground" data-testid="text-access-explain">
        {t('أدخل بريد الشخص الذي تريد إشراكه في إدارة المتجر. يجب أن يوثّق بريده عند إنشاء حسابه. يستطيع إدارة المتجر لكنه لا يستطيع منح صلاحيات لغيره. لا يُرسل أي بريد تلقائياً، أبلغه بنفسك.', 'Enter the email of the person who should help run the store. They must verify that email on their account. They get full store administration but cannot grant access to others. No email is sent automatically; tell them yourself.')}
      </p>
      <form onSubmit={submit} className="space-y-2" data-testid="form-grant">
        <div className="flex gap-2">
          <input type="email" required maxLength={254} aria-label={t('بريد المشرف', 'Administrator email')} dir="ltr" value={email} onChange={(e) => { setEmail(e.target.value); setMsg(null); }} placeholder="name@example.com" className={inputCls} data-testid="input-grant-email" />
          <button disabled={grant.isPending} className={`${btnPrimary} shrink-0`} data-testid="button-grant"><UserPlus size={16} /> {grant.isPending ? t('جارٍ الإضافة...', 'Adding...') : t('منح', 'Grant')}</button>
        </div>
        {msg && <p className={`text-sm ${msg.ok ? 'font-semibold' : 'text-destructive'}`} role={msg.ok ? 'status' : 'alert'} data-testid="text-grant-result">{msg.text}</p>}
      </form>

      {q.isLoading ? (
        <div className="space-y-2">{[0, 1].map((i) => <div key={i} className="skel h-16" />)}</div>
      ) : q.isError ? (
        <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-border py-10" data-testid="state-error">
          <p>{t('تعذر تحميل القائمة', 'Failed to load the list')}</p>
          <button onClick={() => q.refetch()} className={btnDark} data-testid="button-retry"><RefreshCw size={16} /> {t('إعادة المحاولة', 'Retry')}</button>
        </div>
      ) : (
        <ul className="space-y-2">
          <li className="flex items-center gap-3 rounded-2xl border border-card-border bg-primary/20 p-4" data-testid="row-owner">
            <Crown size={18} />
            <div className="min-w-0 flex-1"><div className="truncate font-mono text-sm" dir="ltr">{q.data?.ownerEmail}</div><div className="text-xs font-bold text-muted-foreground">{t('المالك. لا يمكن تغييره أو إزالته', 'Owner. Cannot be changed or removed')}</div></div>
          </li>
          {q.data && q.data.grants.length === 0 && (
            <li className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground" data-testid="state-empty">{t('لا يوجد مشرفون آخرون بعد', 'No other administrators yet')}</li>
          )}
          {q.data?.grants.map((g) => (
            <li key={g.email} className="flex items-center gap-3 rounded-2xl border border-card-border bg-card p-4" data-testid={`row-grant-${g.email}`}>
              <div className="min-w-0 flex-1"><div className="truncate font-mono text-sm" dir="ltr">{g.email}</div><div className="text-xs text-muted-foreground">{new Date(g.createdAt).toLocaleDateString(lang === 'ar' ? 'ar-LY-u-nu-latn' : 'en-GB')}</div></div>
              <button onClick={() => { setRevErr(''); setTarget(g.email); }} aria-label={t('سحب الصلاحية', 'Revoke access')} className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-destructive hover:bg-destructive/10" data-testid={`button-revoke-${g.email}`}><Trash2 size={16} /></button>
            </li>
          ))}
        </ul>
      )}

      {target && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-foreground/60 p-4 backdrop-blur-sm" onClick={() => !revoke.isPending && setTarget(null)}>
          <div role="alertdialog" aria-modal="true" aria-labelledby="revoke-title" onClick={(e) => e.stopPropagation()} className="w-full max-w-md space-y-4 rounded-[2rem] bg-background p-6" data-testid="dialog-revoke">
            <h2 id="revoke-title" className="font-display text-xl font-bold">{t('سحب صلاحية الإدارة', 'Revoke admin access')}</h2>
            <p className="text-sm">{t('سيفقد هذا الحساب الوصول إلى الإدارة خلال ثوانٍ:', 'This account will lose admin access within seconds:')} <span className="font-mono font-bold" dir="ltr">{target}</span></p>
            {revErr && <p className="text-sm text-destructive" role="alert" data-testid="text-revoke-error">{revErr}</p>}
            <div className="flex gap-2">
              <button onClick={confirmRevoke} disabled={revoke.isPending} className={`${btnDark} bg-destructive text-white`} data-testid="button-confirm-revoke">{revoke.isPending ? t('جارٍ السحب...', 'Revoking...') : t('سحب الصلاحية', 'Revoke')}</button>
              <button onClick={() => setTarget(null)} disabled={revoke.isPending} className={btnGhost} data-testid="button-cancel-revoke">{t('إلغاء', 'Cancel')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminAccessPage() {
  const { t } = useLang();
  return <Gate title={t('صلاحيات الإدارة', 'Admin access')} ownerOnly><Panel /></Gate>;
}
