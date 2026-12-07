import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "@/api/errors";

const NON_RETRYABLE = new Set([400, 401, 403, 404, 429]);

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) =>
          !(error instanceof ApiError && NON_RETRYABLE.has(error.status)) &&
          failureCount < 2,
      },
      mutations: { retry: false },
    },
  });
}
