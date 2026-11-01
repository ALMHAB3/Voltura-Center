import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useListProducts, getListProductsQueryKey, type Product } from '@workspace/api-client-react';

export interface CartLine {
  productId: string;
  quantity: number;
  nameArabic: string;
  nameEnglish: string;
  price: number;
  imageUrl: string | null;
  stock: number;
}
type AddResult = 'added' | 'limit' | 'out';
interface CartCtx {
  lines: CartLine[];
  count: number;
  total: number;
  add: (p: Product, qty?: number) => AddResult;
  setQty: (id: string, qty: number) => void;
  remove: (id: string) => void;
  clear: () => void;
  syncProducts: (products: Product[]) => void;
}
const Ctx = createContext<CartCtx | null>(null);
const KEY = 'voltura-cart';
const cap = (stock: number) => Math.min(stock, 25);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(raw) ? raw.filter((line) => typeof line?.productId === 'string' && Number.isInteger(line.quantity) && line.quantity > 0 && Number.isFinite(line.price)) : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(lines)); }
    catch { /* Keep the current cart usable if persistence is blocked or full. */ }
  }, [lines]);
  const syncProducts = useCallback((products: Product[]) => {
    setLines((current) => {
      const next = current.map((line) => {
        const product = products.find((item) => item.id === line.productId);
        return product ? { ...line, price: product.price, stock: product.stock, nameArabic: product.nameArabic, nameEnglish: product.nameEnglish, imageUrl: product.imageUrl } : { ...line, stock: 0 };
      });
      return JSON.stringify(current) === JSON.stringify(next) ? current : next;
    });
  }, []);

  const value = useMemo<CartCtx>(
    () => ({
      lines,
      count: lines.reduce((s, l) => s + l.quantity, 0),
      total: lines.reduce((s, l) => s + l.quantity * l.price, 0),
      add: (p, qty = 1) => {
        if (p.stock <= 0) return 'out';
        const existing = lines.find((l) => l.productId === p.id);
        const max = cap(p.stock);
        const next = Math.min((existing?.quantity ?? 0) + qty, max);
        if (existing && next === existing.quantity) return 'limit';
        const line: CartLine = {
          productId: p.id,
          quantity: next,
          nameArabic: p.nameArabic,
          nameEnglish: p.nameEnglish,
          price: p.price,
          imageUrl: p.imageUrl,
          stock: p.stock,
        };
        setLines((cur) =>
          existing ? cur.map((l) => (l.productId === p.id ? line : l)) : [...cur, line],
        );
        return 'added';
      },
      setQty: (id, qty) =>
        setLines((cur) =>
          cur
            .map((l) => (l.productId === id ? { ...l, quantity: Math.min(qty, cap(l.stock)) } : l))
            .filter((l) => l.quantity > 0),
        ),
      remove: (id) => setLines((cur) => cur.filter((l) => l.productId !== id)),
      clear: () => setLines([]),
      syncProducts,
    }),
    [lines, syncProducts],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const v = useContext(Ctx);
  if (!v) throw new Error('CartProvider missing');
  return v;
}

export function useCartRefresh() {
  const { lines, syncProducts } = useCart();
  const params = { productIds: lines.map((line) => line.productId).sort(), limit: 100 };
  const query = useListProducts(params, {
    query: { queryKey: getListProductsQueryKey(params), enabled: lines.length > 0, refetchInterval: 30000 },
  });
  useEffect(() => {
    if (query.data) syncProducts(query.data.items);
  }, [query.data, syncProducts]);
  return query;
}
