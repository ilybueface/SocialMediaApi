import { describe, expect, it } from "vitest";
import type { Story } from "@/api/types";
import { alice, me } from "@/test/fixtures";
import { groupStories } from "./hooks";

const bob = { ...alice, id: 3, username: "bob" };

function story(
  id: number,
  author: Story["author"],
  minute: number,
  viewed = false,
): Story {
  return {
    id,
    author,
    author_id: author.id,
    text: `story ${id}`,
    image: null,
    created_at: `2026-06-15T12:${String(minute).padStart(2, "0")}:00Z`,
    view_count: 0,
    is_viewed: viewed,
  };
}

const order = (stories: Story[]) =>
  groupStories(stories, me.id).map((group) => group.author.username);

describe("groupStories", () => {
  it("groups stories by author in chronological order", () => {
    const [group] = groupStories([story(2, alice, 30), story(1, alice, 10)], me.id);
    expect(group?.stories.map((item) => item.id)).toEqual([1, 2]);
  });

  it("puts your own stories first", () => {
    expect(order([story(1, alice, 10), story(2, me, 5)])).toEqual(["demo", "alice"]);
  });

  it("puts authors with unseen stories before fully seen ones", () => {
    expect(order([story(1, alice, 50, true), story(2, bob, 10)])).toEqual([
      "bob",
      "alice",
    ]);
  });

  it("orders equally seen authors by their latest story", () => {
    expect(order([story(1, alice, 10), story(2, bob, 20)])).toEqual(["bob", "alice"]);
  });

  it("never marks your own stories as unseen", () => {
    const [group] = groupStories([story(1, me, 10)], me.id);
    expect(group?.hasUnseen).toBe(false);
  });
});
