import { useQuery } from "@tanstack/react-query";
import { Bookmark } from "lucide-react";
import { favoritesApi } from "@/api/endpoints";
import { errorMessage } from "@/api/errors";
import { queryKeys } from "@/api/queryKeys";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { PostCard } from "@/features/posts/PostCard";
import { PostListSkeleton } from "@/features/posts/PostSkeleton";

export function FavoritesPage() {
  const favorites = useQuery({
    queryKey: queryKeys.favorites,
    queryFn: ({ signal }) => favoritesApi.list(signal),
  });

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Saved</h1>
        <p className="text-muted mt-1">Posts you bookmarked, only visible to you.</p>
      </div>

      {favorites.isPending ? (
        <PostListSkeleton count={2} />
      ) : favorites.isError ? (
        <ErrorState
          message={errorMessage(favorites.error)}
          onRetry={() => void favorites.refetch()}
        />
      ) : favorites.data.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title="Nothing saved yet"
          description="Tap the bookmark on any post to keep it here."
        />
      ) : (
        <ul className="flex flex-col gap-4">
          {[...favorites.data]
            .sort((a, b) => b.added_at.localeCompare(a.added_at))
            .map((favorite) => (
              <li key={favorite.id}>
                <PostCard post={{ ...favorite.post, favorite_id: favorite.id }} />
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}
