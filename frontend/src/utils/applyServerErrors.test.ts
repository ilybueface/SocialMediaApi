import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/errors";
import { applyServerErrors } from "./applyServerErrors";

type Values = { username: string; password: string };
const fields = ["username", "password"] as const;

function run(error: unknown) {
  const setError = vi.fn();
  applyServerErrors<Values>(error, setError, fields);
  return setError;
}

describe("applyServerErrors", () => {
  it("puts field errors on the matching fields only", () => {
    const setError = run(
      new ApiError(400, "Fix it", { username: ["Taken.", "Too long."] }),
    );

    expect(setError).toHaveBeenCalledTimes(1);
    expect(setError).toHaveBeenCalledWith("username", {
      type: "server",
      message: "Taken. Too long.",
    });
  });

  it("shows errors for unknown fields as a form-level message", () => {
    const setError = run(
      new ApiError(400, "Fix it", { password: ["Weak."], email: ["Invalid."] }),
    );

    expect(setError).toHaveBeenCalledWith("password", {
      type: "server",
      message: "Weak.",
    });
    expect(setError).toHaveBeenCalledWith("root.server", {
      type: "server",
      message: "Invalid.",
    });
  });

  it("uses the error message when there are no field errors", () => {
    const setError = run(new ApiError(403, "Not allowed."));

    expect(setError).toHaveBeenCalledOnce();
    expect(setError).toHaveBeenCalledWith("root.server", {
      type: "server",
      message: "Not allowed.",
    });
  });

  it("shows a generic message for unexpected errors", () => {
    const setError = run(new TypeError("boom"));

    expect(setError).toHaveBeenCalledWith("root.server", {
      type: "server",
      message: "Something unexpected happened.",
    });
  });
});
