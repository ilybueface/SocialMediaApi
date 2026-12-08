import type { InfiniteData, QueryKey } from "@tanstack/react-query";
import { QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it } from "vitest";
import { queryKeys } from "@/api/queryKeys";
import type { Favorite, Post, PostPage } from "@/api/types";
import { makePost, page } from "@/test/fixtures";
import { removePost, restoreSnapshot, snapshotPost, updatePost } from "./postCache";

const target = makePost({ id: 1, text: "target" });
const other = makePost({ id: 2, text: "other" });
const favorite: Favorite = { id: 5, post: target, post_id: 1, added_at: "" };

let client: QueryClient;

function feed(key: QueryKey = queryKeys.feed("-posted_time")): Post[] {
  return client.getQueryData<InfiniteData<PostPage>>(key)?.pages[0]?.results ?? [];
}

beforeEach(() => {
  client = new QueryClient();
  const infinite = { pages: [page([target, other])], pageParams: [1] };
  client.setQueryData(queryKeys.feed("-posted_time"), infinite);
  client.setQueryData(queryKeys.userPosts(2), infinite);
  client.setQueryData(queryKeys.post(1), target);
  client.setQueryData(queryKeys.favorites, [favorite]);
});

describe("updatePost", () => {
  const like = (post: Post) => ({ ...post, is_liked: true, likes_count: 1 });

  it("updates the post in every list, its detail and favorites", () => {
    updatePost(client, 1, like);

    expect(feed()[0]).toMatchObject({ id: 1, is_liked: true });
    expect(feed(queryKeys.userPosts(2))[0]).toMatchObject({ is_liked: true });
    expect(client.getQueryData<Post>(queryKeys.post(1))?.likes_count).toBe(1);
    expect(client.getQueryData<Favorite[]>(queryKeys.favorites)?.[0]?.post.is_liked).toBe(
      true,
    );
  });

  it("leaves other posts untouched", () => {
    updatePost(client, 1, like);
    expect(feed()[1]).toBe(other);
  });
});

describe("removePost", () => {
  it("drops the post from lists, favorites and its detail query", () => {
    removePost(client, 1);

    expect(feed().map((post) => post.id)).toEqual([2]);
    expect(client.getQueryData(queryKeys.favorites)).toEqual([]);
    expect(client.getQueryState(queryKeys.post(1))).toBeUndefined();
  });
});

describe("snapshotPost / restoreSnapshot", () => {
  it("rolls an optimistic update back", async () => {
    const snapshot = await snapshotPost(client, 1);
    updatePost(client, 1, (post) => ({ ...post, text: "changed" }));

    restoreSnapshot(client, snapshot);

    expect(feed()[0]?.text).toBe("target");
    expect(client.getQueryData<Post>(queryKeys.post(1))?.text).toBe("target");
  });
});
