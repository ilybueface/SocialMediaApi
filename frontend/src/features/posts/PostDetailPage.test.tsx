import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { Comment, Post } from "@/api/types";
import { json, mockFetch } from "@/test/fetchMock";
import { alice, makePost, me } from "@/test/fixtures";
import { renderApp, signIn } from "@/test/renderApp";

function comment(overrides: Partial<Comment> = {}): Comment {
  return {
    id: 100,
    user: alice.id,
    author: alice,
    post: 10,
    text: "Nice post",
    created_at: new Date().toISOString(),
    ...overrides,
  };
}

interface Options {
  post?: Post | null;
  comments?: Comment[];
  onRequest?: (url: string, method: string, body: unknown) => Response | undefined;
}

function backend({ post = makePost(), comments = [], onRequest }: Options = {}) {
  const fetchMock = mockFetch((url, init) => {
    const method = init.method ?? "GET";
    const body = typeof init.body === "string" ? JSON.parse(init.body) : init.body;
    const custom = onRequest?.(url, method, body);
    if (custom) return custom;
    if (url === "/backend/user/me/") return json(me);
    if (url === "/backend/story/") return json([]);
    if (url.startsWith("/backend/post/?"))
      return json({ count: 0, next: null, previous: null, results: [] });
    if (url === "/backend/post/10/" && method === "GET") {
      return post ? json(post) : json({ detail: "Not found." }, 404);
    }
    if (url === "/backend/post/10/comments/" && method === "GET") return json(comments);
    if (url.startsWith("/backend/notification/")) return json({ unread_count: 0 });
    return json({ detail: "Not found." }, 404);
  });
  return fetchMock;
}

const called = (fetchMock: ReturnType<typeof mockFetch>, path: string, method: string) =>
  fetchMock.mock.calls.some(
    ([url, init]) => String(url) === path && init?.method === method,
  );

async function openPost(options?: Options) {
  const fetchMock = backend(options);
  signIn();
  const app = renderApp("/posts/10");
  await screen.findByRole("heading", { name: /Comments/ });
  return { fetchMock, ...app };
}

describe("PostDetailPage", () => {
  it("explains that a missing post may have been deleted", async () => {
    backend({ post: null });
    signIn();
    renderApp("/posts/10");

    expect(await screen.findByText("This post doesn't exist")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /Comments/ })).not.toBeInTheDocument();
  });

  it("hides edit and delete for someone else's post", async () => {
    await openPost();

    expect(screen.queryByRole("button", { name: "Edit post" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete post" })).not.toBeInTheDocument();
  });

  it("adds a comment and bumps the comment count", async () => {
    await openPost({
      onRequest: (url, method, body) =>
        url === "/backend/post/10/comments/" && method === "POST"
          ? json(
              comment({
                id: 101,
                user: me.id,
                author: me,
                text: (body as { text: string }).text,
              }),
              201,
            )
          : undefined,
    });
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Write a comment"), "  First!  ");
    await user.click(screen.getByRole("button", { name: "Send comment" }));

    expect(await screen.findByText("First!")).toBeInTheDocument();
    expect(screen.getByLabelText("Write a comment")).toHaveValue("");
    expect(screen.getByRole("link", { name: "Comments (1)" })).toBeInTheDocument();
  });

  it("shows the server's validation error for a comment", async () => {
    await openPost({
      onRequest: (url, method) =>
        url === "/backend/post/10/comments/" && method === "POST"
          ? json({ text: ["Too rude."] }, 400)
          : undefined,
    });
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Write a comment"), "bad words");
    await user.click(screen.getByRole("button", { name: "Send comment" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Too rude.");
    expect(screen.getByLabelText("Write a comment")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });

  it("lets you delete only your own comments", async () => {
    const { fetchMock } = await openPost({
      post: makePost({ comments_count: 2 }),
      comments: [
        comment({ id: 1, text: "From Alice" }),
        comment({ id: 2, user: me.id, author: me, text: "From me" }),
      ],
      onRequest: (url, method) =>
        url === "/backend/comment/2/" && method === "DELETE"
          ? new Response(null, { status: 204 })
          : undefined,
    });

    await screen.findByText("From me");
    expect(screen.getAllByRole("button", { name: "Delete comment" })).toHaveLength(1);

    await userEvent.setup().click(screen.getByRole("button", { name: "Delete comment" }));

    await waitFor(() => expect(screen.queryByText("From me")).not.toBeInTheDocument());
    expect(screen.getByText("From Alice")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Comments (1)" })).toBeInTheDocument();
    expect(called(fetchMock, "/backend/comment/2/", "DELETE")).toBe(true);
  });

  it("edits your own post", async () => {
    await openPost({
      post: makePost({ author: me, author_id: me.id, text: "Old text" }),
      onRequest: (url, method, body) =>
        url === "/backend/post/10/" && method === "PATCH"
          ? json(makePost({ author: me, text: (body as { text: string }).text }))
          : undefined,
    });
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Edit post" }));
    const dialog = screen.getByRole("dialog", { name: "Edit post" });
    const save = within(dialog).getByRole("button", { name: "Save" });
    expect(save).toBeDisabled();

    const field = within(dialog).getByLabelText("Post text");
    await user.clear(field);
    await user.type(field, "New text");
    await user.click(save);

    expect(await screen.findByText("New text")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Post updated");
    expect(screen.queryByText("Old text")).not.toBeInTheDocument();
  });

  it("goes home after deleting your own post", async () => {
    const { router, fetchMock } = await openPost({
      post: makePost({ author: me, author_id: me.id }),
      onRequest: (url, method) =>
        url === "/backend/post/10/" && method === "DELETE"
          ? new Response(null, { status: 204 })
          : undefined,
    });
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Delete post" }));
    const dialog = screen.getByRole("dialog", { name: "Delete post?" });
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect(called(fetchMock, "/backend/post/10/", "DELETE")).toBe(true);
    expect(await screen.findByText("Post deleted")).toBeInTheDocument();
  });

  it("saves the post to favorites", async () => {
    const { fetchMock } = await openPost({
      onRequest: (url, method) =>
        url === "/backend/favorite/" && method === "POST"
          ? json({ id: 7, post: makePost(), post_id: 10, added_at: "" }, 201)
          : url === "/backend/favorite/" && method === "GET"
            ? json([])
            : undefined,
    });

    await userEvent.setup().click(screen.getByRole("button", { name: "Save post" }));

    const toast = await screen.findByRole("status");
    expect(toast).toHaveTextContent("Saved to your collection");
    expect(within(toast).getByRole("link", { name: "View" })).toHaveAttribute(
      "href",
      "/favorites",
    );
    expect(screen.getByRole("button", { name: "Remove from saved" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(called(fetchMock, "/backend/favorite/", "POST")).toBe(true);
  });

  it("copies a link to the post", async () => {
    await openPost();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Copy link" }));

    expect(await screen.findByText("Link copied")).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe(
      `${window.location.origin}/posts/10`,
    );
  });
});
