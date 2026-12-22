import { QueryClient } from '@tanstack/react-query';

/**
 * Caches the screens' local-database reads. Data is local, so there's no
 * network retry; screens refresh by invalidation after every write.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity, gcTime: 5 * 60_000, networkMode: 'always' },
      mutations: { retry: false, networkMode: 'always' },
    },
  });
}
