import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { tokenStorage } from "@/api/tokenStorage";
import { json, mockFetch } from "@/test/fetchMock";
import { me, page } from "@/test/fixtures";
import { renderApp, signIn } from "@/test/renderApp";

function backend(meResponses: (() => Response)[]) {
  let attempt = 0;
  return mockFetch((url) => {
    if (url === "/backend/user/me/") {
      const respond = meResponses[Math.min(attempt, meResponses.length - 1)];
      attempt += 1;
      return respond ? respond() : json(me);
    }
    if (url === "/backend/story/") return json([]);
    if (url.startsWith("/backend/post/?")) return json(page([]));
    if (url.startsWith("/backend/notification/")) return json({ unread_count: 0 });
    return json({ detail: "Not found." }, 404);
  });
}

const serverError = () => json({ detail: "Boom" }, 500);

describe("ProtectedRoute", () => {
  it("offers a retry when the account cannot be loaded", async () => {
    backend([serverError, () => json(me)]);
    signIn();
    renderApp("/");

    expect(await screen.findByText("We couldn't load your account.")).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("heading", { name: "Home" })).toBeInTheDocument();
  });

  it("signs out from the error screen", async () => {
    backend([serverError]);
    signIn();
    const { router } = renderApp("/");

    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: "Sign out" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
    expect(tokenStorage.hasSession()).toBe(false);
  });
});

describe("GuestRoute", () => {
  it("sends signed-in users away from the login page", async () => {
    backend([() => json(me)]);
    signIn();
    const { router } = renderApp("/login");

    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
  });
});

describe("NotFoundPage", () => {
  it("shows a way back home for unknown pages", async () => {
    backend([() => json(me)]);
    signIn();
    renderApp("/no/such/page");

    expect(
      await screen.findByRole("heading", { name: "Page not found" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back home" })).toHaveAttribute("href", "/");
  });
});
