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

describe("FeedPage tabs and composer", () => {
  it("asks for the most liked posts on the Top tab", async () => {
    const fetchMock = backend((url) =>
      url.includes("ordering=-likes_count")
        ? json(page([makePost({ text: "Popular" })]))
        : json(page([makePost({ text: "Recent" })])),
    );
    signIn();
    renderApp("/");
    await screen.findByText("Recent");

    await userEvent.setup().click(screen.getByRole("tab", { name: "Top" }));

    expect(await screen.findByText("Popular")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Top" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(
      fetchMock.mock.calls.some(([url]) => String(url).includes("ordering=-likes_count")),
    ).toBe(true);
  });

  it("publishes a post and links to it", async () => {
    let sent: FormData | undefined;
    backend(
      () => json(page([])),
      (url, init) => {
        if (url === "/backend/post/" && init.method === "POST") {
          sent = init.body as FormData;
          return json(makePost({ id: 42, author: me, text: "Hi all" }), 201);
        }
        return json({}, 404);
      },
    );
    signIn();
    renderApp("/");
    const user = userEvent.setup();
    const button = await screen.findByRole("button", { name: "Post" });
    expect(button).toBeDisabled();

    await user.type(screen.getByLabelText("What's happening?"), "  Hi all ");
    await user.click(button);

    const toast = await screen.findByRole("status");
    expect(toast).toHaveTextContent("Your post is live");
    expect(within(toast).getByRole("link", { name: "View" })).toHaveAttribute(
      "href",
      "/posts/42",
    );
    expect(sent?.get("text")).toBe("Hi all");
    expect(screen.getByLabelText("What's happening?")).toHaveValue("");
  });

  it("counts characters near the limit and blocks overly long posts", async () => {
    backend(() => json(page([])));
    signIn();
    renderApp("/");
    const field = await screen.findByLabelText("What's happening?");

    await userEvent.setup().click(field);
    await userEvent.setup().paste("a".repeat(2001));

    expect(screen.getByText("2001/2000")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Post" })).toBeDisabled();
  });
});
