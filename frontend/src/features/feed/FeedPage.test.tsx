import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { json, mockFetch, type Handler } from "@/test/fetchMock";
import { makePost, me, page } from "@/test/fixtures";
import { renderApp, signIn } from "@/test/renderApp";

function backend(
  feed: Handler,
  extra: Handler = () => json({ detail: "Not found." }, 404),
) {
  return mockFetch((url, init) => {
    if (url === "/backend/user/me/") return json(me);
    if (url === "/backend/story/") return json([]);
    if (url.startsWith("/backend/post/?")) return feed(url, init);
    return extra(url, init);
  });
}

describe("FeedPage", () => {
  it("shows skeletons while loading, then the posts", async () => {
    let release: (response: Response) => void = () => undefined;
    backend(() => new Promise<Response>((resolve) => (release = resolve)));
    signIn();
    renderApp("/");

    expect(await screen.findByLabelText("Loading posts")).toBeInTheDocument();

    release(json(page([makePost({ text: "First!" })])));

    expect(await screen.findByText("First!")).toBeInTheDocument();
    expect(screen.queryByLabelText("Loading posts")).not.toBeInTheDocument();
  });

  it("shows an empty state with a link to find people", async () => {
    backend(() => json(page([])));
    signIn();
    renderApp("/");

    expect(await screen.findByText("Your feed is quiet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Find people" })).toHaveAttribute(
      "href",
      "/people",
    );
  });

  it("shows an error state and retries", async () => {
    let attempts = 0;
    backend(() => {
      attempts += 1;
      return attempts === 1 ? json({ detail: "Boom" }, 500) : json(page([makePost()]));
    });
    signIn();
    renderApp("/");

    expect(await screen.findByText("Boom")).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Hello from Alice")).toBeInTheDocument();
  });

  it("loads the next page on demand", async () => {
    backend((url) =>
      url.includes("page=2")
        ? json(page([makePost({ id: 11, text: "Second page" })]))
        : json(page([makePost()], "/backend/post/?page=2")),
    );
    signIn();
    renderApp("/");

    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: "Load more" }));

    expect(await screen.findByText("Second page")).toBeInTheDocument();
    expect(screen.getByText("You're all caught up ✨")).toBeInTheDocument();
  });

  it("likes optimistically and rolls back when the request fails", async () => {
    let finishLike: (response: Response) => void = () => undefined;
    backend(
      () => json(page([makePost({ likes_count: 3 })])),
      (url) =>
        url === "/backend/post/10/like/"
          ? new Promise<Response>((resolve) => (finishLike = resolve))
          : json({}, 404),
    );
    signIn();
    renderApp("/");

    const post = await screen.findByRole("article", { name: "Post by Alice Martin" });
    const like = within(post).getByRole("button", { name: "Like" });
    await userEvent.setup().click(like);

    expect(within(post).getByRole("button", { name: "Unlike" })).toHaveTextContent("4");

    finishLike(json({ detail: "Server error" }, 500));

    await waitFor(() =>
      expect(within(post).getByRole("button", { name: "Like" })).toHaveTextContent("3"),
    );
    expect(await screen.findByText("Server error")).toBeInTheDocument();
  });
});
