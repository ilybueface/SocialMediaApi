import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/utils/cn";
import { ToastContext, type ToastInput } from "./toastContext";

interface Toast extends ToastInput {
  id: number;
}

const icons = { success: CheckCircle2, error: AlertCircle, info: Info };
const tones = { success: "text-emerald-500", error: "text-danger", info: "text-accent" };
const DURATION = 4500;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
  }, []);

  const show = useCallback(
    (toast: ToastInput) => {
      const id = nextId.current++;
      setToasts((current) => [...current.slice(-2), { ...toast, id }]);
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), DURATION),
      );
    },
    [dismiss],
  );

  useEffect(() => {
    const active = timers.current;
    return () => active.forEach((timer) => clearTimeout(timer));
  }, []);

  return (
    <ToastContext value={show}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 lg:bottom-6"
      >
        {toasts.map((toast) => {
          const tone = toast.tone ?? "info";
          const Icon = icons[tone];
          return (
            <div
              key={toast.id}
              role={tone === "error" ? "alert" : "status"}
              className="border-border bg-surface pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl border px-4 py-3 text-sm shadow-xl"
            >
              <Icon className={cn("h-5 w-5 shrink-0", tones[tone])} aria-hidden="true" />
              <p className="flex-1 font-medium">{toast.message}</p>
              {toast.action ? (
                <Link
                  to={toast.action.href}
                  onClick={() => dismiss(toast.id)}
                  className="text-accent font-semibold hover:underline"
                >
                  {toast.action.label}
                </Link>
              ) : null}
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                className="text-muted hover:bg-surface-2 hover:text-text rounded-full p-1"
                aria-label="Dismiss notification"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext>
  );
}
