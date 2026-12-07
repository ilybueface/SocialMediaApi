import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { commentsApi } from "@/api/endpoints";
import { queryKeys } from "@/api/queryKeys";
import type { Comment } from "@/api/types";
import { updatePost } from "@/features/posts/postCache";

export function useComments(postId: number) {
  return useQuery({
    queryKey: queryKeys.comments(postId),
    queryFn: ({ signal }) => commentsApi.list(postId, signal),
  });
}

export function useAddComment(postId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (text: string) => commentsApi.create(postId, text),
    onSuccess: (comment) => {
      queryClient.setQueryData<Comment[]>(queryKeys.comments(postId), (comments) =>
        comments ? [...comments, comment] : [comment],
      );
      updatePost(queryClient, postId, (post) => ({
        ...post,
        comments_count: post.comments_count + 1,
      }));
    },
  });
}

export function useDeleteComment(postId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (commentId: number) => commentsApi.remove(commentId),
    onSuccess: (_data, commentId) => {
      queryClient.setQueryData<Comment[]>(queryKeys.comments(postId), (comments) =>
        comments?.filter((comment) => comment.id !== commentId),
      );
      updatePost(queryClient, postId, (post) => ({
        ...post,
        comments_count: Math.max(0, post.comments_count - 1),
      }));
    },
  });
}
