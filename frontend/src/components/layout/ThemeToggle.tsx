import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/theme/themeContext";

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const next = theme === "dark" ? "light" : "dark";
  const Icon = theme === "dark" ? Sun : Moon;

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Switch to ${next} theme`}
      className="text-muted hover:bg-surface-2 hover:text-text flex h-10 w-10 items-center justify-center rounded-full transition"
    >
      <Icon className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}
