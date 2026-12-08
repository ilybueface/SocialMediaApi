import { describe, expect, it } from "vitest";
import { tokenStorage } from "./tokenStorage";

describe("tokenStorage", () => {
  it("has no session when nothing is stored", () => {
    expect(tokenStorage.getAccess()).toBeNull();
    expect(tokenStorage.hasSession()).toBe(false);
  });

  it("stores both tokens", () => {
    tokenStorage.setTokens("access", "refresh");

    expect(tokenStorage.getAccess()).toBe("access");
    expect(tokenStorage.getRefresh()).toBe("refresh");
    expect(tokenStorage.hasSession()).toBe(true);
  });

  it("keeps the refresh token when only the access token is renewed", () => {
    tokenStorage.setTokens("old", "refresh");
    tokenStorage.setTokens("new");

    expect(tokenStorage.getAccess()).toBe("new");
    expect(tokenStorage.getRefresh()).toBe("refresh");
  });

  it("clears both tokens", () => {
    tokenStorage.setTokens("access", "refresh");
    tokenStorage.clear();

    expect(tokenStorage.getAccess()).toBeNull();
    expect(tokenStorage.hasSession()).toBe(false);
  });
});
