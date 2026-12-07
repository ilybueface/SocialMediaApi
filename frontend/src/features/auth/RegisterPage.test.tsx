import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { json, mockFetch } from "@/test/fetchMock";
import { renderApp } from "@/test/renderApp";

async function fillForm(password = "Sup3r-secret", confirm = password) {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText("Username"), "alice");
  await user.type(screen.getByLabelText("Password"), password);
  await user.type(screen.getByLabelText("Confirm password"), confirm);
  await user.click(screen.getByRole("button", { name: "Create account" }));
}

describe("RegisterPage", () => {
  it("shows backend validation errors next to the matching fields", async () => {
    mockFetch(() =>
      json(
        {
          username: ["A user with that username already exists."],
          password: ["This password is too common."],
        },
        400,
      ),
    );
    renderApp("/register");

    await fillForm();

    const username = screen.getByLabelText("Username");
    expect(
      await screen.findByText("A user with that username already exists."),
    ).toBeInTheDocument();
    expect(username).toHaveAttribute("aria-invalid", "true");
    expect(username).toHaveAccessibleDescription(
      "A user with that username already exists.",
    );
    expect(screen.getByLabelText("Password")).toHaveAccessibleDescription(
      "This password is too common.",
    );
  });

  it("checks that passwords match without calling the API", async () => {
    const fetchMock = mockFetch(() => json({}));
    renderApp("/register");

    await fillForm("Sup3r-secret", "different-one");

    expect(await screen.findByText("Passwords don't match")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
