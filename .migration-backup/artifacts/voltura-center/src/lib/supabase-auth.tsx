import { createClient, type Session, type User } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { setAuthTokenGetter } from '@workspace/api-client-react';

let browserClient: ReturnType<typeof createClient> | undefined;

export function getSupabaseBrowserClient() {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !publishableKey) {
    throw new Error('VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY must be configured.');
  }
  browserClient ??= createClient(url, publishableKey);
  return browserClient;
}

type AuthValue = {
  isLoaded: boolean;
  isSignedIn: boolean;
  userId: string | null;
  user: User | null;
  signOut: (options?: { redirectUrl?: string }) => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function SupabaseAuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const tokenRef = useRef<string | null>(null);

  useEffect(() => {
    const client = getSupabaseBrowserClient();
    setAuthTokenGetter(() => tokenRef.current);

    const { data: { subscription } } = client.auth.onAuthStateChange((_event, nextSession) => {
      tokenRef.current = nextSession?.access_token ?? null;
      setSession(nextSession);
      setIsLoaded(true);
    });

    void client.auth.getSession().then(({ data, error }) => {
      const nextSession = error ? null : data.session;
      tokenRef.current = nextSession?.access_token ?? null;
      setSession(nextSession);
      setIsLoaded(true);
    });

    return () => {
      subscription.unsubscribe();
      setAuthTokenGetter(null);
    };
  }, []);

  const value: AuthValue = {
    isLoaded,
    isSignedIn: !!session?.user,
    userId: session?.user.id ?? null,
    user: session?.user ?? null,
    async signOut(options) {
      await getSupabaseBrowserClient().auth.signOut({ scope: 'local' });
      if (options?.redirectUrl) window.location.assign(options.redirectUrl);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within SupabaseAuthProvider.');
  return value;
}

export function useUser(): { user: User | null } {
  return { user: useAuth().user };
}
