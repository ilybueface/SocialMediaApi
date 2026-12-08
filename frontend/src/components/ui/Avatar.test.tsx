import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Avatar } from "./Avatar";
import { avatarInitials, avatarPalette, avatarPalettes } from "./avatarStyles";

describe("Avatar", () => {
  it("shows the picture as a decorative, lazily loaded image", () => {
    const { container } = render(<Avatar src="/media/ann.png" name="ann" />);
    const img = container.querySelector("img");

    expect(img).toHaveAttribute("src", "/media/ann.png");
    expect(img).toHaveAttribute("alt", "");
    expect(img).toHaveAttribute("loading", "lazy");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("shows hidden initials when there is no picture", () => {
    const { container } = render(<Avatar name="alice" size="lg" className="ring-2" />);
    const initials = container.firstElementChild;

    expect(initials).toHaveTextContent("AL");
    expect(initials).toHaveAttribute("aria-hidden", "true");
    expect(initials).toHaveClass("h-16", "ring-2", avatarPalette("alice"));
  });

  it("falls back to initials when the picture fails to load", () => {
    const { container, rerender } = render(<Avatar src="/broken.png" name="bob" />);

    fireEvent.error(container.querySelector("img") as HTMLImageElement);
    expect(container.querySelector("img")).toBeNull();
    expect(container).toHaveTextContent("BO");

    rerender(<Avatar src="/fixed.png" name="bob" />);
    expect(container.querySelector("img")).toHaveAttribute("src", "/fixed.png");
  });
});

describe("avatarStyles", () => {
  it("gives a user the same palette every time", () => {
    expect(avatarPalette("alice")).toBe(avatarPalette("alice"));
    expect(avatarPalettes).toContain(avatarPalette("alice"));
  });

  it("spreads names of the same length across palettes", () => {
    const names = ["anna", "bert", "carl", "dora", "emma", "fred", "gina", "hugo"];
    expect(new Set(names.map(avatarPalette)).size).toBeGreaterThan(1);
  });

  it("builds initials without splitting emoji", () => {
    expect(avatarInitials("  zoe ")).toBe("ZO");
    expect(avatarInitials("🐱cat")).toBe("🐱C");
    expect(avatarInitials("")).toBe("?");
  });
});
