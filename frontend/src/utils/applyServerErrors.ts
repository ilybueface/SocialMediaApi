import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ApiError, errorMessage } from "@/api/errors";

export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): void {
  const unmatched: string[] = [];
  if (error instanceof ApiError) {
    for (const [field, messages] of Object.entries(error.fieldErrors)) {
      const match = fields.find((name) => name === field);
      if (match) setError(match, { type: "server", message: messages.join(" ") });
      else unmatched.push(...messages);
    }
  }
  const hasFieldErrors =
    error instanceof ApiError && Object.keys(error.fieldErrors).length > 0;
  const message = unmatched.length ? unmatched.join(" ") : errorMessage(error);
  if (!hasFieldErrors || unmatched.length) {
    setError("root.server" as Path<T>, { type: "server", message });
  }
}
