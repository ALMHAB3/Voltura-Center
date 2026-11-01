import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type Lang = 'ar' | 'en';
interface LangCtx {
  lang: Lang;
  isAr: boolean;
  setLang: (l: Lang) => void;
  t: (ar: string, en: string) => string;
}
const Ctx = createContext<LangCtx | null>(null);

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => {
    try { return localStorage.getItem('voltura-lang') === 'en' ? 'en' : 'ar'; }
    catch { return 'ar'; }
  });
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    try { localStorage.setItem('voltura-lang', lang); }
    catch { /* Language switching still works when browser storage is unavailable. */ }
  }, [lang]);
  const value: LangCtx = {
    lang,
    isAr: lang === 'ar',
    setLang,
    t: (ar, en) => (lang === 'ar' ? ar : en),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLang() {
  const v = useContext(Ctx);
  if (!v) throw new Error('LangProvider missing');
  return v;
}

export function money(n: number, lang: Lang) {
  return `${n.toLocaleString('en-US')} ${lang === 'ar' ? 'د.ل' : 'LYD'}`;
}

export function img(url: string | null | undefined) {
  if (!url) return null;
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  if (url.startsWith('/objects/')) return `${base}/api/storage${url}`;
  if (url.startsWith('/') && !url.startsWith('//')) {
    return `${base}${url}`;
  }
  return url;
}

const storeWhatsAppNumber = (import.meta.env.VITE_STORE_WHATSAPP_NUMBER ?? '').replace(/\D/g, '');
export const WA_LINK = storeWhatsAppNumber ? `https://wa.me/${storeWhatsAppNumber}` : '#';
export const PHONE = storeWhatsAppNumber.startsWith('218') ? `0${storeWhatsAppNumber.slice(3)}` : storeWhatsAppNumber;

export const STATUS: Record<string, [string, string]> = {
  pending: ['بانتظار الموافقة', 'Awaiting approval'],
  approved: ['تمت الموافقة - قيد التجهيز', 'Approved - in preparation'],
  shipped: ['مع شركة التوصيل', 'With the delivery company'],
  completed: ['تم التسليم', 'Delivered'],
  returned: ['مرتجع', 'Returned'],
  rejected: ['مرفوض / ملغي', 'Rejected / cancelled'],
};
export const STATUS_HINT: Record<string, [string, string]> = {
  pending: ['استلمنا طلبك وسيراجعه فريق المتجر قريباً.', 'We received your order and the store team will review it shortly.'],
  approved: ['تمت الموافقة على طلبك ونقوم بتجهيزه الآن.', 'Your order is approved and being prepared.'],
  shipped: ['سُلّم طلبك لشركة التوصيل وهو في الطريق إليك.', 'Your order was handed to the delivery company and is on its way.'],
  completed: ['تم تسليم طلبك. شكراً لتسوقك من فولتورا سنتر.', 'Your order has been delivered. Thank you for shopping with Voltura Center.'],
  returned: ['تم إرجاع هذا الطلب. تواصل معنا للمساعدة.', 'This order was returned. Contact us if you need help.'],
  rejected: ['تم رفض أو إلغاء الطلب وأُعيدت الكميات إلى المخزون.', 'The order was rejected or cancelled and its items were restocked.'],
};
export const PAYMENT: Record<string, [string, string]> = {
  cash_on_delivery: ['الدفع عند الاستلام', 'Cash on delivery'],
  bank_transfer: ['تحويل مصرفي', 'Bank transfer'],
  stripe: ['الدفع بالبطاقة', 'Card payment'],
};
export const FLOW = ['pending', 'approved', 'shipped', 'completed'];
