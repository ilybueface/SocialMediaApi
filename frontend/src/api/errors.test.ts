import { describe, expect, it } from "vitest";
import { toApiError } from "./errors";

describe("toApiError", () => {
  it("uses detail as the message", () => {
    const error = toApiError(403, { detail: "Not allowed." });
    expect(error.message).toBe("Not allowed.");
    expect(error.fieldErrors).toEqual({});
  });

  it("collects field errors", () => {
    const error = toApiError(400, {
      username: ["Taken."],
      password: ["Too short.", "Too common."],
    });
    expect(error.fieldErrors).toEqual({
      username: ["Taken."],
      password: ["Too short.", "Too common."],
    });
    expect(error.message).toBe("Please fix the highlighted fields.");
  });

  it("uses non_field_errors as the message", () => {
    const error = toApiError(400, { non_field_errors: ["Already exists."] });
    expect(error.message).toBe("Already exists.");
  });

  it("accepts a plain string body", () => {
    expect(toApiError(400, "You have already liked this post").message).toBe(
      "You have already liked this post",
    );
  });

  it("falls back to a status message for an empty body", () => {
    expect(toApiError(429, undefined).message).toMatch(/too many requests/i);
    expect(toApiError(502, undefined).message).toMatch(/server error/i);
  });
});
