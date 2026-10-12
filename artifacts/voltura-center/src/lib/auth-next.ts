const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');

export type NextIntent = 'checkout' | 'admin' | 'track' | null;

/** Only whitelisted intentions are honoured; anything else is dropped. */
export function readNext(search?: string): NextIntent {
  const v = new URLSearchParams(search ?? window.location.search).get('next');
  return v === 'checkout' || v === 'admin' || v === 'track' ? v : null;
}

export function nextPath(n: NextIntent): string | null {
  return n === 'checkout' ? '/checkout' : n === 'admin' ? '/admin' : n === 'track' ? '/track' : null;
}

export function withBase(p: string) {
  return `${basePath}${p}`;
}

export function nextQuery(n: NextIntent) {
  return n ? `?next=${n}` : '';
}
