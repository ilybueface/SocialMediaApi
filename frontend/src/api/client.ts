import { ApiError, toApiError } from "./errors";
import { tokenStorage } from "./tokenStorage";

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface RequestOptions {
  method?: Method;
  body?: unknown;
  signal?: AbortSignal;
  auth?: boolean;
}

const BASE_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

let refreshPromise: Promise<boolean> | null = null;
let unauthorizedHandler: () => void = () => undefined;

export function setUnauthorizedHandler(handler: () => void) {
  unauthorizedHandler = handler;
}

async function parseBody(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function buildInit(options: RequestOptions, withAuth: boolean): RequestInit {
  const headers = new Headers({ Accept: "application/json" });
  let body: BodyInit | undefined;

  if (options.body instanceof FormData) {
    body = options.body;
  } else if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(options.body);
  }

  const access = tokenStorage.getAccess();
  if (withAuth && access) headers.set("Authorization", `Bearer ${access}`);

  return { method: options.method ?? "GET", headers, body, signal: options.signal };
}

async function send(path: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(`${BASE_URL}${path}`, init);
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(0, "Network error. Check your connection and try again.");
  }
}

/**
 * Resolves true with a new access token, or false when the refresh token was
 * rejected and the session is over. Anything else (rate limit, server error,
 * network failure) throws, so a temporary problem never signs the user out.
 */
async function refreshAccessToken(): Promise<boolean> {
  const refresh = tokenStorage.getRefresh();
  if (!refresh) return false;
  const response = await send("/api/token/refresh/", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ refresh }),
  });
  const body = await parseBody(response);
  if (response.status === 400 || response.status === 401) return false;
  if (!response.ok) throw toApiError(response.status, body);
  const access = (body as { access?: string } | undefined)?.access;
  if (!access) return false;
  tokenStorage.setTokens(access);
  return true;
}

function refreshOnce(): Promise<boolean> {
  refreshPromise ??= refreshAccessToken().finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const withAuth = options.auth ?? true;
  let response = await send(path, buildInit(options, withAuth));

  if (response.status === 401 && withAuth && tokenStorage.hasSession()) {
    const refreshed = await refreshOnce();
    if (!refreshed) {
      tokenStorage.clear();
      unauthorizedHandler();
      throw toApiError(401, await parseBody(response));
    }
    response = await send(path, buildInit(options, withAuth));
  }

  const body = await parseBody(response);
  if (!response.ok) {
    if (response.status === 401 && withAuth) {
      tokenStorage.clear();
      unauthorizedHandler();
    }
    throw toApiError(response.status, body);
  }
  return body as T;
}

export function toFormData(
  values: Record<string, string | Blob | null | undefined>,
): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== null) data.append(key, value);
  }
  return data;
}
