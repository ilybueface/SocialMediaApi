import { describe, expect, it } from "vitest";
import { formatCount, formatDate, formatRelative } from "./formatDate";

const now = new Date("2026-06-15T12:00:00Z");
const ago = (seconds: number) => new Date(now.getTime() - seconds * 1000).toISOString();

describe("formatRelative", () => {
  it("says 'just now' for less than a minute", () => {
    expect(formatRelative(ago(30), now)).toBe("just now");
  });

  it("picks the largest whole unit", () => {
    expect(formatRelative(ago(5 * 60), now)).toBe("5 minutes ago");
    expect(formatRelative(ago(3 * 3600), now)).toBe("3 hours ago");
    expect(formatRelative(ago(2 * 7 * 86400), now)).toBe("2 weeks ago");
  });

  it("uses words like 'yesterday' for a single unit", () => {
    expect(formatRelative(ago(86400), now)).toBe("yesterday");
  });

  it("formats dates in the future", () => {
    expect(formatRelative(ago(-2 * 3600), now)).toBe("in 2 hours");
  });
});

describe("formatDate", () => {
  it("uses a medium date style", () => {
    expect(formatDate("2026-03-05T12:00:00Z")).toBe("Mar 5, 2026");
  });
});

describe("formatCount", () => {
  it("keeps small numbers as they are", () => {
    expect(formatCount(999)).toBe("999");
  });

  it("abbreviates large numbers", () => {
    expect(formatCount(1500)).toBe("1.5K");
    expect(formatCount(2_000_000)).toBe("2M");
  });
});
