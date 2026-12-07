import { cn } from "@/utils/cn";

const sizes = {
  xs: "h-7 w-7 text-[11px]",
  sm: "h-9 w-9 text-xs",
  md: "h-11 w-11 text-sm",
  lg: "h-16 w-16 text-lg",
  xl: "h-24 w-24 text-2xl sm:h-28 sm:w-28",
} as const;

const palettes = [
  "from-violet-500 to-fuchsia-500",
  "from-sky-500 to-indigo-500",
  "from-emerald-500 to-teal-500",
  "from-amber-500 to-orange-500",
  "from-rose-500 to-pink-500",
];

interface AvatarProps {
  src?: string | null;
  name: string;
  size?: keyof typeof sizes;
  className?: string;
}

export function Avatar({ src, name, size = "md", className }: AvatarProps) {
  const base = cn("shrink-0 rounded-full object-cover", sizes[size], className);
  if (src) return <img src={src} alt="" className={base} loading="lazy" />;

  const initials = name.slice(0, 2).toUpperCase();
  const palette = palettes[name.length % palettes.length];
  return (
    <span
      aria-hidden="true"
      className={cn(
        base,
        "inline-flex items-center justify-center bg-gradient-to-br font-bold text-white",
        palette,
      )}
    >
      {initials}
    </span>
  );
}
