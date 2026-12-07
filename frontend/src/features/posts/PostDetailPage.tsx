import { useNavigate, useParams } from "react-router";
import { ArrowLeft, FileQuestion } from "lucide-react";
import { ApiError, errorMessage } from "@/api/errors";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { Button } from "@/components/ui/Button";
import { CommentsSection } from "@/features/comments/CommentsSection";
import { PostCard } from "./PostCard";
import { PostSkeleton } from "./PostSkeleton";
import { usePost } from "./hooks";

export function PostDetailPage() {
  const { id } = useParams();
  const postId = Number(id);
  const navigate = useNavigate();
  const post = usePost(postId);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Go back"
          onClick={() => navigate(-1)}
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </Button>
        <h1 className="text-xl font-bold">Post</h1>
      </div>

      {post.isPending ? <PostSkeleton /> : null}
      {post.isError && post.error instanceof ApiError && post.error.status === 404 ? (
        <EmptyState
          icon={FileQuestion}
          title="This post doesn't exist"
          description="It may have been deleted by its author."
        />
      ) : post.isError ? (
        <ErrorState
          message={errorMessage(post.error)}
          onRetry={() => void post.refetch()}
        />
      ) : null}
      {post.data ? (
        <>
          <PostCard
            post={post.data}
            detailed
            onDeleted={() => navigate("/", { replace: true })}
          />
          <CommentsSection postId={post.data.id} />
        </>
      ) : null}
    </div>
  );
}
