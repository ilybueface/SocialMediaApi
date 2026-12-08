import {
  Bell,
  Bookmark,
  Home,
  Settings,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  icon: LucideIcon;
  to: (userId: number) => string;
  end?: boolean;
  /** Show the unread notifications badge on this item. */
  unreadBadge?: boolean;
  /** Include in the mobile bottom bar. */
  mobile?: boolean;
}

export const navItems: NavItem[] = [
  { label: "Home", icon: Home, to: () => "/", end: true, mobile: true },
  { label: "People", icon: Users, to: () => "/people", mobile: true },
  { label: "Notifications", icon: Bell, to: () => "/notifications", unreadBadge: true },
  { label: "Saved", icon: Bookmark, to: () => "/favorites", mobile: true },
  { label: "Profile", icon: User, to: (id) => `/users/${id}`, mobile: true },
  { label: "Settings", icon: Settings, to: () => "/settings" },
];
