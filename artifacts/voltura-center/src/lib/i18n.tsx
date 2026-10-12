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

export const STATUS: Record<string, [string, string]> = {
  pending: ['قيد الانتظار', 'Pending'],
  confirmed: ['تم التأكيد', 'Confirmed'],
  processing: ['قيد التجهيز', 'Processing'],
  shipped: ['تم الشحن', 'Shipped'],
  completed: ['مكتمل', 'Completed'],
  cancelled: ['ملغي', 'Cancelled'],
};
export const FLOW = ['pending', 'confirmed', 'processing', 'shipped', 'completed'];
