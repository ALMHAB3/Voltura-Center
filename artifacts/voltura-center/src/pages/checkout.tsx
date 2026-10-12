import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Redirect } from 'wouter';
import { useAuth } from '@/lib/supabase-auth';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, UserRound, Mail, MapPin } from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa';
import { useCreateOrder, useGetCustomerProfile, getGetCustomerProfileQueryKey, getListCustomerOrdersQueryKey } from '@workspace/api-client-react';
import { Shell, PageTitle } from '@/components/shell';
import { useLang, money, WA_NUMBER } from '@/lib/i18n';
import { useCart, useCartRefresh } from '@/lib/cart';
import { btnPrimary, btnDark, btnGhost, inputCls, invalidateAll, useSavedPhone, useSeo } from '@/lib/util';
import { trackEvent } from '@/lib/analytics';

export default function CheckoutPage() {
  const { t, lang } = useLang();
  const { isLoaded, isSignedIn } = useAuth();
  const { lines, total, clear } = useCart();
  const cartQuery = useCartRefresh();
  const unavailable = lines.some((line) => line.quantity > line.stock);
  const qc = useQueryClient();
  const [savedPhone, setSavedPhone] = useSavedPhone();
  const profileQ = useGetCustomerProfile({ query: { queryKey: getGetCustomerProfileQueryKey(), enabled: !!isSignedIn, retry: false } });
  const profile = profileQ.data;
  const create = useCreateOrder();
  const [phone, setPhone] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ orderNumber: string; totalPrice: number } | null>(null);
  const key = useRef<{ sig: string; id: string } | null>(null);
  const checkoutTracked = useRef(false);
  useSeo(t('إتمام الطلب', 'Checkout'), t('أكمل طلبك والدفع عند الاستلام.', 'Complete your order and pay on delivery.'));

  const phoneVal = (phone ?? profile?.phone ?? savedPhone ?? '').trim();
  const pricesUnrefreshed = cartQuery.isFetching || cartQuery.isLoading || cartQuery.isError;
  const blocked = create.isPending || pricesUnrefreshed || unavailable;

  useEffect(() => {
    // Count entry to a usable checkout once per visit, not renders or retries.
    if (!checkoutTracked.current && isLoaded && isSignedIn && profile?.complete &&
        !profileQ.isError && lines.length > 0 && !done) {
      checkoutTracked.current = true;
      trackEvent('checkout_started');
    }
  }, [isLoaded, isSignedIn, profile?.complete, profileQ.isError, lines.length, done]);

  if (done) {
    const text = encodeURIComponent(
      lang === 'ar' ? `مرحباً فولتورا سنتر، أود تأكيد طلبي رقم ${done.orderNumber}` : `Hello Voltura Center, I'd like to confirm my order ${done.orderNumber}`,
    );
    return (
      <Shell>
        <div className="mx-auto max-w-md px-4 py-16 text-center" data-testid="state-order-success">
          <CheckCircle2 size={64} className="mx-auto text-foreground" strokeWidth={1.5} />
          <h1 className="mt-4 font-display text-3xl font-bold">{t('تم استلام طلبك', 'Order received')}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{t('وصل الطلب إلى فريق المتجر الآن وسيتواصلون معك للتأكيد.', 'The store team can see your order now and will contact you to confirm.')}</p>
          <div className="mt-6 rounded-3xl bg-foreground p-6 text-background">
            <div className="font-mono text-xs tracking-[0.3em] text-background/50">{t('رقم الطلب', 'ORDER NUMBER')}</div>
            <div className="mt-1 font-mono text-3xl font-bold text-primary" data-testid="text-order-number">{done.orderNumber}</div>
            <div className="mt-3 text-sm text-background/70">{t('الإجمالي عند الاستلام', 'Total due on delivery')}: {money(done.totalPrice, lang)}</div>
          </div>
          <Link href="/account" className={`${btnPrimary} mt-5 w-full`} data-testid="link-account-after">{t('طلباتي في حسابي', 'See it in my account')}</Link>
          <Link href="/track" className={`${btnDark} mt-3 w-full`} data-testid="link-track-after">{t('تتبع الطلب', 'Track order')}</Link>
          <a href={`https://wa.me/${WA_NUMBER}?text=${text}`} target="_blank" rel="noopener noreferrer" className={`${btnGhost} mt-3 w-full`} data-testid="link-confirm-whatsapp">
            <FaWhatsapp size={18} /> {t('تواصل عبر واتساب', 'Message us on WhatsApp')}
          </a>
        </div>
      </Shell>
    );
  }

  if (!isLoaded || (isSignedIn && profileQ.isLoading))
    return <Shell><div className="mx-auto max-w-4xl space-y-3 px-4 py-10"><div className="skel h-24" /><div className="skel h-64" /></div></Shell>;
  if (!isSignedIn) return <Redirect to="/sign-in?next=checkout" />;
  if (profileQ.isError || !profile)
    return (
      <Shell>
        <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-24 text-center" data-testid="state-error">
          <p>{t('تعذر تحميل بياناتك', 'Could not load your details')}</p>
          <button onClick={() => profileQ.refetch()} className={btnDark} data-testid="button-retry">{t('إعادة المحاولة', 'Retry')}</button>
        </div>
      </Shell>
    );
  if (!profile.complete) return <Redirect to="/account?next=checkout" />;

  if (lines.length === 0)
    return (
      <Shell>
        <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-24 text-center" data-testid="state-empty-checkout">
          <p className="font-display text-xl font-bold">{t('لا توجد منتجات في السلة', 'Nothing in your cart')}</p>
          <Link href="/store" className={btnPrimary}>{t('تصفح المتجر', 'Browse the store')}</Link>
        </div>
      </Shell>
    );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (blocked) return;
    if (phoneVal.length < 7) return setError(t('أدخل رقم هاتف صحيح', 'Enter a valid phone number'));
    const items = lines.map((l) => ({ productId: l.productId, quantity: l.quantity }));
    const cleanNote = note.trim();
    const sig = JSON.stringify({ items, total, phoneVal, cleanNote });
    // Same submission (network retry) keeps its key; any change mints a new one.
    if (!key.current || key.current.sig !== sig) key.current = { sig, id: crypto.randomUUID() };
    create.mutate(
      { data: { phone: phoneVal, note: cleanNote || undefined, items, expectedTotalPrice: total, requestId: key.current.id } },
      {
        onSuccess: (o) => {
          trackEvent('order_confirmed');
          setSavedPhone(phoneVal);
          setDone({ orderNumber: o.orderNumber, totalPrice: o.totalPrice });
          key.current = null;
          clear();
          invalidateAll(qc);
          qc.invalidateQueries({ queryKey: getListCustomerOrdersQueryKey() });
        },
        onError: (err) => {
          trackEvent('order_confirmation_failed');
          setError((err as { data?: { error?: string } })?.data?.error ?? t('تعذر إنشاء الطلب، سلتك محفوظة. حاول مرة أخرى', 'Could not place order. Your cart is kept, please retry'));
        },
      },
    );
  };

  return (
    <Shell>
      <PageTitle eyebrow={t('الدفع عند الاستلام', 'CASH ON DELIVERY')} title={t('إتمام الطلب', 'Checkout')} />
      <form onSubmit={submit} className="mx-auto grid max-w-4xl gap-6 px-4 md:grid-cols-[1.3fr_1fr]">
        <div className="space-y-4">
          <div className="space-y-2 rounded-3xl border border-card-border bg-card p-4" data-testid="card-customer-review">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold">{t('بيانات التوصيل', 'Delivering to')}</h2>
              <Link href="/account" className="text-xs font-semibold underline underline-offset-4" data-testid="link-edit-profile">{t('تعديل', 'Edit')}</Link>
            </div>
            <div className="flex items-center gap-2 text-sm" data-testid="text-review-name"><UserRound size={15} className="text-muted-foreground" /> {profile.name}</div>
            <div className="flex items-center gap-2 text-sm" data-testid="text-review-email"><Mail size={15} className="text-muted-foreground" /> <span dir="ltr">{profile.email}</span></div>
            <div className="flex items-center gap-2 text-sm" data-testid="text-review-city"><MapPin size={15} className="text-muted-foreground" /> {profile.city}</div>
          </div>
          <label className="block space-y-1.5"><span className="text-xs font-bold text-muted-foreground">{t('رقم الهاتف للتواصل', 'Contact phone')}</span>
            <input className={inputCls} dir="ltr" inputMode="tel" placeholder="09XXXXXXXX" value={phone ?? phoneVal} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" data-testid="input-phone" /></label>
          <label className="block space-y-1.5"><span className="text-xs font-bold text-muted-foreground">{t('ملاحظة (اختياري)', 'Note (optional)')}</span>
            <textarea className={`${inputCls} h-24 py-3`} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} data-testid="input-note" /></label>
        </div>
        <aside className="h-fit rounded-3xl bg-foreground p-5 text-background">
          <ul className="space-y-2 text-sm">
            {lines.map((l) => (
              <li key={l.productId} className="flex justify-between gap-3">
                <span className="line-clamp-1">{l.quantity} x {lang === 'ar' ? l.nameArabic : l.nameEnglish}</span>
                <span className="shrink-0 font-mono">{(l.price * l.quantity).toLocaleString('en-US')}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex items-center justify-between border-t border-white/15 pt-4">
            <span>{t('الإجمالي', 'Total')}</span>
            <span className="font-display text-2xl font-bold text-primary">{money(total, lang)}</span>
          </div>
          {error && <p className="mt-3 text-sm text-accent" role="alert" data-testid="text-checkout-error">{error}</p>}
          {unavailable && <p className="mt-3 text-sm text-accent" role="alert">{t('بعض الكميات غير متوفرة. حدّث السلة أولاً.', 'Some quantities are unavailable. Update your cart first.')}</p>}
          {cartQuery.isError && <p className="mt-3 text-sm text-accent" role="alert">{t('تعذر تحديث الأسعار. أعد تحميل الصفحة.', 'Could not refresh prices. Reload this page.')}</p>}
          <button type="submit" disabled={blocked} className={`${btnPrimary} mt-4 w-full`} data-testid="button-place-order">
            {create.isPending ? t('جارٍ الإرسال...', 'Placing...') : error ? t('إعادة المحاولة', 'Retry order') : t('تأكيد الطلب', 'Place order')}
          </button>
        </aside>
      </form>
    </Shell>
  );
}
