import { useId, useState } from "react";
import { errorMessage, ApiError } from "@/api/errors";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { FormAlert } from "@/components/ui/FormAlert";
import { ImagePicker } from "@/components/ui/ImagePicker";
import { useToast } from "@/components/toast/toastContext";
import { useCurrentUser } from "@/features/auth/authContext";
import { useCreatePost } from "./hooks";

const MAX_LENGTH = 2000;

export function PostComposer({ onPublished }: { onPublished?: () => void }) {
  const me = useCurrentUser();
  const id = useId();
  const [text, setText] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const create = useCreatePost();
  const toast = useToast();
  const trimmed = text.trim();
  const canSubmit = (trimmed.length > 0 || image !== null) && text.length <= MAX_LENGTH;
  const fieldError =
    create.error instanceof ApiError
      ? Object.values(create.error.fieldErrors).flat().join(" ")
      : "";

  return (
    <form
      className="flex gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        create.mutate(
          { text: trimmed, image },
          {
            onSuccess: (post) => {
              setText("");
              setImage(null);
              toast({
                tone: "success",
                message: "Your post is live",
                action: { label: "View", href: `/posts/${post.id}` },
              });
              onPublished?.();
            },
          },
        );
      }}
    >
      <Avatar src={me.avatar} name={me.username} className="hidden sm:inline-flex" />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <label htmlFor={id} className="sr-only">
          What's happening?
        </label>
        <textarea
          id={id}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="What's happening?"
          rows={3}
          className="placeholder:text-muted w-full resize-none bg-transparent pt-2 text-lg outline-none"
        />
        <ImagePicker file={image} onChange={setImage} />
        <FormAlert
          message={create.isError ? fieldError || errorMessage(create.error) : undefined}
        />
        <div className="border-border flex items-center justify-end gap-3 border-t pt-3">
          <span
            className={
              text.length > MAX_LENGTH ? "text-danger text-xs" : "text-muted text-xs"
            }
            aria-live="polite"
          >
            {text.length > MAX_LENGTH * 0.8 ? `${text.length}/${MAX_LENGTH}` : null}
          </span>
          <Button type="submit" loading={create.isPending} disabled={!canSubmit}>
            Post
          </Button>
        </div>
      </div>
    </form>
  );
}
