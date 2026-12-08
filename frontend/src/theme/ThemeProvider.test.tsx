import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { ThemeProvider } from "./ThemeProvider";

function renderToggle() {
  render(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>,
  );
}

afterEach(() => document.documentElement.classList.remove("dark"));

describe("ThemeProvider", () => {
  it("follows the system preference when nothing is stored", () => {
    vi.spyOn(window, "matchMedia").mockReturnValue({
      matches: true,
    } as MediaQueryList);
    renderToggle();

    expect(document.documentElement).toHaveClass("dark");
    expect(
      screen.getByRole("button", { name: "Switch to light theme" }),
    ).toBeInTheDocument();
  });

  it("prefers the stored theme over the system one", () => {
    localStorage.setItem("pulse.theme", "dark");
    renderToggle();

    expect(document.documentElement).toHaveClass("dark");
  });

  it("toggles the theme and remembers it", async () => {
    renderToggle();
    expect(document.documentElement).not.toHaveClass("dark");

    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Switch to dark theme" }));

    expect(document.documentElement).toHaveClass("dark");
    expect(localStorage.getItem("pulse.theme")).toBe("dark");
  });
});
