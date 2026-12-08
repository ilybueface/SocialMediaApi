import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { Favorite } from "@/api/types";
import { json, mockFetch } from "@/test/fetchMock";
import { makePost, me } from "@/test/fixtures";
import { renderApp, signIn } from "@/test/renderApp";

function favorite(id: number, text: string, addedAt: string): Favorite {
  return {
    id,
    post: makePost({ id: id * 10, text, favorite_id: id }),
    post_id: id * 10,
    added_at: addedAt,
  };
}

function backend(favorites: Favorite[]) {
  let current = favorites;
  return mockFetch((url, init) => {
    const method = init.method ?? "GET";
    if (url === "/backend/user/me/") return json(me);
    if (url.startsWith("/backend/notification/")) return json({ unread_count: 0 });
    if (url === "/backend/favorite/") return json(current);
    const remove = /^\/backend\/favorite\/(\d+)\/$/.exec(url);
    if (remove && method === "DELETE") {
      current = current.filter((item) => item.id !== Number(remove[1]));
      return new Response(null, { status: 204 });
    }
    return json({ detail: "Not found." }, 404);
  });
}

describe("FavoritesPage", () => {
  it("shows an empty state", async () => {
    backend([]);
    signIn();
    renderApp("/favorites");

    expect(await screen.findByText("Nothing saved yet")).toBeInTheDocument();
  });

  it("lists the most recently saved posts first", async () => {
    backend([
      favorite(1, "Saved earlier", "2026-01-01T10:00:00Z"),
      favorite(2, "Saved later", "2026-02-01T10:00:00Z"),
    ]);
    signIn();
    renderApp("/favorites");

    await screen.findByText("Saved later");
    const texts = screen.getAllByRole("article").map((post) => post.textContent);
    expect(texts[0]).toContain("Saved later");
    expect(texts[1]).toContain("Saved earlier");
  });

  it("removes a post from saved", async () => {
    const fetchMock = backend([favorite(1, "Keep me?", "2026-01-01T10:00:00Z")]);
    signIn();
    renderApp("/favorites");

    const post = await screen.findByRole("article");
    await userEvent
      .setup()
      .click(within(post).getByRole("button", { name: "Remove from saved" }));

    expect(await screen.findByText("Removed from saved")).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByText("Nothing saved yet")).toBeInTheDocument(),
    );
    expect(
      fetchMock.mock.calls.some(
        ([url, init]) =>
          String(url) === "/backend/favorite/1/" && init?.method === "DELETE",
      ),
    ).toBe(true);
  });
});
