import { request, toFormData } from "./client";
import type {
  Comment,
  Favorite,
  Notification,
  NotificationPage,
  Post,
  PostPage,
  Story,
  TokenPair,
  User,
} from "./types";

export interface ProfileUpdate {
  first_name?: string;
  last_name?: string;
  bio?: string;
  birth_date?: string | null;
  password?: string;
}

export interface FeedParams {
  page?: number;
  author?: number;
  search?: string;
  ordering?: string;
}

function query(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }
  const result = search.toString();
  return result ? `?${result}` : "";
}

export const authApi = {
  login: (username: string, password: string) =>
    request<TokenPair>("/api/token/", {
      method: "POST",
      body: { username, password },
      auth: false,
    }),
  register: (username: string, password: string) =>
    request<User>("/backend/user/", {
      method: "POST",
      body: { username, password },
      auth: false,
    }),
};

export const usersApi = {
  me: (signal?: AbortSignal) => request<User>("/backend/user/me/", { signal }),
  get: (id: number, signal?: AbortSignal) =>
    request<User>(`/backend/user/${id}/`, { signal }),
  search: (term: string, signal?: AbortSignal) =>
    request<User[]>(`/backend/user/${query({ search: term })}`, { signal }),
  update: (id: number, data: FormData | ProfileUpdate) =>
    request<User>(`/backend/user/${id}/`, { method: "PATCH", body: data }),
  follow: (id: number) =>
    request<string>(`/backend/user/${id}/follow/`, { method: "POST" }),
  unfollow: (id: number) =>
    request<undefined>(`/backend/user/${id}/unfollow/`, { method: "DELETE" }),
};

export const postsApi = {
  list: (params: FeedParams, signal?: AbortSignal) =>
    request<PostPage>(`/backend/post/${query({ ...params })}`, { signal }),
  get: (id: number, signal?: AbortSignal) =>
    request<Post>(`/backend/post/${id}/`, { signal }),
  create: (text: string, image: File | null) =>
    request<Post>("/backend/post/", {
      method: "POST",
      body: toFormData({ text, image }),
    }),
  update: (id: number, text: string) =>
    request<Post>(`/backend/post/${id}/`, { method: "PATCH", body: { text } }),
  remove: (id: number) =>
    request<undefined>(`/backend/post/${id}/`, { method: "DELETE" }),
  like: (id: number) => request<string>(`/backend/post/${id}/like/`, { method: "POST" }),
  unlike: (id: number) =>
    request<undefined>(`/backend/post/${id}/unlike/`, { method: "DELETE" }),
};

export const commentsApi = {
  list: (postId: number, signal?: AbortSignal) =>
    request<Comment[]>(`/backend/post/${postId}/comments/`, { signal }),
  create: (postId: number, text: string) =>
    request<Comment>(`/backend/post/${postId}/comments/`, {
      method: "POST",
      body: { text },
    }),
  remove: (id: number) =>
    request<undefined>(`/backend/comment/${id}/`, { method: "DELETE" }),
};

export const storiesApi = {
  list: (signal?: AbortSignal) => request<Story[]>("/backend/story/", { signal }),
  create: (text: string, image: File | null) =>
    request<Story>("/backend/story/", {
      method: "POST",
      body: toFormData({ text, image }),
    }),
  view: (id: number) =>
    request<undefined>(`/backend/story/${id}/story_view/`, { method: "POST" }),
  remove: (id: number) =>
    request<undefined>(`/backend/story/${id}/`, { method: "DELETE" }),
};

export const favoritesApi = {
  list: (signal?: AbortSignal) => request<Favorite[]>("/backend/favorite/", { signal }),
  add: (postId: number) =>
    request<Favorite>("/backend/favorite/", {
      method: "POST",
      body: { post_id: postId },
    }),
  remove: (id: number) =>
    request<undefined>(`/backend/favorite/${id}/`, { method: "DELETE" }),
};

export const notificationsApi = {
  list: (page: number, signal?: AbortSignal) =>
    request<NotificationPage>(`/backend/notification/${query({ page })}`, { signal }),
  unreadCount: (signal?: AbortSignal) =>
    request<{ unread_count: number }>("/backend/notification/unread_count/", {
      signal,
    }),
  markRead: (id: number) =>
    request<Notification>(`/backend/notification/${id}/read/`, { method: "POST" }),
  markAllRead: () =>
    request<{ marked_read: number }>("/backend/notification/read_all/", {
      method: "POST",
    }),
};
