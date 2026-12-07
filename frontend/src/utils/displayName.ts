interface Named {
  username: string;
  first_name?: string;
  last_name?: string;
}

export function displayName(user: Named): string {
  const full = [user.first_name, user.last_name].filter(Boolean).join(" ").trim();
  return full || user.username;
}
