import { useState } from "react";
import { cn } from "@/utils/cn";
import { avatarInitials, avatarPalette } from "./avatarStyles";

const sizes = {
  xs: "h-7 w-7 text-[11px]",
  sm: "h-9 w-9 text-xs",
  md: "h-11 w-11 text-sm",
  lg: "h-16 w-16 text-lg",
  xl: "h-24 w-24 text-2xl sm:h-28 sm:w-28",
} as const;

export type AvatarSize = keyof typeof sizes;

interface AvatarProps {
  src?: string | null;
  name: string;
  size?: AvatarSize;
  className?: string;
}

/**
 * Decorative user picture: callers always show the name next to it, so it is
 * hidden from assistive technology. Falls back to initials when there is no
 * image or it fails to load.
 */
export function Avatar({ src, name, size = "md", className }: AvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const base = cn("shrink-0 rounded-full object-cover", sizes[size], className);

  if (src && src !== failedSrc) {
    return (
      <img
        src={src}
        alt=""
        className={base}
        loading="lazy"
        decoding="async"
        onError={() => setFailedSrc(src)}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        base,
        "inline-flex items-center justify-center bg-gradient-to-br font-bold text-white",
        avatarPalette(name),
      )}
    >
      {avatarInitials(name)}
    </span>
  );
}
