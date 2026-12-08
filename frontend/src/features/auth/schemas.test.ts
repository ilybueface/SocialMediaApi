import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema } from "./schemas";

function issues(result: {
  success: boolean;
  error?: { issues: { path: PropertyKey[]; message: string }[] };
}) {
  return Object.fromEntries(
    (result.error?.issues ?? []).map((issue) => [issue.path.join("."), issue.message]),
  );
}

describe("loginSchema", () => {
  it("rejects a username made of spaces", () => {
    const result = loginSchema.safeParse({ username: "   ", password: "x" });
    expect(issues(result)).toEqual({ username: "Enter your username" });
  });

  it("trims the username", () => {
    expect(loginSchema.parse({ username: " demo ", password: "x" }).username).toBe(
      "demo",
    );
  });
});

describe("registerSchema", () => {
  const valid = {
    username: "new.user",
    password: "longenough",
    confirmPassword: "longenough",
  };

  it("accepts valid values", () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });

  it("limits username length", () => {
    expect(issues(registerSchema.safeParse({ ...valid, username: "ab" }))).toEqual({
      username: "At least 3 characters",
    });
    expect(
      issues(registerSchema.safeParse({ ...valid, username: "a".repeat(151) })),
    ).toEqual({ username: "At most 150 characters" });
  });

  it("rejects characters Django does not allow in usernames", () => {
    expect(issues(registerSchema.safeParse({ ...valid, username: "bad name!" }))).toEqual(
      {
        username: "Letters, digits and @ . + - _ only",
      },
    );
  });

  it("requires a password of at least 8 characters", () => {
    const result = registerSchema.safeParse({
      ...valid,
      password: "short",
      confirmPassword: "short",
    });
    expect(issues(result)).toEqual({ password: "At least 8 characters" });
  });
});
