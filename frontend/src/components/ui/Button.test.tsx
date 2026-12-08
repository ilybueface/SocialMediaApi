import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button } from "./Button";
import { buttonStyles } from "./buttonStyles";

describe("Button", () => {
  it("is a plain button by default so it never submits forms by accident", async () => {
    const onSubmit = vi.fn((event: Event) => event.preventDefault());
    render(
      <form onSubmit={(event) => onSubmit(event.nativeEvent)}>
        <Button>Plain</Button>
      </form>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Plain" }));

    expect(screen.getByRole("button")).toHaveAttribute("type", "button");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("applies variant and size styles and passes other props through", () => {
    render(
      <Button variant="danger" size="sm" className="w-full" aria-label="Delete it">
        Delete
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Delete it" });

    expect(button).toHaveClass("bg-danger-soft", "h-8", "w-full");
  });

  it("calls onClick when pressed with the keyboard", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Go</Button>);

    await userEvent.tab();
    await userEvent.keyboard("{Enter}");

    expect(screen.getByRole("button", { name: "Go" })).toHaveFocus();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("is busy and disabled while loading", async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Save
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Save" });

    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("does not announce busy when idle", () => {
    render(<Button>Idle</Button>);
    expect(screen.getByRole("button")).not.toHaveAttribute("aria-busy");
  });
});

describe("buttonStyles", () => {
  it("defaults to the primary medium button", () => {
    expect(buttonStyles()).toBe(buttonStyles("primary", "md"));
    expect(buttonStyles()).toContain("brand-gradient");
  });
});
