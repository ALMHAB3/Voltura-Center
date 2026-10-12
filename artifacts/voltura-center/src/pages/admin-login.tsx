import { Redirect } from 'wouter';
import { useAuth } from '@/lib/supabase-auth';

/** No public admin entry: guests use the ordinary sign-in; the gate authorizes afterwards. */
export default function AdminLogin() {
  const { isLoaded, isSignedIn } = useAuth();
  if (!isLoaded) return <div className="flex min-h-[100dvh] items-center justify-center"><div className="skel h-16 w-64" /></div>;
  return <Redirect to={isSignedIn ? '/admin' : '/sign-in?next=admin'} />;
}
