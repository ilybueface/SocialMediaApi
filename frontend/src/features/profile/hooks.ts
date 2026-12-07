import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usersApi, type ProfileUpdate } from "@/api/endpoints";
import { errorMessage } from "@/api/errors";
import { queryKeys } from "@/api/queryKeys";
import type { User } from "@/api/types";
import { useToast } from "@/components/toast/toastContext";

export function useUser(id: number) {
  return useQuery({
    queryKey: queryKeys.user(id),
    queryFn: ({ signal }) => usersApi.get(id, signal),
  });
}

export function useFollow() {
  const queryClient = useQueryClient();
  const toast = useToast();

  return useMutation({
    mutationFn: (user: User) =>
      user.is_followed ? usersApi.unfollow(user.id) : usersApi.follow(user.id),
    onMutate: async (user) => {
      const key = queryKeys.user(user.id);
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<User>(key);
      const delta = user.is_followed ? -1 : 1;
      queryClient.setQueryData<User>(
        key,
        (current) =>
          current && {
            ...current,
            is_followed: !user.is_followed,
            followers_count: current.followers_count + delta,
          },
      );
      queryClient.setQueriesData<User[]>({ queryKey: ["users", "search"] }, (users) =>
        users?.map((item) =>
          item.id === user.id
            ? {
                ...item,
                is_followed: !user.is_followed,
                followers_count: item.followers_count + delta,
              }
            : item,
        ),
      );
      return { previous };
    },
    onError: (error, user, context) => {
      if (context?.previous)
        queryClient.setQueryData(queryKeys.user(user.id), context.previous);
      void queryClient.invalidateQueries({ queryKey: ["users", "search"] });
      toast({ tone: "error", message: errorMessage(error) });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.me });
      void queryClient.invalidateQueries({ queryKey: queryKeys.posts });
      void queryClient.invalidateQueries({ queryKey: queryKeys.stories });
    },
  });
}

export function useUpdateProfile(userId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: FormData | ProfileUpdate) => usersApi.update(userId, data),
    onSuccess: (user) => {
      queryClient.setQueryData<User>(
        queryKeys.me,
        (current) => current && { ...current, ...user },
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.user(userId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.posts });
    },
  });
}
