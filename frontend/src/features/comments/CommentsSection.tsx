import { MessageCircle } from "lucide-react";
import { errorMessage } from "@/api/errors";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/States";
import { CommentForm } from "./CommentForm";
import { CommentItem } from "./CommentItem";
import { useComments } from "./hooks";

export function CommentsSection({ postId }: { postId: number }) {
  const comments = useComments(postId);

  return (
    <section aria-labelledby="comments-title" className="flex flex-col gap-4">
      <h2 id="comments-title" className="px-1 text-lg font-semibold">
        Comments
        {comments.data ? (
          <span className="text-muted ml-2 text-sm font-normal">
            {comments.data.length}
          </span>
        ) : null}
      </h2>

      <Card className="p-4">
        <CommentForm postId={postId} />
      </Card>

      {comments.isPending ? (
        <div
          className="flex flex-col gap-3"
          aria-busy="true"
          aria-label="Loading comments"
        >
          {[0, 1].map((key) => (
            <div key={key} className="flex gap-3 px-1">
              <Skeleton className="h-9 w-9 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3 w-28" />
                <Skeleton className="h-3 w-3/4" />
              </div>
            </div>
          ))}
        </div>
      ) : comments.isError ? (
        <ErrorState
          message={errorMessage(comments.error)}
          onRetry={() => void comments.refetch()}
        />
      ) : comments.data.length === 0 ? (
        <div className="text-muted flex flex-col items-center gap-2 py-8 text-center">
          <MessageCircle className="h-8 w-8" aria-hidden="true" />
          <p className="text-sm">No comments yet. Start the conversation!</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-1">
          {comments.data.map((comment) => (
            <CommentItem key={comment.id} comment={comment} postId={postId} />
          ))}
        </ul>
      )}
    </section>
  );
}
