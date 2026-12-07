import type { InfiniteData, QueryClient, QueryKey } from "@tanstack/react-query";
import { queryKeys } from "@/api/queryKeys";
import type { Favorite, Post, PostPage } from "@/api/types";

type Snapshot = [QueryKey, unknown][];

function mapPages(
  data: InfiniteData<PostPage> | undefined,
  map: (posts: Post[]) => Post[],
): InfiniteData<PostPage> | undefined {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({ ...page, results: map(page.results) })),
  };
}

export async function snapshotPost(
  queryClient: QueryClient,
  postId: number,
): Promise<Snapshot> {
  const filters: { queryKey: QueryKey }[] = [
    { queryKey: queryKeys.posts },
    { queryKey: queryKeys.post(postId) },
    { queryKey: queryKeys.favorites },
  ];
  await Promise.all(filters.map((filter) => queryClient.cancelQueries(filter)));
  return filters.flatMap((filter) => queryClient.getQueriesData(filter));
}

export function restoreSnapshot(queryClient: QueryClient, snapshot: Snapshot): void {
  for (const [key, data] of snapshot) queryClient.setQueryData(key, data);
}

export function updatePost(
  queryClient: QueryClient,
  postId: number,
  update: (post: Post) => Post,
): void {
  const apply = (post: Post) => (post.id === postId ? update(post) : post);
  queryClient.setQueriesData<InfiniteData<PostPage>>(
    { queryKey: queryKeys.posts },
    (data) => mapPages(data, (posts) => posts.map(apply)),
  );
  queryClient.setQueryData<Post>(queryKeys.post(postId), (post) => post && update(post));
  queryClient.setQueryData<Favorite[]>(queryKeys.favorites, (favorites) =>
    favorites?.map((favorite) => ({ ...favorite, post: apply(favorite.post) })),
  );
}

export function removePost(queryClient: QueryClient, postId: number): void {
  queryClient.setQueriesData<InfiniteData<PostPage>>(
    { queryKey: queryKeys.posts },
    (data) => mapPages(data, (posts) => posts.filter((post) => post.id !== postId)),
  );
  queryClient.setQueryData<Favorite[]>(queryKeys.favorites, (favorites) =>
    favorites?.filter((favorite) => favorite.post.id !== postId),
  );
  queryClient.removeQueries({ queryKey: queryKeys.post(postId) });
}
