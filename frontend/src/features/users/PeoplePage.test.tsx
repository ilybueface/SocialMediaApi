import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { User } from "@/api/types";
import { json, mockFetch } from "@/test/fetchMock";
import { alice, me } from "@/test/fixtures";
import { renderApp, signIn } from "@/test/renderApp";

const bob: User = { ...alice, id: 3, username: "bob", first_name: "Bob", last_name: "" };

function backend(search: (term: string) => User[]) {
  return mockFetch((url, init) => {
    const method = init.method ?? "GET";
    if (url === "/backend/user/me/") return json(me);
    if (url.startsWith("/backend/notification/")) return json({ unread_count: 0 });
    if (url === "/backend/user/3/follow/" && method === "POST") {
      return json("Successful", 201);
    }
    if (url.startsWith("/backend/user/")) {
      const term = new URL(url, "http://test").searchParams.get("search") ?? "";
      return json(search(term));
    }
    return json({ detail: "Not found." }, 404);
  });
}

const searches = (fetchMock: ReturnType<typeof mockFetch>) =>
  fetchMock.mock.calls
    .map(([url]) => String(url))
    .filter((url) => url.startsWith("/backend/user/?") || url === "/backend/user/");

describe("PeoplePage", () => {
  it("lists everyone except you", async () => {
    backend(() => [me, alice, bob]);
    signIn();
    renderApp("/people");

    const list = await screen.findByRole("list");
    expect(within(list).getByText("Alice Martin")).toBeInTheDocument();
    expect(within(list).getByText("Bob")).toBeInTheDocument();
    expect(within(list).queryByText("Demo User")).not.toBeInTheDocument();
  });

  it("searches once the user stops typing and keeps the term in the URL", async () => {
    const fetchMock = backend((term) => (term === "bo" ? [bob] : [alice, bob]));
    signIn();
    const { router } = renderApp("/people");
    await screen.findByText("Alice Martin");

    await userEvent
      .setup()
      .type(screen.getByLabelText("Search by name or username"), "bo");

    await waitFor(() =>
      expect(screen.queryByText("Alice Martin")).not.toBeInTheDocument(),
    );
    expect(router.state.location.search).toBe("?search=bo");
    expect(searches(fetchMock)).toEqual(["/backend/user/", "/backend/user/?search=bo"]);
  });

  it("reads the initial search from the URL", async () => {
    const fetchMock = backend(() => []);
    signIn();
    renderApp("/people?search=zed");

    expect(await screen.findByText("No one matches “zed”")).toBeInTheDocument();
    expect(screen.getByLabelText("Search by name or username")).toHaveValue("zed");
    expect(searches(fetchMock)).toEqual(["/backend/user/?search=zed"]);
  });

  it("follows someone from the list", async () => {
    backend(() => [bob]);
    signIn();
    renderApp("/people");

    const row = (await screen.findByText("Bob")).closest("li") as HTMLElement;
    await userEvent.setup().click(within(row).getByRole("button", { name: "Follow" }));

    expect(within(row).getByRole("button", { name: "Following" })).toBeInTheDocument();
    expect(within(row).getByText(/1 followers/)).toBeInTheDocument();
  });
});
