import type { ReactNode } from "react";
import { AlertTriangle, type LucideIcon } from "lucide-react";
import { Button } from "./Button";
import { Card } from "./Card";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <Card className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <span className="bg-accent-soft text-accent flex h-14 w-14 items-center justify-center rounded-2xl">
        <Icon className="h-7 w-7" aria-hidden="true" />
      </span>
      <h2 className="text-lg font-semibold">{title}</h2>
      {description ? <p className="text-muted max-w-sm text-sm">{description}</p> : null}
      {action}
    </Card>
  );
}

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <Card
      role="alert"
      className="flex flex-col items-center gap-3 px-6 py-10 text-center"
    >
      <span className="bg-danger-soft text-danger flex h-12 w-12 items-center justify-center rounded-2xl">
        <AlertTriangle className="h-6 w-6" aria-hidden="true" />
      </span>
      <p className="font-medium">Something went wrong</p>
      <p className="text-muted max-w-sm text-sm">{message}</p>
      {onRetry ? (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </Card>
  );
}
