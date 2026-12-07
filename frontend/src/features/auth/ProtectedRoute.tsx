import { Navigate, Outlet, useLocation, type Location } from "react-router";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { useAuth } from "./authContext";

export function ProtectedRoute() {
  const { status, retry, logout } = useAuth();
  const location = useLocation();

  if (status === "anonymous") {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (status === "error") {
    return (
      <div
        role="alert"
        className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center"
      >
        <p className="font-semibold">We couldn't load your account.</p>
        <div className="flex gap-2">
          <Button onClick={retry}>Try again</Button>
          <Button variant="outline" onClick={logout}>
            Sign out
          </Button>
        </div>
      </div>
    );
  }

  if (status === "loading") {
    return (
      <div className="text-accent flex min-h-dvh items-center justify-center">
        <Spinner className="h-8 w-8" label="Loading your account" />
      </div>
    );
  }

  return <Outlet />;
}

function redirectTarget(state: unknown): string {
  const from = (state as { from?: Location } | null)?.from;
  return from ? `${from.pathname}${from.search}` : "/";
}

export function GuestRoute() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === "authenticated") {
    return <Navigate to={redirectTarget(location.state)} replace />;
  }
  return <Outlet />;
}
