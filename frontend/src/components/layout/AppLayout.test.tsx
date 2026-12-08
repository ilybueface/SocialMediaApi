import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { tokenStorage } from "@/api/tokenStorage";
import { json, mockFetch } from "@/test/fetchMock";
import { makePost, me, page } from "@/test/fixtures";
import { renderApp, signIn } from "@/test/renderApp";

function backend() {
  return mockFetch((url, init) => {
    const method = init.method ?? "GET";
    if (url === "/backend/user/me/") return json(me);
    if (url === "/backend/story/") return json([]);
    if (url.startsWith("/backend/post/?")) return json(page([]));
    if (url === "/backend/post/" && method === "POST") {
      return json(makePost({ id: 42, author: me, text: "From the dialog" }), 201);
    }
    if (url === "/backend/notification/unread_count/") return json({ unread_count: 3 });
    if (url.startsWith("/backend/user/?")) return json([]);
    return json({ detail: "Not found." }, 404);
  });
}

async function openApp(path = "/") {
  const fetchMock = backend();
  signIn();
  const app = renderApp(path);
  await screen.findByRole("main");
  return { ...app, fetchMock, user: userEvent.setup() };
}

/** Desktop sidebar and mobile chrome both render in jsdom; use the first copy. */
function first(elements: HTMLElement[]): HTMLElement {
  const [element] = elements;
  if (!element) throw new Error("No matching element");
  return element;
}

describe("AppLayout", () => {
  it("links every section of the sidebar, including your own profile", async () => {
    await openApp();
    const nav = within(first(screen.getAllByRole("navigation", { name: "Main" })));

    expect(nav.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
    expect(nav.getByRole("link", { name: "People" })).toHaveAttribute("href", "/people");
    expect(nav.getByRole("link", { name: /Notifications/ })).toHaveAttribute(
      "href",
      "/notifications",
    );
    expect(nav.getByRole("link", { name: "Saved" })).toHaveAttribute(
      "href",
      "/favorites",
    );
    expect(nav.getByRole("link", { name: "Profile" })).toHaveAttribute(
      "href",
      `/users/${me.id}`,
    );
    expect(nav.getByRole("link", { name: "Settings" })).toHaveAttribute(
      "href",
      "/settings",
    );
  });

  it("marks the current section as active", async () => {
    await openApp("/people");
    const sidebar = first(screen.getAllByRole("navigation", { name: "Main" }));

    expect(within(sidebar).getByRole("link", { name: "People" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(sidebar).getByRole("link", { name: "Home" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("searches people from the side panel", async () => {
    const { router, user } = await openApp();

    await user.type(
      screen.getByRole("searchbox", { name: "Search people" }),
      "  ann lee {Enter}",
    );

    await waitFor(() => expect(router.state.location.pathname).toBe("/people"));
    expect(router.state.location.search).toBe("?search=ann%20lee");
  });

  it("switches the theme", async () => {
    const { user } = await openApp();
    expect(document.documentElement).not.toHaveClass("dark");

    await user.click(
      first(screen.getAllByRole("button", { name: "Switch to dark theme" })),
    );

    expect(document.documentElement).toHaveClass("dark");
    expect(
      screen.getAllByRole("button", { name: "Switch to light theme" }).length,
    ).toBeGreaterThan(0);
  });

  it("publishes from the new post dialog and closes it", async () => {
    const { user } = await openApp("/people");

    await user.click(first(screen.getAllByRole("button", { name: "New post" })));
    const dialog = screen.getByRole("dialog", { name: "New post" });
    await user.type(
      within(dialog).getByLabelText("What's happening?"),
      "From the dialog",
    );
    await user.click(within(dialog).getByRole("button", { name: "Post" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Your post is live");
    expect(screen.queryByRole("dialog", { name: "New post" })).not.toBeInTheDocument();
  });

  it("signs out, revokes the session and returns to the login page", async () => {
    const { fetchMock, router, user } = await openApp();

    await user.click(first(screen.getAllByRole("button", { name: "Sign out" })));

    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
    expect(tokenStorage.hasSession()).toBe(false);
    expect(
      fetchMock.mock.calls.some(
        ([url, init]) =>
          String(url) === "/api/token/blacklist/" &&
          JSON.parse(String(init?.body)).refresh === "refresh-token",
      ),
    ).toBe(true);
  });
});
