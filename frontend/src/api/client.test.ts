import { beforeEach, describe, expect, it, vi } from "vitest";
import { authHeader, json, mockFetch } from "@/test/fetchMock";
import { request, revokeSession, setUnauthorizedHandler } from "./client";
import { ApiError } from "./errors";
import { tokenStorage } from "./tokenStorage";

describe("request", () => {
  beforeEach(() => {
    tokenStorage.setTokens("old-access", "refresh-token");
  });

  it("attaches the bearer token and parses JSON", async () => {
    const fetchMock = mockFetch(() => json({ ok: true }));

    await expect(request("/backend/post/")).resolves.toEqual({ ok: true });

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("/backend/post/");
    expect(authHeader(init ?? {})).toBe("Bearer old-access");
  });

  it("does not send the token when auth is disabled", async () => {
    const fetchMock = mockFetch(() => json({}));

    await request("/api/token/", { method: "POST", body: {}, auth: false });

    expect(authHeader(fetchMock.mock.calls[0]?.[1] ?? {})).toBeNull();
  });

  it("refreshes the token once for parallel 401s and retries", async () => {
    let refreshCalls = 0;
    const fetchMock = mockFetch((url, init) => {
      if (url === "/api/token/refresh/") {
        refreshCalls += 1;
        return json({ access: "new-access" });
      }
      return authHeader(init) === "Bearer new-access"
        ? json({ url })
        : json({ detail: "Token expired" }, 401);
    });

    const results = await Promise.all([request("/a/"), request("/b/"), request("/c/")]);

    expect(results).toEqual([{ url: "/a/" }, { url: "/b/" }, { url: "/c/" }]);
    expect(refreshCalls).toBe(1);
    expect(tokenStorage.getAccess()).toBe("new-access");
    expect(fetchMock).toHaveBeenCalledTimes(7);
  });

  it("logs out when the refresh token is rejected", async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    mockFetch((url) =>
      url === "/api/token/refresh/"
        ? json({ detail: "Token is invalid" }, 401)
        : json({ detail: "Token expired" }, 401),
    );

    await expect(request("/backend/user/me/")).rejects.toMatchObject({ status: 401 });

    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(tokenStorage.hasSession()).toBe(false);
  });

  it.each([
    ["is rate limited", () => json({ detail: "Request was throttled." }, 429), 429],
    ["fails on the server", () => json({ detail: "Server error" }, 500), 500],
    [
      "cannot be reached",
      () => {
        throw new TypeError("Failed to fetch");
      },
      0,
    ],
  ])("keeps the session when the refresh %s", async (_case, refresh, status) => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) =>
        String(input) === "/api/token/refresh/"
          ? Promise.resolve().then(refresh)
          : Promise.resolve(json({ detail: "Token expired" }, 401)),
      ),
    );

    await expect(request("/backend/user/me/")).rejects.toMatchObject({ status });

    expect(onUnauthorized).not.toHaveBeenCalled();
    expect(tokenStorage.getRefresh()).toBe("refresh-token");
  });

  it("stores the rotated refresh token", async () => {
    mockFetch((url, init) => {
      if (url === "/api/token/refresh/") {
        return json({ access: "new-access", refresh: "new-refresh" });
      }
      return authHeader(init) === "Bearer new-access"
        ? json({ ok: true })
        : json({ detail: "Token expired" }, 401);
    });

    await request("/backend/user/me/");

    expect(tokenStorage.getRefresh()).toBe("new-refresh");
  });

  it("uses the token another tab refreshed while it waited for the lock", async () => {
    // Another tab holds the lock and rotates the tokens before releasing it.
    vi.stubGlobal("navigator", {
      locks: {
        request: (_name: string, callback: () => Promise<boolean>) => {
          tokenStorage.setTokens("other-tab-access", "other-tab-refresh");
          return callback();
        },
      },
    });
    const fetchMock = mockFetch((_url, init) =>
      authHeader(init) === "Bearer other-tab-access"
        ? json({ ok: true })
        : json({ detail: "Token expired" }, 401),
    );

    await expect(request("/backend/user/me/")).resolves.toEqual({ ok: true });

    expect(
      fetchMock.mock.calls.some(([url]) => String(url) === "/api/token/refresh/"),
    ).toBe(false);
  });

  it("revokes the refresh token on logout", () => {
    const fetchMock = mockFetch(() => json({}));

    revokeSession();

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("/api/token/blacklist/");
    expect(JSON.parse(String(init?.body))).toEqual({ refresh: "refresh-token" });
  });

  it("maps backend validation errors to ApiError", async () => {
    mockFetch(() => json({ text: ["This field may not be blank."] }, 400));

    const error = await request("/backend/comment/", { method: "POST", body: {} }).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).fieldErrors.text).toEqual([
      "This field may not be blank.",
    ]);
  });

  it("turns a network failure into ApiError with status 0", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new TypeError("Failed to fetch"))),
    );

    await expect(request("/backend/post/")).rejects.toMatchObject({ status: 0 });
  });

  it("returns undefined for 204 responses", async () => {
    mockFetch(() => new Response(null, { status: 204 }));

    await expect(
      request("/backend/post/1/", { method: "DELETE" }),
    ).resolves.toBeUndefined();
  });

  it("sends FormData without a JSON content type", async () => {
    const fetchMock = mockFetch(() => json({ id: 1 }, 201));
    const data = new FormData();
    data.append("text", "hi");

    await request("/backend/post/", { method: "POST", body: data });

    const init = fetchMock.mock.calls[0]?.[1] ?? {};
    expect(init.body).toBe(data);
    expect(new Headers(init.headers).get("Content-Type")).toBeNull();
  });
});
