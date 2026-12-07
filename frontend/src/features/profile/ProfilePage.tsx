import { Link, useParams } from "react-router";
import { CalendarDays, FileText, Settings, UserX } from "lucide-react";
import { ApiError, errorMessage } from "@/api/errors";
import { Avatar } from "@/components/ui/Avatar";
import { buttonStyles } from "@/components/ui/buttonStyles";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { useCurrentUser } from "@/features/auth/authContext";
import { PostList } from "@/features/posts/PostList";
import { useUserPosts } from "@/features/posts/hooks";
import { displayName } from "@/utils/displayName";
import { formatCount, formatDate } from "@/utils/formatDate";
import { FollowButton } from "./FollowButton";
import { useUser } from "./hooks";

export function ProfilePage() {
  const userId = Number(useParams().id);
  const me = useCurrentUser();
  const user = useUser(userId);
  const posts = useUserPosts(userId);
  const isMe = me.id === userId;

  if (user.isError) {
    return user.error instanceof ApiError && user.error.status === 404 ? (
      <EmptyState
        icon={UserX}
        title="User not found"
        description="This account doesn't exist."
      />
    ) : (
      <ErrorState
        message={errorMessage(user.error)}
        onRetry={() => void user.refetch()}
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <Card className="overflow-hidden">
        <div className="brand-gradient relative h-32 sm:h-40">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgb(255_255_255/0.25),transparent_50%)]" />
        </div>
        <div className="px-5 pb-5">
          <div className="relative -mt-12 flex items-end justify-between gap-3 sm:-mt-14">
            {user.data ? (
              <Avatar
                src={user.data.avatar}
                name={user.data.username}
                size="xl"
                className="ring-surface ring-4"
              />
            ) : (
              <Skeleton className="ring-surface h-24 w-24 rounded-full ring-4 sm:h-28 sm:w-28" />
            )}
            {user.data ? (
              isMe ? (
                <Link to="/settings" className={buttonStyles("outline")}>
                  <Settings className="h-4 w-4" aria-hidden="true" />
                  Edit profile
                </Link>
              ) : (
                <FollowButton user={user.data} />
              )
            ) : null}
          </div>

          {user.data ? (
            <div className="mt-4 space-y-3">
              <div>
                <h1 className="text-2xl font-bold tracking-tight">
                  {displayName(user.data)}
                </h1>
                <p className="text-muted">@{user.data.username}</p>
              </div>
              {user.data.bio ? (
                <p className="leading-relaxed break-words whitespace-pre-wrap">
                  {user.data.bio}
                </p>
              ) : null}
              {user.data.birth_date ? (
                <p className="text-muted flex items-center gap-1.5 text-sm">
                  <CalendarDays className="h-4 w-4" aria-hidden="true" />
                  Born {formatDate(user.data.birth_date)}
                </p>
              ) : null}
              <ul className="flex gap-6 text-sm">
                <li>
                  <strong>{formatCount(user.data.followers_count)}</strong>{" "}
                  <span className="text-muted">Followers</span>
                </li>
                <li>
                  <strong>{formatCount(user.data.following_count)}</strong>{" "}
                  <span className="text-muted">Following</span>
                </li>
              </ul>
            </div>
          ) : (
            <div className="mt-4 space-y-2">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-32" />
            </div>
          )}
        </div>
      </Card>

      <h2 className="px-1 text-lg font-semibold">Posts</h2>
      <PostList
        query={posts}
        empty={
          <EmptyState
            icon={FileText}
            title={isMe ? "You haven't posted yet" : "No posts yet"}
            description={isMe ? "Share your first moment with the world." : undefined}
          />
        }
      />
    </div>
  );
}
