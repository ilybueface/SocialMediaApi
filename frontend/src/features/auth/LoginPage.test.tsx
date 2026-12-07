import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { tokenStorage } from "@/api/tokenStorage";
import { json, mockFetch } from "@/test/fetchMock";
import { me } from "@/test/fixtures";
import { renderApp } from "@/test/renderApp";

describe("LoginPage", () => {
  it("redirects anonymous users to login and back after signing in", async () => {
    mockFetch((url, init) => {
      if (url === "/api/token/") {
        const body = JSON.parse(String(init.body)) as { password: string };
        return body.password === "correct-horse"
          ? json({ access: "access", refresh: "refresh" })
          : json({ detail: "No active account found with the given credentials" }, 401);
      }
      if (url === "/backend/user/me/") return json(me);
      if (url === "/backend/favorite/") return json([]);
      return json({ detail: "Not found." }, 404);
    });
    const user = userEvent.setup();
    const { router } = renderApp("/favorites");

    expect(
      await screen.findByRole("heading", { name: "Welcome back" }),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText("Username"), "demo");
    await user.type(screen.getByLabelText("Password"), "wrong");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/no active account/i);

    await user.clear(screen.getByLabelText("Password"));
    await user.type(screen.getByLabelText("Password"), "correct-horse");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("heading", { name: "Saved" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/favorites");
    expect(tokenStorage.getRefresh()).toBe("refresh");
  });

  it("validates required fields before calling the API", async () => {
    const fetchMock = mockFetch(() => json({}));
    const user = userEvent.setup();
    renderApp("/login");

    await user.click(await screen.findByRole("button", { name: "Sign in" }));

    expect(await screen.findByText("Enter your username")).toBeInTheDocument();
    expect(screen.getByText("Enter your password")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
