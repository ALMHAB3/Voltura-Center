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
  const [lang, setLang] = useState<Lang>(() =>
    localStorage.getItem('voltura-lang') === 'en' ? 'en' : 'ar',
  );
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem('voltura-lang', lang);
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

export const WA_NUMBER = '218931694345';
export const WA_LINK = `https://wa.me/${WA_NUMBER}`;
export const PHONE = '0931694345';

export const SITE_DOMAIN = 'volturacenter.ly';
export const SITE_URL = (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/$/, '') || `https://www.${SITE_DOMAIN}`;
export const PHONE_INTL = '+218931694345';

/** Social pages of "Voltura Center". Replace the URLs here if the real page links differ. */
export const SOCIAL = {
  tiktok: 'https://www.tiktok.com/@volturacenter',
  instagram: 'https://www.instagram.com/volturacenter',
  facebook: 'https://www.facebook.com/volturacenter',
  whatsapp: WA_LINK,
} as const;

/** Major Libyan cities: [Arabic, English]. Anything else is typed by the customer ("Other"). */
export const LIBYAN_CITIES: [string, string][] = [
  ['طرابلس', 'Tripoli'], ['بنغازي', 'Benghazi'], ['مصراتة', 'Misrata'], ['الزاوية', 'Zawia'], ['سبها', 'Sebha'],
  ['زليتن', 'Zliten'], ['الخمس', 'Khoms'], ['البيضاء', 'El Beida'], ['طبرق', 'Tobruk'], ['غريان', 'Gharyan'],
  ['أجدابيا', 'Ajdabiya'], ['درنة', 'Derna'], ['المرج', 'Al Marj'], ['سرت', 'Sirte'], ['صبراتة', 'Sabratha'],
  ['ترهونة', 'Tarhuna'], ['الزنتان', 'Zintan'], ['يفرن', 'Yefren'], ['نالوت', 'Nalut'], ['مرزق', 'Murzuq'],
  ['أوباري', 'Ubari'], ['غات', 'Ghat'], ['الكفرة', 'Kufra'], ['بني وليد', 'Bani Walid'], ['زوارة', 'Zuwara'],
  ['العجيلات', 'Ajaylat'], ['الجميل', 'Al Jamil'], ['رقدالين', 'Regdalin'], ['شحات', 'Shahat'], ['توكرة', 'Tocra'],
];
export const OTHER_CITY = '__other__';

export const STATUS: Record<string, [string, string]> = {
  pending: ['بانتظار موافقة الإدارة', 'Pending admin approval'],
  processing: ['قيد التجهيز', 'Processing'],
  delivering: ['خرج للتوصيل', 'Out for delivery'],
  delivered: ['تم التسليم', 'Delivered'],
  returned: ['مرتجع', 'Returned'],
};
export const STATUS_HINT: Record<string, [string, string]> = {
  pending: ['استلمنا طلبك وسيراجعه فريق المتجر قريباً.', 'We received your order and the store team will review it shortly.'],
  processing: ['تمت الموافقة على طلبك ونقوم بتجهيزه الآن.', 'Your order is approved and being prepared.'],
  delivering: ['طلبك خرج للتوصيل وهو في الطريق إليك.', 'Your order is out for delivery and on its way to you.'],
  delivered: ['تم تسليم طلبك. شكراً لتسوقك من فولتورا سنتر.', 'Your order has been delivered. Thank you for shopping with Voltura Center.'],
  returned: ['تم إرجاع هذا الطلب. تواصل معنا للمساعدة.', 'This order was returned. Contact us if you need help.'],
};
export const PAYMENT: Record<string, [string, string]> = {
  cash_on_delivery: ['الدفع عند الاستلام', 'Cash on delivery'],
  bank_transfer: ['تحويل مصرفي', 'Bank transfer'],
};
/** The four stages shown on the tracking bar. The last stage is "Delivered" or, for returns, "Returned". */
export const FLOW = ['pending', 'processing', 'delivering', 'delivered'];
