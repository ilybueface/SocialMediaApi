import { Link } from "react-router";
import { Bell, CheckCheck, Heart, MessageCircle, UserPlus } from "lucide-react";
import { errorMessage } from "@/api/errors";
import type { Notification } from "@/api/types";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { cn } from "@/utils/cn";
import { displayName } from "@/utils/displayName";
import { formatRelative } from "@/utils/formatDate";
import { useMarkAllRead, useMarkRead, useNotifications, useUnreadCount } from "./hooks";

const verbs = {
  like: { icon: Heart, text: "liked your post", tint: "text-rose-500" },
  comment: { icon: MessageCircle, text: "commented on your post", tint: "text-sky-500" },
  follow: { icon: UserPlus, text: "started following you", tint: "text-accent" },
} as const;

function targetOf(notification: Notification): string {
  if (notification.post) return `/posts/${notification.post.id}`;
  return `/users/${notification.actor.id}`;
}

export function NotificationsPage() {
  const notifications = useNotifications();
  const unread = useUnreadCount();
  const markAllRead = useMarkAllRead();
  const hasUnread = (unread.data ?? 0) > 0;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Notifications</h1>
          <p className="text-muted mt-1">Likes, comments and new followers.</p>
        </div>
        {hasUnread ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => markAllRead.mutate(undefined)}
            disabled={markAllRead.isPending}
          >
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
            Mark all as read
          </Button>
        ) : null}
      </div>

      <NotificationList query={notifications} />
    </div>
  );
}

function NotificationList({ query }: { query: ReturnType<typeof useNotifications> }) {
  const markRead = useMarkRead();

  if (query.isPending) return <NotificationSkeleton />;
  if (!query.data) {
    return (
      <ErrorState
        message={errorMessage(query.error)}
        onRetry={() => void query.refetch()}
      />
    );
  }

  const items = query.data.pages.flatMap((page) => page.results);
  if (items.length === 0) {
    return (
      <EmptyState
        icon={Bell}
        title="No notifications yet"
        description="When someone likes, comments on your posts or follows you, you'll see it here."
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Card className="overflow-hidden">
        <ul className="divide-border divide-y">
          {items.map((notification) => (
            <li key={notification.id}>
              <NotificationItem
                notification={notification}
                onOpen={() => {
                  if (!notification.is_read) markRead.mutate(notification.id);
                }}
              />
            </li>
          ))}
        </ul>
      </Card>
      {query.hasNextPage ? (
        <Button
          variant="outline"
          className="self-center"
          loading={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          Load more
        </Button>
      ) : null}
      {query.isFetchNextPageError ? (
        <p role="alert" className="text-danger text-center text-sm">
          {errorMessage(query.error)}
        </p>
      ) : null}
    </div>
  );
}

interface NotificationItemProps {
  notification: Notification;
  onOpen: () => void;
}

function NotificationItem({ notification, onOpen }: NotificationItemProps) {
  const { actor, post, comment, is_read } = notification;
  const verb = verbs[notification.verb];
  const Icon = verb.icon;
  const preview = notification.verb === "comment" ? comment?.text : post?.text;

  return (
    <Link
      to={targetOf(notification)}
      onClick={onOpen}
      className={cn(
        "hover:bg-surface-2 flex gap-3 px-4 py-3.5 transition",
        !is_read && "bg-accent-soft/40",
      )}
    >
      <span className="relative shrink-0">
        <Avatar src={actor.avatar} name={actor.username} />
        <span className="bg-surface absolute -right-1 -bottom-1 flex h-5 w-5 items-center justify-center rounded-full">
          <Icon className={cn("h-3.5 w-3.5", verb.tint)} aria-hidden="true" />
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px]">
          <span className="font-semibold">{displayName(actor)}</span> {verb.text}
        </span>
        {preview ? (
          <span className="text-muted mt-0.5 block truncate text-sm">
            {notification.verb === "comment" ? `“${preview}”` : preview}
          </span>
        ) : null}
        <time
          dateTime={notification.created_at}
          className="text-muted mt-1 block text-xs"
        >
          {formatRelative(notification.created_at)}
        </time>
      </span>
      {!is_read ? (
        <span className="mt-2 flex shrink-0 items-start">
          <span className="bg-accent block h-2.5 w-2.5 rounded-full" aria-hidden="true" />
          <span className="sr-only">Unread</span>
        </span>
      ) : null}
    </Link>
  );
}

function NotificationSkeleton() {
  return (
    <Card
      role="status"
      aria-label="Loading notifications"
      className="divide-border flex flex-col divide-y"
    >
      {[0, 1, 2].map((key) => (
        <div key={key} className="flex gap-3 px-4 py-3.5">
          <Skeleton className="h-11 w-11 rounded-full" />
          <div className="flex flex-1 flex-col gap-2 pt-1">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/4" />
          </div>
        </div>
      ))}
    </Card>
  );
}
