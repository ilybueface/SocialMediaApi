export type FieldErrors = Record<string, string[]>;

const STATUS_MESSAGES: Record<number, string> = {
  0: "Network error. Check your connection and try again.",
  400: "The request could not be processed.",
  401: "Your session has expired. Please sign in again.",
  403: "You don't have permission to do that.",
  404: "Not found.",
  429: "Too many requests. Please slow down and try again in a moment.",
};

export class ApiError extends Error {
  readonly status: number;
  readonly fieldErrors: FieldErrors;

  constructor(status: number, message: string, fieldErrors: FieldErrors = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

function toMessages(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(toMessages);
  if (value && typeof value === "object") return Object.values(value).flatMap(toMessages);
  return [];
}

function fallbackMessage(status: number): string {
  return (
    STATUS_MESSAGES[status] ??
    (status >= 500 ? "Server error. Please try again later." : "Request failed.")
  );
}

export function toApiError(status: number, body: unknown): ApiError {
  if (typeof body === "string" && body.trim()) return new ApiError(status, body);

  if (Array.isArray(body)) {
    return new ApiError(status, toMessages(body)[0] ?? fallbackMessage(status));
  }

  if (body && typeof body === "object") {
    const {
      detail,
      non_field_errors: nonField,
      ...rest
    } = body as Record<string, unknown>;
    const fieldErrors: FieldErrors = {};
    for (const [field, value] of Object.entries(rest)) {
      const messages = toMessages(value);
      if (messages.length) fieldErrors[field] = messages;
    }
    const message =
      toMessages(detail)[0] ??
      toMessages(nonField)[0] ??
      (Object.keys(fieldErrors).length
        ? "Please fix the highlighted fields."
        : undefined) ??
      fallbackMessage(status);
    return new ApiError(status, message, fieldErrors);
  }

  return new ApiError(status, fallbackMessage(status));
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return "Something unexpected happened.";
}
