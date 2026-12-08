import { describe, expect, it } from "vitest";
import { displayName } from "./displayName";

describe("displayName", () => {
  it("uses the full name when both parts are set", () => {
    expect(displayName({ username: "a", first_name: "Ann", last_name: "Lee" })).toBe(
      "Ann Lee",
    );
  });

  it("uses whichever name part is set", () => {
    expect(displayName({ username: "a", first_name: "Ann", last_name: "" })).toBe("Ann");
    expect(displayName({ username: "a", last_name: "Lee" })).toBe("Lee");
  });

  it("falls back to the username", () => {
    expect(displayName({ username: "ann", first_name: "", last_name: "" })).toBe("ann");
  });
});
