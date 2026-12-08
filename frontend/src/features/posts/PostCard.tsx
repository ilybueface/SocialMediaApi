import { memo, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { Pencil, Trash2 } from "lucide-react";
import type { Post } from "@/api/types";
import { Avatar } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { useCurrentUser } from "@/features/auth/authContext";
import { cn } from "@/utils/cn";
import { displayName } from "@/utils/displayName";
import { formatDate, formatRelative } from "@/utils/formatDate";
import { DeletePostDialog } from "./DeletePostDialog";
import { EditPostDialog } from "./EditPostDialog";
import { PostActions } from "./PostActions";

interface PostCardProps {
  post: Post;
  detailed?: boolean;
  onDeleted?: () => void;
}

/**
 * Memoized: cache updates keep untouched posts referentially equal, so liking
 * one post re-renders only that card instead of the whole feed.
 */
export const PostCard = memo(function PostCard({
  post,
  detailed = false,
  onDeleted,
}: PostCardProps) {
  const me = useCurrentUser();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const isOwner = post.author.id === me.id;
  const name = displayName(post.author);

  return (
    <Card className="hover:border-accent/30 overflow-hidden transition">
      <article aria-label={`Post by ${name}`}>
        <header className="flex items-center gap-3 px-4 pt-4 sm:px-5">
          <Link to={`/users/${post.author.id}`} className="rounded-full">
            <Avatar src={post.author.avatar} name={post.author.username} />
          </Link>
          <div className="min-w-0 flex-1">
            <Link
              to={`/users/${post.author.id}`}
              className="block truncate font-semibold hover:underline"
            >
              {name}
            </Link>
            <p className="text-muted truncate text-sm">
              @{post.author.username} ·{" "}
              <Link to={`/posts/${post.id}`} className="hover:underline">
                <time dateTime={post.posted_time} title={formatDate(post.posted_time)}>
                  {formatRelative(post.posted_time)}
                </time>
              </Link>
            </p>
          </div>
          {isOwner ? (
            <div className="flex">
              <IconButton label="Edit post" onClick={() => setEditing(true)}>
                <Pencil className="h-4 w-4" aria-hidden="true" />
              </IconButton>
              <IconButton label="Delete post" danger onClick={() => setDeleting(true)}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </IconButton>
            </div>
          ) : null}
        </header>

        {post.text ? (
          <p
            className={cn(
              "px-4 pt-3 leading-relaxed break-words whitespace-pre-wrap sm:px-5",
              detailed ? "text-lg" : "line-clamp-[12] text-[15px]",
            )}
          >
            {post.text}
          </p>
        ) : null}

        {post.image ? (
          <Link
            to={`/posts/${post.id}`}
            className="mt-3 block px-4 sm:px-5"
            tabIndex={-1}
          >
            <img
              src={post.image}
              alt={
                post.text
                  ? `Image attached to: ${post.text.slice(0, 80)}`
                  : `Image by ${name}`
              }
              loading="lazy"
              className={cn(
                "border-border bg-surface-2 w-full rounded-2xl border object-cover",
                detailed ? "max-h-[720px] object-contain" : "max-h-[520px]",
              )}
            />
          </Link>
        ) : null}

        <PostActions post={post} />
      </article>

      <EditPostDialog post={post} open={editing} onClose={() => setEditing(false)} />
      <DeletePostDialog
        postId={post.id}
        open={deleting}
        onClose={() => setDeleting(false)}
        onDeleted={onDeleted}
      />
    </Card>
  );
});

interface IconButtonProps {
  label: string;
  onClick: () => void;
  danger?: boolean;
  children: ReactNode;
}

function IconButton({ label, onClick, danger, children }: IconButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "text-muted flex h-9 w-9 items-center justify-center rounded-full transition",
        danger
          ? "hover:bg-danger-soft hover:text-danger"
          : "hover:bg-surface-2 hover:text-text",
      )}
    >
      {children}
    </button>
  );
}
