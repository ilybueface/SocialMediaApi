import { useId, useState } from "react";
import { Send } from "lucide-react";
import { ApiError, errorMessage } from "@/api/errors";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { useCurrentUser } from "@/features/auth/authContext";
import { useAddComment } from "./hooks";

const MAX_LENGTH = 1000;

export function CommentForm({ postId }: { postId: number }) {
  const me = useCurrentUser();
  const id = useId();
  const [text, setText] = useState("");
  const add = useAddComment(postId);
  const trimmed = text.trim();
  const error =
    add.error instanceof ApiError
      ? (add.error.fieldErrors.text?.join(" ") ?? add.error.message)
      : add.isError
        ? errorMessage(add.error)
        : undefined;

  return (
    <form
      className="flex items-start gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        add.mutate(trimmed, { onSuccess: () => setText("") });
      }}
    >
      <Avatar src={me.avatar} name={me.username} size="sm" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <label htmlFor={id} className="sr-only">
          Write a comment
        </label>
        <textarea
          id={id}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
              event.currentTarget.form?.requestSubmit();
            }
          }}
          rows={2}
          maxLength={MAX_LENGTH}
          placeholder="Write a comment…"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="border-border bg-surface-2 placeholder:text-muted focus:border-accent focus:bg-surface focus:ring-accent/15 w-full resize-none rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:ring-4"
        />
        {error ? (
          <p id={`${id}-error`} role="alert" className="text-danger text-xs font-medium">
            {error}
          </p>
        ) : null}
      </div>
      <Button
        type="submit"
        size="icon"
        aria-label="Send comment"
        loading={add.isPending}
        disabled={!trimmed}
      >
        {add.isPending ? null : <Send className="h-4 w-4" aria-hidden="true" />}
      </Button>
    </form>
  );
}
