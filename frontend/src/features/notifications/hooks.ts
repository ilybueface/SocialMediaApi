import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query";
import { notificationsApi } from "@/api/endpoints";
import { errorMessage } from "@/api/errors";
import { queryKeys } from "@/api/queryKeys";
import type { Notification, NotificationPage } from "@/api/types";
import { useToast } from "@/components/toast/toastContext";

export const UNREAD_POLL_MS = 30_000;

export function useNotifications() {
  return useInfiniteQuery({
    queryKey: queryKeys.notificationList,
    queryFn: ({ pageParam, signal }) => notificationsApi.list(pageParam, signal),
    initialPageParam: 1,
    getNextPageParam: (last: NotificationPage, all: NotificationPage[]) =>
      last.next ? all.length + 1 : undefined,
    staleTime: 0,
  });
}

export function useUnreadCount() {
  return useQuery({
    queryKey: queryKeys.unreadCount,
    queryFn: ({ signal }) => notificationsApi.unreadCount(signal),
    select: (data) => data.unread_count,
    refetchInterval: UNREAD_POLL_MS,
    refetchOnWindowFocus: true,
  });
}

type ListData = InfiniteData<NotificationPage>;

/** Mark notifications read in the cache; returns how many changed. */
function markReadInCache(
  queryClient: QueryClient,
  matches: (notification: Notification) => boolean,
): number {
  let changed = 0;
  queryClient.setQueryData<ListData>(queryKeys.notificationList, (data) =>
    data
      ? {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            results: page.results.map((notification) => {
              if (notification.is_read || !matches(notification)) return notification;
              changed += 1;
              return { ...notification, is_read: true };
            }),
          })),
        }
      : data,
  );
  return changed;
}

function useMarkReadMutation<T>(
  mutationFn: (arg: T) => Promise<unknown>,
  matches: (arg: T) => (notification: Notification) => boolean,
  all: boolean,
) {
  const queryClient = useQueryClient();
  const toast = useToast();

  return useMutation({
    mutationFn,
    onMutate: async (arg: T) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.notifications });
      const list = queryClient.getQueryData<ListData>(queryKeys.notificationList);
      const count = queryClient.getQueryData<{ unread_count: number }>(
        queryKeys.unreadCount,
      );
      const changed = markReadInCache(queryClient, matches(arg));
      if (count) {
        queryClient.setQueryData(queryKeys.unreadCount, {
          unread_count: all ? 0 : Math.max(0, count.unread_count - changed),
        });
      }
      return { list, count };
    },
    onError: (error, _arg, context) => {
      queryClient.setQueryData(queryKeys.notificationList, context?.list);
      queryClient.setQueryData(queryKeys.unreadCount, context?.count);
      toast({ tone: "error", message: errorMessage(error) });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.unreadCount }),
  });
}

export function useMarkRead() {
  return useMarkReadMutation(
    (id: number) => notificationsApi.markRead(id),
    (id) => (notification) => notification.id === id,
    false,
  );
}

export function useMarkAllRead() {
  return useMarkReadMutation(
    () => notificationsApi.markAllRead(),
    () => () => true,
    true,
  );
}
