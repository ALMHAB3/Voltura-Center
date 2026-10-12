import { useEffect, useState } from 'react';
import type { QueryClient } from '@tanstack/react-query';
import {
  getListProductsQueryKey,
  getListCategoriesQueryKey,
  getListBrandsQueryKey,
  getListTagsQueryKey,
  getListAdminProductsQueryKey,
  getListAdminCategoriesQueryKey,
  getListAdminBrandsQueryKey,
  getListAdminTagsQueryKey,
  getListAdminOrdersQueryKey,
  getGetAdminSummaryQueryKey,
} from '@workspace/api-client-react';

export const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-full bg-primary text-primary-foreground font-bold px-5 h-11 text-sm transition active:scale-[.96] hover:brightness-95 disabled:opacity-40 disabled:pointer-events-none cursor-pointer';
export const btnDark =
  'inline-flex items-center justify-center gap-2 rounded-full bg-foreground text-background font-bold px-5 h-11 text-sm transition active:scale-[.96] hover:opacity-90 disabled:opacity-40 disabled:pointer-events-none cursor-pointer';
export const btnGhost =
  'inline-flex items-center justify-center gap-2 rounded-full border border-foreground/25 bg-transparent font-semibold px-5 h-11 text-sm transition active:scale-[.96] hover:bg-foreground/5 disabled:opacity-40 disabled:pointer-events-none cursor-pointer';
export const inputCls =
  'h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm outline-none transition focus:border-foreground focus:ring-2 focus:ring-foreground/15';

export function invalidateAll(qc: QueryClient) {
  const keys = [
    getListProductsQueryKey(),
    getListCategoriesQueryKey(),
    getListBrandsQueryKey(),
    getListTagsQueryKey(),
    getListAdminProductsQueryKey(),
    getListAdminCategoriesQueryKey(),
    getListAdminBrandsQueryKey(),
    getListAdminTagsQueryKey(),
    getListAdminOrdersQueryKey(),
    getGetAdminSummaryQueryKey(),
  ];
  keys.forEach((k) => qc.invalidateQueries({ queryKey: k }));
  qc.invalidateQueries({
    predicate: (q) => String(q.queryKey[0]).startsWith('/api/products/') || String(q.queryKey[0]).startsWith('/api/orders') || String(q.queryKey[0]).startsWith('/api/rewards'),
  });
}

export function useSeo(title: string, description: string, image?: string | null) {
  useEffect(() => {
    document.title = `${title} | Voltura Center`;
    const set = (sel: string, attr: string, key: string, val: string) => {
      let el = document.head.querySelector<HTMLMetaElement>(sel);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', val);
    };
    set('meta[name="description"]', 'name', 'description', description);
    set('meta[property="og:title"]', 'property', 'og:title', `${title} | Voltura Center`);
    set('meta[property="og:description"]', 'property', 'og:description', description);
    set('meta[property="og:type"]', 'property', 'og:type', 'website');
    const site = (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/$/, '');
    const imageUrl = new URL(image || `${import.meta.env.BASE_URL}images/hero.webp`, site || window.location.origin).href;
    set('meta[property="og:image"]', 'property', 'og:image', imageUrl);
    set('meta[name="twitter:title"]', 'name', 'twitter:title', `${title} | Voltura Center`);
    set('meta[name="twitter:description"]', 'name', 'twitter:description', description);
    set('meta[name="twitter:image"]', 'name', 'twitter:image', imageUrl);
    const privatePage = /^\/(admin|sign-in|sign-up|cart|checkout|track|account|rewards)/.test(window.location.pathname);
    set('meta[name="robots"]', 'name', 'robots', privatePage ? 'noindex, nofollow' : 'index, follow');
    if (site) {
      const href = site + import.meta.env.BASE_URL.replace(/\/$/, '') + window.location.pathname.replace(import.meta.env.BASE_URL.replace(/\/$/, ''), '');
      let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (!link) {
        link = document.createElement('link');
        link.rel = 'canonical';
        document.head.appendChild(link);
      }
      link.href = href;
      set('meta[property="og:url"]', 'property', 'og:url', href);
    }
  }, [title, description, image]);
}

export function useSavedPhone() {
  const [phone, setPhoneState] = useState(() => localStorage.getItem('voltura-phone') || '');
  const setPhone = (p: string) => {
    setPhoneState(p);
    localStorage.setItem('voltura-phone', p);
  };
  return [phone, setPhone] as const;
}

export function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}
