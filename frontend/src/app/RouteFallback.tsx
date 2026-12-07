import { Spinner } from "@/components/ui/Spinner";

export function RouteFallback() {
  return (
    <div className="text-accent flex min-h-dvh items-center justify-center">
      <Spinner className="h-8 w-8" label="Loading" />
    </div>
  );
}
