import { act, renderHook, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "./ToastProvider";
import { useToast, type ToastInput } from "./toastContext";

let show: (toast: ToastInput) => void = () => undefined;

function renderToasts() {
  const { result } = renderHook(() => useToast(), { wrapper: ToastProvider });
  show = (toast) => result.current(toast);
}

afterEach(() => vi.useRealTimers());

describe("ToastProvider", () => {
  it("announces errors as alerts and everything else as status", () => {
    renderToasts();
    act(() => {
      show({ tone: "error", message: "Failed" });
      show({ message: "FYI" });
    });

    expect(screen.getByRole("alert")).toHaveTextContent("Failed");
    expect(screen.getByRole("status")).toHaveTextContent("FYI");
  });

  it("keeps at most three toasts on screen", () => {
    renderToasts();
    act(() => ["1", "2", "3", "4"].forEach((message) => show({ message })));

    expect(screen.getAllByRole("status").map((toast) => toast.textContent)).toEqual([
      "2",
      "3",
      "4",
    ]);
  });

  it("hides a toast after a few seconds", () => {
    vi.useFakeTimers();
    renderToasts();
    act(() => show({ message: "Saved" }));

    act(() => vi.advanceTimersByTime(4499));
    expect(screen.getByText("Saved")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
  });

  it("can be dismissed by hand", () => {
    renderToasts();
    act(() => show({ message: "Saved" }));

    act(() => screen.getByRole("button", { name: "Dismiss notification" }).click());

    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
  });

  it("must be used inside the provider", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() => renderHook(() => useToast())).toThrow(
      "useToast must be used inside ToastProvider",
    );
  });
});
