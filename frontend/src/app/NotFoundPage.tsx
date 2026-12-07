import { Link } from "react-router";
import { Compass } from "lucide-react";
import { buttonStyles } from "@/components/ui/buttonStyles";

export function NotFoundPage() {
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-4 text-center">
      <span className="bg-accent-soft text-accent flex h-16 w-16 items-center justify-center rounded-3xl">
        <Compass className="h-8 w-8" aria-hidden="true" />
      </span>
      <h1 className="text-3xl font-bold tracking-tight">Page not found</h1>
      <p className="text-muted max-w-sm">
        The page you're looking for doesn't exist or was moved.
      </p>
      <Link to="/" className={buttonStyles()}>
        Back home
      </Link>
    </div>
  );
}
