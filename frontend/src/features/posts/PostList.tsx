import type { ReactNode } from "react";
import type { InfiniteData, UseInfiniteQueryResult } from "@tanstack/react-query";
import type { PostPage } from "@/api/types";
import { errorMessage } from "@/api/errors";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/States";
import { PostCard } from "./PostCard";
import { PostListSkeleton } from "./PostSkeleton";

interface PostListProps {
  query: UseInfiniteQueryResult<InfiniteData<PostPage>>;
  empty: ReactNode;
}

export function PostList({ query, empty }: PostListProps) {
  if (query.isPending) return <PostListSkeleton />;
  if (!query.data) {
    return (
      <ErrorState
        message={errorMessage(query.error)}
        onRetry={() => void query.refetch()}
      />
    );
  }

  const posts = query.data.pages.flatMap((page) => page.results);
  if (posts.length === 0) return <>{empty}</>;

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-4">
        {posts.map((post) => (
          <li key={post.id}>
            <PostCard post={post} />
          </li>
        ))}
      </ul>
      {query.hasNextPage ? (
        <Button
          variant="outline"
          className="self-center"
          loading={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          Load more
        </Button>
      ) : (
        <p className="text-muted py-4 text-center text-sm">You're all caught up ✨</p>
      )}
      {query.isFetchNextPageError ? (
        <p role="alert" className="text-danger text-center text-sm">
          {errorMessage(query.error)}
        </p>
      ) : null}
    </div>
  );
}
