import { useAuth } from '@/lib/supabase-auth';
import { useGetAdminMe, getGetAdminMeQueryKey } from '@workspace/api-client-react';

/**
 * Fresh, user-scoped server authorization. Cache is cleared on user switch by the
 * app-level invalidator; the userId check here hides stale data immediately.
 * An errored query is never treated as authorized, even if it held earlier data.
 */
export function useAdminIdentity() {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const me = useGetAdminMe({
    query: {
      queryKey: getGetAdminMeQueryKey(),
      enabled: !!isSignedIn,
      retry: false,
      staleTime: 0,
      gcTime: 0,
      refetchInterval: 15000,
      refetchOnMount: 'always',
    },
  });
  const identity = isLoaded && isSignedIn && me.isSuccess && me.data?.userId === userId ? me.data : null;
  return {
    identity,
    isLoading: !!isSignedIn && (me.isLoading || (!!me.data && !identity && !me.isError)),
    isError: me.isError,
    status: (me.error as { status?: number } | null)?.status ?? null,
    refetch: me.refetch,
  };
}

/** True only after a fresh successful server authorization for the current user. */
export function useIsAdmin(): boolean {
  return !!useAdminIdentity().identity;
}
