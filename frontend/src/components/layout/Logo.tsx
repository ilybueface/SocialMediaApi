import { Link } from "react-router";
import { cn } from "@/utils/cn";

export function Logo({
  inverted = false,
  compact = false,
}: {
  inverted?: boolean;
  compact?: boolean;
}) {
  return (
    <Link
      to="/"
      className="relative inline-flex items-center gap-2.5 rounded-xl"
      aria-label="Pulse home"
    >
      <span
        className={cn(
          "flex h-9 w-9 items-center justify-center rounded-xl",
          inverted
            ? "bg-white/20 backdrop-blur"
            : "brand-gradient shadow-lg shadow-violet-500/30",
        )}
      >
        <svg viewBox="0 0 32 32" className="h-6 w-6" aria-hidden="true">
          <path
            d="M5 17h5l3-7 4 13 3-6h7"
            fill="none"
            stroke="#fff"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      {compact ? null : (
        <span
          className={cn(
            "text-xl font-extrabold tracking-tight",
            inverted ? "text-white" : "brand-text",
          )}
        >
          Pulse
        </span>
      )}
    </Link>
  );
}
