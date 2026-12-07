import { render } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider } from "react-router";
import { tokenStorage } from "@/api/tokenStorage";
import { createQueryClient } from "@/app/queryClient";
import { routes } from "@/app/router";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { ThemeProvider } from "@/theme/ThemeProvider";

export function signIn() {
  tokenStorage.setTokens("access-token", "refresh-token");
}

export function renderApp(path: string) {
  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({ queries: { retry: false, staleTime: Infinity } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });

  return {
    router,
    ...render(
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <RouterProvider router={router} />
          </AuthProvider>
        </QueryClientProvider>
      </ThemeProvider>,
    ),
  };
}
