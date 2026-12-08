import { createBrowserRouter, type RouteObject } from "react-router";
import { AppLayout } from "@/components/layout/AppLayout";
import { GuestRoute, ProtectedRoute } from "@/features/auth/ProtectedRoute";
import { FeedPage } from "@/features/feed/FeedPage";
import { RootLayout } from "./RootLayout";
import { RouteFallback } from "./RouteFallback";

export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    hydrateFallbackElement: <RouteFallback />,
    children: [
      {
        element: <GuestRoute />,
        children: [
          {
            path: "/login",
            lazy: () =>
              import("@/features/auth/LoginPage").then((m) => ({
                Component: m.LoginPage,
              })),
          },
          {
            path: "/register",
            lazy: () =>
              import("@/features/auth/RegisterPage").then((m) => ({
                Component: m.RegisterPage,
              })),
          },
        ],
      },
      {
        element: <ProtectedRoute />,
        children: [
          {
            element: <AppLayout />,
            children: [
              { path: "/", element: <FeedPage /> },
              {
                path: "/posts/:id",
                lazy: () =>
                  import("@/features/posts/PostDetailPage").then((m) => ({
                    Component: m.PostDetailPage,
                  })),
              },
              {
                path: "/users/:id",
                lazy: () =>
                  import("@/features/profile/ProfilePage").then((m) => ({
                    Component: m.ProfilePage,
                  })),
              },
              {
                path: "/people",
                lazy: () =>
                  import("@/features/users/PeoplePage").then((m) => ({
                    Component: m.PeoplePage,
                  })),
              },
              {
                path: "/notifications",
                lazy: () =>
                  import("@/features/notifications/NotificationsPage").then((m) => ({
                    Component: m.NotificationsPage,
                  })),
              },
              {
                path: "/favorites",
                lazy: () =>
                  import("@/features/favorites/FavoritesPage").then((m) => ({
                    Component: m.FavoritesPage,
                  })),
              },
              {
                path: "/settings",
                lazy: () =>
                  import("@/features/profile/SettingsPage").then((m) => ({
                    Component: m.SettingsPage,
                  })),
              },
              {
                path: "*",
                lazy: () =>
                  import("./NotFoundPage").then((m) => ({ Component: m.NotFoundPage })),
              },
            ],
          },
        ],
      },
    ],
  },
];

export function createRouter() {
  return createBrowserRouter(routes);
}
