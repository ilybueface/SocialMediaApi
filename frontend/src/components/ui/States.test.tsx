import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Inbox } from "lucide-react";
import { describe, expect, it, vi } from "vitest";
import { Card } from "./Card";
import { Skeleton } from "./Skeleton";
import { Spinner } from "./Spinner";
import { EmptyState, ErrorState } from "./States";

describe("EmptyState", () => {
  it("shows a title, description and action", () => {
    render(
      <EmptyState
        icon={Inbox}
        title="Nothing here"
        description="Follow people to fill your feed."
        action={<a href="/people">Find people</a>}
      />,
    );

    expect(screen.getByRole("heading", { name: "Nothing here" })).toBeInTheDocument();
    expect(screen.getByText("Follow people to fill your feed.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Find people" })).toBeInTheDocument();
  });
});

describe("ErrorState", () => {
  it("announces the error and retries", async () => {
    const onRetry = vi.fn();
    render(<ErrorState message="Network down" onRetry={onRetry} />);

    expect(screen.getByRole("alert")).toHaveTextContent("Network down");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("has no retry button without a handler", () => {
    render(<ErrorState message="Gone" />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("Spinner", () => {
  it("is silent without a label and a status with one", () => {
    const { rerender } = render(<Spinner />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    rerender(<Spinner label="Loading posts" />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading posts");
  });
});

describe("Skeleton and Card", () => {
  it("hides skeletons from assistive technology", () => {
    const { container } = render(<Skeleton className="h-4" />);
    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
    expect(container.firstElementChild).toHaveClass("h-4");
  });

  it("passes props through the card", () => {
    render(
      <Card role="region" aria-label="Profile" className="p-4">
        Hi
      </Card>,
    );
    expect(screen.getByRole("region", { name: "Profile" })).toHaveClass(
      "p-4",
      "rounded-2xl",
    );
  });
});
