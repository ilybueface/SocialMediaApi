import { Link } from "react-router";
import { Trash2 } from "lucide-react";
import type { Comment } from "@/api/types";
import { errorMessage } from "@/api/errors";
import { Avatar } from "@/components/ui/Avatar";
import { useToast } from "@/components/toast/toastContext";
import { useCurrentUser } from "@/features/auth/authContext";
import { displayName } from "@/utils/displayName";
import { formatDate, formatRelative } from "@/utils/formatDate";
import { useDeleteComment } from "./hooks";

export function CommentItem({ comment, postId }: { comment: Comment; postId: number }) {
  const me = useCurrentUser();
  const remove = useDeleteComment(postId);
  const toast = useToast();
  const isOwner = comment.user === me.id;

  return (
    <li className="group hover:bg-surface flex gap-3 rounded-2xl px-2 py-3 transition">
      <Link to={`/users/${comment.author.id}`} className="h-fit rounded-full">
        <Avatar src={comment.author.avatar} name={comment.author.username} size="sm" />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
          <Link
            to={`/users/${comment.author.id}`}
            className="font-semibold hover:underline"
          >
            {displayName(comment.author)}
          </Link>
          <time
            dateTime={comment.created_at}
            title={formatDate(comment.created_at)}
            className="text-muted text-xs"
          >
            {formatRelative(comment.created_at)}
          </time>
        </p>
        <p className="mt-0.5 text-sm leading-relaxed break-words whitespace-pre-wrap">
          {comment.text}
        </p>
      </div>
      {isOwner ? (
        <button
          type="button"
          aria-label="Delete comment"
          disabled={remove.isPending}
          onClick={() =>
            remove.mutate(comment.id, {
              onError: (error) => toast({ tone: "error", message: errorMessage(error) }),
            })
          }
          className="text-muted hover:bg-danger-soft hover:text-danger h-8 w-8 shrink-0 rounded-full opacity-100 transition focus:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
        >
          <Trash2 className="mx-auto h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </li>
  );
}
