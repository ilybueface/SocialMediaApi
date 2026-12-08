import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { Story } from "@/api/types";
import { json, mockFetch } from "@/test/fetchMock";
import { alice, me, page } from "@/test/fixtures";
import { renderApp, signIn } from "@/test/renderApp";

function story(id: number, overrides: Partial<Story> = {}): Story {
  return {
    id,
    author: alice,
    author_id: alice.id,
    text: `Story ${id}`,
    image: null,
    created_at: `2026-06-15T12:0${id}:00Z`,
    view_count: 0,
    is_viewed: false,
    ...overrides,
  };
}

function backend(stories: Story[]) {
  let current = stories;
  return mockFetch((url, init) => {
    const method = init.method ?? "GET";
    if (url === "/backend/user/me/") return json(me);
    if (url === "/backend/story/") return json(current);
    if (url.startsWith("/backend/post/?")) return json(page([]));
    if (url.startsWith("/backend/notification/")) return json({ unread_count: 0 });
    if (/^\/backend\/story\/\d+\/story_view\/$/.test(url) && method === "POST") {
      return new Response(null, { status: 201 });
    }
    const remove = /^\/backend\/story\/(\d+)\/$/.exec(url);
    if (remove && method === "DELETE") {
      current = current.filter((item) => item.id !== Number(remove[1]));
      return new Response(null, { status: 204 });
    }
    return json({ detail: "Not found." }, 404);
  });
}

const posted = (fetchMock: ReturnType<typeof mockFetch>, path: string) =>
  fetchMock.mock.calls.some(
    ([url, init]) => String(url) === path && init?.method === "POST",
  );

async function openStoriesOf(name: RegExp) {
  signIn();
  renderApp("/");
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name }));
  return { user, viewer: screen.getByRole("dialog", { name: /Stories by/ }) };
}

describe("StoriesBar", () => {
  it("starts at the first unseen story and marks it viewed", async () => {
    const fetchMock = backend([story(1, { is_viewed: true }), story(2)]);
    const { viewer } = await openStoriesOf(/Open stories by alice, new/);

    expect(within(viewer).getByText("Story 2")).toBeInTheDocument();
    await waitFor(() =>
      expect(posted(fetchMock, "/backend/story/2/story_view/")).toBe(true),
    );
    expect(posted(fetchMock, "/backend/story/1/story_view/")).toBe(false);
  });

  it("steps through stories and closes after the last one", async () => {
    backend([story(1), story(2)]);
    const { user, viewer } = await openStoriesOf(/Open stories by alice/);

    expect(within(viewer).getByText("Story 1")).toBeInTheDocument();
    await user.click(within(viewer).getByRole("button", { name: "Next story" }));
    expect(within(viewer).getByText("Story 2")).toBeInTheDocument();
    await user.click(within(viewer).getByRole("button", { name: "Previous story" }));
    expect(within(viewer).getByText("Story 1")).toBeInTheDocument();

    await user.keyboard("{ArrowRight}{ArrowRight}");

    expect(screen.queryByRole("dialog", { name: /Stories by/ })).not.toBeInTheDocument();
  });

  it("moves on to the next author and back", async () => {
    const bob = { ...alice, id: 3, username: "bob", first_name: "Bob" };
    backend([
      story(1),
      story(2, { author: bob, author_id: bob.id, created_at: "2026-06-15T11:00:00Z" }),
    ]);
    const { user } = await openStoriesOf(/Open stories by alice/);

    await user.keyboard("{ArrowRight}");
    const bobs = screen.getByRole("dialog", { name: "Stories by bob" });
    expect(within(bobs).getByText("Story 2")).toBeInTheDocument();

    await user.keyboard("{ArrowLeft}");
    const alices = screen.getByRole("dialog", { name: "Stories by alice" });
    expect(within(alices).getByText("Story 1")).toBeInTheDocument();
  });

  it("closes the viewer and links to the author's profile", async () => {
    backend([story(1)]);
    const { user, viewer } = await openStoriesOf(/Open stories by alice/);

    expect(within(viewer).getByRole("link", { name: /alice/ })).toHaveAttribute(
      "href",
      `/users/${alice.id}`,
    );
    await user.click(within(viewer).getByRole("button", { name: "Close stories" }));

    expect(screen.queryByRole("dialog", { name: /Stories by/ })).not.toBeInTheDocument();
  });

  it("shows view counts on your own story without marking it viewed", async () => {
    const fetchMock = backend([
      story(1, { author: me, author_id: me.id, view_count: 1 }),
    ]);
    const { viewer } = await openStoriesOf(/Open stories by demo/);

    expect(within(viewer).getByText("1 view")).toBeInTheDocument();
    expect(posted(fetchMock, "/backend/story/1/story_view/")).toBe(false);
  });

  it("deletes your own story", async () => {
    backend([story(1, { author: me, author_id: me.id })]);
    const { user, viewer } = await openStoriesOf(/Open stories by demo/);

    await user.click(within(viewer).getByRole("button", { name: "Delete story" }));

    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: /Open stories by demo/ }),
      ).not.toBeInTheDocument(),
    );
  });
});
