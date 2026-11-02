import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Text, type TextProps, type TextStyle } from 'react-native';
import { useListProducts, type Product } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';

export type Language = 'ar' | 'en';

export interface CartLine {
  productId: string;
  quantity: number;
  nameArabic: string;
  nameEnglish: string;
  price: number;
  imageUrl: string | null;
  stock: number;
}

interface StoreValue {
  lang: Language;
  isAr: boolean;
  ready: boolean;
  t: (ar: string, en: string) => string;
  toggleLanguage: () => void;
  lines: CartLine[];
  count: number;
  total: number;
  add: (product: Product) => 'added' | 'limit' | 'out';
  setQuantity: (productId: string, quantity: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
  syncProducts: (products: Product[]) => void;
}

const LANGUAGE_KEY = 'voltura-mobile-language';
const CART_KEY = 'voltura-mobile-cart';
const StoreContext = createContext<StoreValue | null>(null);

function validLines(value: unknown): CartLine[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (line): line is CartLine =>
      typeof line?.productId === 'string' &&
      Number.isInteger(line.quantity) &&
      line.quantity > 0 &&
      Number.isFinite(line.price),
  );
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Language>('ar');
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    void Promise.all([
      AsyncStorage.getItem(LANGUAGE_KEY),
      AsyncStorage.getItem(CART_KEY),
    ]).then(([savedLanguage, savedCart]) => {
      if (!mounted) return;
      if (savedLanguage === 'ar' || savedLanguage === 'en') setLang(savedLanguage);
      try {
        setLines(validLines(savedCart ? JSON.parse(savedCart) : []));
      } catch {
        setLines([]);
      }
      setReady(true);
    }).catch(() => {
      if (mounted) setReady(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (ready) void AsyncStorage.setItem(LANGUAGE_KEY, lang);
  }, [lang, ready]);

  useEffect(() => {
    if (ready) void AsyncStorage.setItem(CART_KEY, JSON.stringify(lines));
  }, [lines, ready]);

  const toggleLanguage = useCallback(() => {
    setLang((current) => current === 'ar' ? 'en' : 'ar');
  }, []);

  const add = useCallback((product: Product): 'added' | 'limit' | 'out' => {
    if (product.stock <= 0) return 'out';
    const existing = lines.find((line) => line.productId === product.id);
    const nextQuantity = Math.min((existing?.quantity ?? 0) + 1, product.stock, 25);
    if (existing && nextQuantity === existing.quantity) return 'limit';
    const nextLine: CartLine = {
      productId: product.id,
      quantity: nextQuantity,
      nameArabic: product.nameArabic,
      nameEnglish: product.nameEnglish,
      price: product.price,
      imageUrl: product.imageUrl,
      stock: product.stock,
    };
    setLines((current) => existing
      ? current.map((line) => line.productId === product.id ? nextLine : line)
      : [...current, nextLine]);
    return 'added';
  }, [lines]);

  const setQuantity = useCallback((productId: string, quantity: number) => {
    setLines((current) => current
      .map((line) => line.productId === productId
        ? { ...line, quantity: Math.min(quantity, line.stock, 25) }
        : line)
      .filter((line) => line.quantity > 0));
  }, []);

  const remove = useCallback((productId: string) => {
    setLines((current) => current.filter((line) => line.productId !== productId));
  }, []);
  const clear = useCallback(() => setLines([]), []);
  const syncProducts = useCallback((products: Product[]) => {
    setLines((current) => {
      const fresh = current.map((line) => {
        const product = products.find((item) => item.id === line.productId);
        return product
          ? {
              ...line,
              price: product.price,
              stock: product.stock,
              nameArabic: product.nameArabic,
              nameEnglish: product.nameEnglish,
              imageUrl: product.imageUrl,
            }
          : { ...line, stock: 0 };
      });
      return JSON.stringify(current) === JSON.stringify(fresh) ? current : fresh;
    });
  }, []);

  const value = useMemo<StoreValue>(() => ({
    lang,
    isAr: lang === 'ar',
    ready,
    t: (ar, en) => lang === 'ar' ? ar : en,
    toggleLanguage,
    lines,
    count: lines.reduce((sum, line) => sum + line.quantity, 0),
    total: lines.reduce((sum, line) => sum + line.price * line.quantity, 0),
    add,
    setQuantity,
    remove,
    clear,
    syncProducts,
  }), [lang, ready, toggleLanguage, lines, add, setQuantity, remove, clear, syncProducts]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const value = useContext(StoreContext);
  if (!value) throw new Error('StoreProvider is missing.');
  return value;
}

export function useCartProducts() {
  const { lines, syncProducts } = useStore();
  const productIds = lines.map((line) => line.productId).sort();
  const query = useListProducts(
    { productIds, limit: 100 },
    { query: { enabled: productIds.length > 0, refetchInterval: 30_000 } },
  );

  useEffect(() => {
    if (query.data) syncProducts(query.data.items);
  }, [query.data, syncProducts]);

  return query;
}

const fontFamilies = {
  ar: {
    regular: 'IBMPlexSansArabic_400Regular',
    medium: 'IBMPlexSansArabic_500Medium',
    semibold: 'IBMPlexSansArabic_600SemiBold',
    bold: 'IBMPlexSansArabic_700Bold',
  },
  en: {
    regular: 'ReadexPro_400Regular',
    medium: 'ReadexPro_500Medium',
    semibold: 'ReadexPro_600SemiBold',
    bold: 'ReadexPro_700Bold',
  },
} as const;

export function Txt({
  children,
  weight = 'regular',
  style,
  ...props
}: TextProps & { weight?: keyof typeof fontFamilies.ar; style?: TextStyle | TextStyle[] }) {
  const { lang, isAr } = useStore();
  const colors = useColors();
  return (
    <Text
      {...props}
      style={[
        { color: colors.foreground, fontFamily: fontFamilies[lang][weight], textAlign: isAr ? 'right' : 'left' },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
