import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { User } from "@/api/types";
import { json, mockFetch } from "@/test/fetchMock";
import { alice, me, page } from "@/test/fixtures";
import { renderApp, signIn } from "@/test/renderApp";

type Extra = (url: string, method: string) => Response | Promise<Response> | undefined;

function backend(users: User[], extra: Extra = () => undefined) {
  return mockFetch((url, init) => {
    const method = init.method ?? "GET";
    const custom = extra(url, method);
    if (custom) return custom;
    if (url === "/backend/user/me/") return json(me);
    if (url.startsWith("/backend/post/?")) return json(page([]));
    if (url.startsWith("/backend/notification/")) return json({ unread_count: 0 });
    const match = /^\/backend\/user\/(\d+)\/$/.exec(url);
    const user = match && users.find((item) => item.id === Number(match[1]));
    if (user) return json(user);
    return json({ detail: "Not found." }, 404);
  });
}

async function openProfile(id: number) {
  signIn();
  renderApp(`/users/${id}`);
  await screen.findByRole("heading", { level: 1 });
}

const followers = () => screen.getByText("Followers").previousElementSibling?.textContent;

describe("ProfilePage", () => {
  it("offers to edit your own profile instead of following it", async () => {
    backend([me]);
    await openProfile(me.id);

    expect(screen.getByRole("link", { name: "Edit profile" })).toHaveAttribute(
      "href",
      "/settings",
    );
    expect(screen.queryByRole("button", { name: /Follow/ })).not.toBeInTheDocument();
    expect(await screen.findByText("You haven't posted yet")).toBeInTheDocument();
  });

  it("shows the bio, birth date and counters", async () => {
    backend([
      { ...alice, bio: "Photographer", birth_date: "1990-04-02", followers_count: 1500 },
    ]);
    await openProfile(alice.id);

    expect(screen.getByRole("heading", { name: "Alice Martin" })).toBeInTheDocument();
    expect(screen.getByText("@alice")).toBeInTheDocument();
    expect(screen.getByText("Photographer")).toBeInTheDocument();
    expect(screen.getByText("Born Apr 2, 1990")).toBeInTheDocument();
    expect(followers()).toBe("1.5K");
    expect(await screen.findByText("No posts yet")).toBeInTheDocument();
  });

  it("follows optimistically", async () => {
    let finish: (response: Response) => void = () => undefined;
    backend([alice], (url, method) =>
      url === "/backend/user/2/follow/" && method === "POST"
        ? new Promise<Response>((resolve) => (finish = resolve))
        : undefined,
    );
    await openProfile(alice.id);

    await userEvent.setup().click(screen.getByRole("button", { name: "Follow" }));

    expect(screen.getByRole("button", { name: "Following" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(followers()).toBe("1");
    finish(json("Successful", 201));
  });

  it("rolls the follow back when it fails", async () => {
    backend([alice], (url, method) =>
      url === "/backend/user/2/follow/" && method === "POST"
        ? json({ detail: "Slow down." }, 429)
        : undefined,
    );
    await openProfile(alice.id);

    await userEvent.setup().click(screen.getByRole("button", { name: "Follow" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Slow down.");
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Follow" })).toBeInTheDocument(),
    );
    expect(followers()).toBe("0");
  });

  it("says when the user does not exist", async () => {
    backend([]);
    signIn();
    renderApp("/users/99");

    expect(await screen.findByText("User not found")).toBeInTheDocument();
  });
});
