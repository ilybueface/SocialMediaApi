import { describe, expect, it } from "vitest";
import { passwordSchema, profileSchema } from "./schemas";

const profile = { first_name: "Ann", last_name: "Lee", bio: "", birth_date: "" };

describe("profileSchema", () => {
  it("accepts an empty birth date", () => {
    expect(profileSchema.safeParse(profile).success).toBe(true);
  });

  it("rejects a birth date in the future", () => {
    const result = profileSchema.safeParse({ ...profile, birth_date: "2999-01-01" });
    expect(result.error?.issues[0]?.message).toBe("Date can't be in the future");
  });

  it("limits the bio to 500 characters", () => {
    expect(profileSchema.safeParse({ ...profile, bio: "a".repeat(500) }).success).toBe(
      true,
    );
    const result = profileSchema.safeParse({ ...profile, bio: "a".repeat(501) });
    expect(result.error?.issues[0]?.path).toEqual(["bio"]);
  });
});

describe("passwordSchema", () => {
  it("requires both passwords to match", () => {
    const result = passwordSchema.safeParse({
      password: "longenough",
      confirmPassword: "different",
    });
    expect(result.error?.issues[0]).toMatchObject({
      path: ["confirmPassword"],
      message: "Passwords don't match",
    });
  });

  it("requires at least 8 characters", () => {
    const result = passwordSchema.safeParse({
      password: "short",
      confirmPassword: "short",
    });
    expect(result.error?.issues[0]?.path).toEqual(["password"]);
  });
});
