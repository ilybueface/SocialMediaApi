import { Bookmark, Home, Settings, User, Users, type LucideIcon } from "lucide-react";

export interface NavItem {
  label: string;
  icon: LucideIcon;
  to: (userId: number) => string;
  end?: boolean;
}

export const navItems: NavItem[] = [
  { label: "Home", icon: Home, to: () => "/", end: true },
  { label: "People", icon: Users, to: () => "/people" },
  { label: "Saved", icon: Bookmark, to: () => "/favorites" },
  { label: "Profile", icon: User, to: (id) => `/users/${id}` },
  { label: "Settings", icon: Settings, to: () => "/settings" },
];
