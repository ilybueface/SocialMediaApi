import type { Post, PostPage, User } from "@/api/types";

export const me: User = {
  id: 1,
  username: "demo",
  first_name: "Demo",
  last_name: "User",
  bio: "",
  avatar: null,
  birth_date: null,
  followers_count: 0,
  following_count: 1,
  is_followed: false,
};

export const alice: User = {
  ...me,
  id: 2,
  username: "alice",
  first_name: "Alice",
  last_name: "Martin",
};

export function makePost(overrides: Partial<Post> = {}): Post {
  return {
    id: 10,
    author: alice,
    author_id: alice.id,
    text: "Hello from Alice",
    image: null,
    posted_time: new Date().toISOString(),
    likes_count: 0,
    comments_count: 0,
    is_liked: false,
    favorite_id: null,
    ...overrides,
  };
}

export function page(results: Post[], next: string | null = null): PostPage {
  return { count: results.length, next, previous: null, results };
}
