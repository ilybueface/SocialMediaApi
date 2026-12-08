import { cn } from "@/utils/cn";
import { useUnreadCount } from "./hooks";

export function UnreadBadge({ className }: { className?: string }) {
  const { data: count = 0 } = useUnreadCount();
  if (count <= 0) return null;

  return (
    <span
      className={cn(
        "bg-danger ring-bg flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] leading-none font-bold text-white ring-2",
        className,
      )}
    >
      <span aria-hidden="true">{count > 99 ? "99+" : count}</span>
      <span className="sr-only">{`, ${count} unread`}</span>
    </span>
  );
}
