import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { favoritesApi, postsApi } from "@/api/endpoints";
import { errorMessage } from "@/api/errors";
import { queryKeys } from "@/api/queryKeys";
import type { Post, PostPage } from "@/api/types";
import { useToast } from "@/components/toast/toastContext";
import { removePost, restoreSnapshot, snapshotPost, updatePost } from "./postCache";

export type FeedOrdering = "-posted_time" | "-likes_count";

function nextPage(last: PostPage, all: PostPage[]): number | undefined {
  return last.next ? all.length + 1 : undefined;
}

export function useFeed(ordering: FeedOrdering) {
  return useInfiniteQuery({
    queryKey: queryKeys.feed(ordering),
    queryFn: ({ pageParam, signal }) =>
      postsApi.list({ page: pageParam, ordering }, signal),
    initialPageParam: 1,
    getNextPageParam: nextPage,
  });
}

export function useUserPosts(userId: number) {
  return useInfiniteQuery({
    queryKey: queryKeys.userPosts(userId),
    queryFn: ({ pageParam, signal }) =>
      postsApi.list({ page: pageParam, author: userId }, signal),
    initialPageParam: 1,
    getNextPageParam: nextPage,
  });
}

export function usePost(id: number) {
  return useQuery({
    queryKey: queryKeys.post(id),
    queryFn: ({ signal }) => postsApi.get(id, signal),
  });
}

export function useLikePost() {
  const queryClient = useQueryClient();
  const toast = useToast();

  return useMutation({
    mutationFn: (post: Post) =>
      post.is_liked ? postsApi.unlike(post.id) : postsApi.like(post.id),
    onMutate: async (post) => {
      const snapshot = await snapshotPost(queryClient, post.id);
      updatePost(queryClient, post.id, (current) => ({
        ...current,
        is_liked: !post.is_liked,
        likes_count: current.likes_count + (post.is_liked ? -1 : 1),
      }));
      return { snapshot };
    },
    onError: (error, _post, context) => {
      if (context) restoreSnapshot(queryClient, context.snapshot);
      toast({ tone: "error", message: errorMessage(error) });
    },
  });
}

export function useToggleFavorite() {
  const queryClient = useQueryClient();
  const toast = useToast();

  return useMutation({
    mutationFn: async (post: Post) => {
      if (post.favorite_id !== null) {
        await favoritesApi.remove(post.favorite_id);
        return null;
      }
      const favorite = await favoritesApi.add(post.id);
      return favorite.id;
    },
    onMutate: async (post) => {
      const snapshot = await snapshotPost(queryClient, post.id);
      const saved = post.favorite_id === null;
      updatePost(queryClient, post.id, (current) => ({
        ...current,
        favorite_id: saved ? -1 : null,
      }));
      return { snapshot, saved };
    },
    onSuccess: (favoriteId, post, context) => {
      updatePost(queryClient, post.id, (current) => ({
        ...current,
        favorite_id: favoriteId,
      }));
      toast({
        tone: "success",
        message: context.saved ? "Saved to your collection" : "Removed from saved",
        action: context.saved ? { label: "View", href: "/favorites" } : undefined,
      });
    },
    onError: (error, _post, context) => {
      if (context) restoreSnapshot(queryClient, context.snapshot);
      toast({ tone: "error", message: errorMessage(error) });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.favorites }),
  });
}

export function useCreatePost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ text, image }: { text: string; image: File | null }) =>
      postsApi.create(text, image),
    onSuccess: (post) =>
      queryClient.invalidateQueries({ queryKey: queryKeys.userPosts(post.author.id) }),
  });
}

export function useUpdatePost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, text }: { id: number; text: string }) => postsApi.update(id, text),
    onSuccess: (post) =>
      updatePost(queryClient, post.id, (current) => ({ ...current, text: post.text })),
  });
}

export function useDeletePost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => postsApi.remove(id),
    onSuccess: (_data, id) => removePost(queryClient, id),
  });
}
