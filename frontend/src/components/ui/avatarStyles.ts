export const avatarPalettes = [
  "from-violet-500 to-fuchsia-500",
  "from-sky-500 to-indigo-500",
  "from-emerald-500 to-teal-500",
  "from-amber-500 to-orange-500",
  "from-rose-500 to-pink-500",
] as const;

/** Picks a palette from the whole name, so one user always gets the same colors. */
export function avatarPalette(name: string): (typeof avatarPalettes)[number] {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  return avatarPalettes[hash % avatarPalettes.length] ?? avatarPalettes[0];
}

/** Up to two characters, counted as code points so emoji are not split. */
export function avatarInitials(name: string): string {
  return Array.from(name.trim()).slice(0, 2).join("").toUpperCase() || "?";
}
