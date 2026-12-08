import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { revokeSession, setUnauthorizedHandler } from "@/api/client";
import { authApi, usersApi } from "@/api/endpoints";
import { queryKeys } from "@/api/queryKeys";
import { tokenStorage } from "@/api/tokenStorage";
import { AuthContext, type AuthContextValue, type AuthStatus } from "./authContext";

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [hasSession, setHasSession] = useState(tokenStorage.hasSession);

  const me = useQuery({
    queryKey: queryKeys.me,
    queryFn: ({ signal }) => usersApi.me(signal),
    enabled: hasSession,
    staleTime: 5 * 60_000,
  });

  const logout = useCallback(() => {
    revokeSession();
    tokenStorage.clear();
    setHasSession(false);
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    setUnauthorizedHandler(logout);
  }, [logout]);

  const login = useCallback(
    async (username: string, password: string) => {
      const tokens = await authApi.login(username, password);
      tokenStorage.setTokens(tokens.access, tokens.refresh);
      await queryClient.fetchQuery({
        queryKey: queryKeys.me,
        queryFn: () => usersApi.me(),
      });
      setHasSession(true);
    },
    [queryClient],
  );

  const register = useCallback(
    async (username: string, password: string) => {
      await authApi.register(username, password);
      await login(username, password);
    },
    [login],
  );

  const { data: user, isPending, isError, refetch } = me;
  const status: AuthStatus = !hasSession
    ? "anonymous"
    : user
      ? "authenticated"
      : isError
        ? "error"
        : isPending
          ? "loading"
          : "anonymous";

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user: user ?? null,
      login,
      register,
      logout,
      retry: () => void refetch(),
    }),
    [status, user, login, register, logout, refetch],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
