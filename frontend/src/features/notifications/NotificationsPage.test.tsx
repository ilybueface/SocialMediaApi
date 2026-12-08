import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { Notification, NotificationPage } from "@/api/types";
import { json, mockFetch } from "@/test/fetchMock";
import { alice, makePost, me } from "@/test/fixtures";
import { renderApp, signIn } from "@/test/renderApp";

function notification(overrides: Partial<Notification> = {}): Notification {
  return {
    id: 1,
    verb: "like",
    actor: alice,
    post: { id: 10, text: "Hello from Alice", image: null },
    comment: null,
    is_read: false,
    created_at: new Date().toISOString(),
    ...overrides,
  };
}

function page(results: Notification[]): NotificationPage {
  return { count: results.length, next: null, previous: null, results };
}

function backend(items: Notification[]) {
  const state = items.map((item) => ({ ...item }));
  const unread = () => state.filter((item) => !item.is_read).length;
  const fetchMock = mockFetch((url, init) => {
    const method = init.method ?? "GET";
    if (url === "/backend/user/me/") return json(me);
    if (url === "/backend/story/") return json([]);
    if (url.startsWith("/backend/post/?")) return json(page([]));
    if (url === "/backend/post/10/") return json(makePost());
    if (url.startsWith("/backend/post/10/comments/")) return json([]);
    if (url === "/backend/notification/unread_count/") {
      return json({ unread_count: unread() });
    }
    if (url === "/backend/notification/read_all/" && method === "POST") {
      const marked = unread();
      state.forEach((item) => (item.is_read = true));
      return json({ marked_read: marked });
    }
    const read = /^\/backend\/notification\/(\d+)\/read\/$/.exec(url);
    if (read && method === "POST") {
      const item = state.find((n) => n.id === Number(read[1]));
      if (!item) return json({ detail: "Not found." }, 404);
      item.is_read = true;
      return json(item);
    }
    if (url.startsWith("/backend/notification/?")) return json(page(state));
    return json({ detail: "Not found." }, 404);
  });
  return { fetchMock, state };
}

const requested = (fetchMock: ReturnType<typeof mockFetch>, path: string) =>
  fetchMock.mock.calls.some(
    ([url, init]) => String(url) === path && init?.method === "POST",
  );

describe("NotificationsPage", () => {
  it("renders each kind of notification with a link to its target", async () => {
    backend([
      notification({ id: 3, verb: "follow", post: null }),
      notification({
        id: 2,
        verb: "comment",
        comment: { id: 5, text: "Great shot!" },
        is_read: true,
      }),
      notification({ id: 1 }),
    ]);
    signIn();
    renderApp("/notifications");

    const list = await screen.findByRole("list");
    const items = within(list).getAllByRole("link");
    expect(items).toHaveLength(3);

    expect(items[0]).toHaveTextContent("Alice Martin started following you");
    expect(items[0]).toHaveAttribute("href", `/users/${alice.id}`);
    expect(items[0]).toHaveTextContent("Unread");

    expect(items[1]).toHaveTextContent("commented on your post");
    expect(items[1]).toHaveTextContent("“Great shot!”");
    expect(items[1]).toHaveAttribute("href", "/posts/10");
    expect(items[1]).not.toHaveTextContent("Unread");

    expect(items[2]).toHaveTextContent("liked your post");
    expect(items[2]).toHaveTextContent("Hello from Alice");
  });

  it("shows the unread count in the navigation", async () => {
    backend([notification({ id: 1 }), notification({ id: 2, verb: "follow" })]);
    signIn();
    renderApp("/");

    const links = await screen.findAllByRole("link", { name: /Notifications/ });
    await waitFor(() => expect(links[0]).toHaveTextContent("2 unread"));
  });

  it("marks a notification read when it is opened", async () => {
    const { fetchMock, state } = backend([notification({ id: 7 })]);
    signIn();
    const { router } = renderApp("/notifications");

    const item = await screen.findByRole("link", { name: /liked your post/ });
    await userEvent.setup().click(item);

    await waitFor(() => expect(router.state.location.pathname).toBe("/posts/10"));
    expect(requested(fetchMock, "/backend/notification/7/read/")).toBe(true);
    expect(state[0]?.is_read).toBe(true);
  });

  it("marks everything read at once", async () => {
    const { fetchMock } = backend([
      notification({ id: 1 }),
      notification({ id: 2, verb: "follow", post: null }),
    ]);
    signIn();
    renderApp("/notifications");

    const button = await screen.findByRole("button", { name: "Mark all as read" });
    await userEvent.setup().click(button);

    await waitFor(() => expect(screen.queryByText("Unread")).not.toBeInTheDocument());
    expect(requested(fetchMock, "/backend/notification/read_all/")).toBe(true);
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Mark all as read" }),
      ).not.toBeInTheDocument(),
    );
  });

  it("shows an empty state", async () => {
    backend([]);
    signIn();
    renderApp("/notifications");

    expect(await screen.findByText("No notifications yet")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Mark all as read" }),
    ).not.toBeInTheDocument();
  });
});
