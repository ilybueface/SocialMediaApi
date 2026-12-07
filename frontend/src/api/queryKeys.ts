export const queryKeys = {
  me: ["me"] as const,
  posts: ["posts"] as const,
  feed: (ordering: string) => ["posts", "feed", ordering] as const,
  userPosts: (userId: number) => ["posts", "author", userId] as const,
  post: (id: number) => ["post", id] as const,
  comments: (postId: number) => ["comments", postId] as const,
  user: (id: number) => ["user", id] as const,
  userSearch: (term: string) => ["users", "search", term] as const,
  stories: ["stories"] as const,
  favorites: ["favorites"] as const,
};
