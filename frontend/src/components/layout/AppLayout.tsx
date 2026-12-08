import { useState } from "react";
import { NavLink, Outlet } from "react-router";
import { Bell, LogOut, Plus } from "lucide-react";
import { useAuth, useCurrentUser } from "@/features/auth/authContext";
import { UnreadBadge } from "@/features/notifications/UnreadBadge";
import { PostComposerDialog } from "@/features/posts/PostComposerDialog";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { cn } from "@/utils/cn";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import { navItems } from "./navItems";
import { SearchAside } from "./SearchAside";

const mobileItems = navItems.filter((item) => item.mobile);

export function AppLayout() {
  const user = useCurrentUser();
  const { logout } = useAuth();
  const [composerOpen, setComposerOpen] = useState(false);
  const openComposer = () => setComposerOpen(true);

  return (
    <div className="mx-auto flex min-h-dvh max-w-7xl">
      <a
        href="#main"
        className="bg-surface sr-only z-50 rounded-lg px-4 py-2 focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      <aside className="border-border sticky top-0 hidden h-dvh w-20 shrink-0 flex-col justify-between border-r px-3 py-6 md:flex xl:w-72 xl:px-6">
        <div className="flex flex-col gap-8">
          <div className="flex justify-center xl:justify-start">
            <span className="xl:hidden">
              <Logo compact />
            </span>
            <span className="hidden xl:inline">
              <Logo />
            </span>
          </div>
          <nav aria-label="Main" className="flex flex-col gap-1">
            {navItems.map(({ label, icon: Icon, to, end, unreadBadge }) => (
              <NavLink
                key={label}
                to={to(user.id)}
                end={end}
                className={({ isActive }) =>
                  cn(
                    "flex items-center justify-center gap-4 rounded-2xl px-3 py-3 text-[15px] font-medium transition xl:justify-start",
                    isActive
                      ? "bg-accent-soft text-accent"
                      : "text-muted hover:bg-surface-2 hover:text-text",
                  )
                }
              >
                <span className="relative">
                  <Icon className="h-6 w-6 shrink-0" aria-hidden="true" />
                  {unreadBadge ? (
                    <UnreadBadge className="absolute -top-1.5 -right-2" />
                  ) : null}
                </span>
                <span className="hidden xl:inline">{label}</span>
              </NavLink>
            ))}
          </nav>
          <Button
            size="lg"
            onClick={openComposer}
            aria-label="New post"
            className="xl:w-full"
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
            <span className="hidden xl:inline">New post</span>
          </Button>
        </div>

        <div className="flex flex-col items-center gap-2 xl:flex-row xl:items-center xl:justify-between">
          <NavLink
            to={`/users/${user.id}`}
            className="hover:bg-surface-2 flex min-w-0 items-center gap-3 rounded-2xl p-1.5 transition"
          >
            <Avatar src={user.avatar} name={user.username} size="sm" />
            <span className="hidden min-w-0 xl:block">
              <span className="block truncate text-sm font-semibold">
                {user.first_name || user.username}
              </span>
              <span className="text-muted block truncate text-xs">@{user.username}</span>
            </span>
          </NavLink>
          <div className="flex flex-col items-center xl:flex-row">
            <ThemeToggle />
            <button
              type="button"
              onClick={logout}
              aria-label="Sign out"
              className="text-muted hover:bg-danger-soft hover:text-danger flex h-10 w-10 items-center justify-center rounded-full transition"
            >
              <LogOut className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-border bg-bg/80 sticky top-0 z-30 flex items-center justify-between border-b px-4 py-3 backdrop-blur-xl md:hidden">
          <Logo />
          <div className="flex items-center">
            <NavLink
              to="/notifications"
              aria-label="Notifications"
              className={({ isActive }) =>
                cn(
                  "relative flex h-10 w-10 items-center justify-center rounded-full",
                  isActive ? "text-accent" : "text-muted hover:text-text",
                )
              }
            >
              <Bell className="h-5 w-5" aria-hidden="true" />
              <UnreadBadge className="absolute top-0.5 right-0" />
            </NavLink>
            <ThemeToggle />
            <button
              type="button"
              onClick={logout}
              aria-label="Sign out"
              className="text-muted hover:text-danger flex h-10 w-10 items-center justify-center rounded-full"
            >
              <LogOut className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="flex flex-1 justify-center gap-8 px-3 pt-4 pb-28 sm:px-6 md:pt-8 md:pb-12">
          <main id="main" className="w-full max-w-[640px] min-w-0">
            <Outlet context={{ openComposer }} />
          </main>
          <SearchAside />
        </div>
      </div>

      <nav
        aria-label="Main"
        className="border-border bg-surface/90 fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-xl md:hidden"
      >
        {mobileItems.slice(0, 2).map(({ label, icon: Icon, to, end }) => (
          <MobileLink key={label} label={label} to={to(user.id)} end={end} icon={Icon} />
        ))}
        <button
          type="button"
          onClick={openComposer}
          aria-label="New post"
          className="brand-gradient flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-lg shadow-violet-500/40"
        >
          <Plus className="h-6 w-6" aria-hidden="true" />
        </button>
        {mobileItems.slice(2, 4).map(({ label, icon: Icon, to, end }) => (
          <MobileLink key={label} label={label} to={to(user.id)} end={end} icon={Icon} />
        ))}
      </nav>

      <PostComposerDialog open={composerOpen} onClose={() => setComposerOpen(false)} />
    </div>
  );
}

interface MobileLinkProps {
  label: string;
  to: string;
  end?: boolean;
  icon: (typeof navItems)[number]["icon"];
}

function MobileLink({ label, to, end, icon: Icon }: MobileLinkProps) {
  return (
    <NavLink
      to={to}
      end={end}
      aria-label={label}
      className={({ isActive }) =>
        cn(
          "flex h-12 w-12 items-center justify-center rounded-2xl transition",
          isActive ? "text-accent" : "text-muted",
        )
      }
    >
      <Icon className="h-6 w-6" aria-hidden="true" />
    </NavLink>
  );
}
