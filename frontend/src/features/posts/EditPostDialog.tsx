import { useState } from "react";
import type { Post } from "@/api/types";
import { errorMessage } from "@/api/errors";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { FormAlert } from "@/components/ui/FormAlert";
import { Textarea } from "@/components/ui/Input";
import { useToast } from "@/components/toast/toastContext";
import { useUpdatePost } from "./hooks";

interface EditPostDialogProps {
  post: Post;
  open: boolean;
  onClose: () => void;
}

export function EditPostDialog({ post, open, onClose }: EditPostDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} title="Edit post">
      <EditPostForm post={post} onClose={onClose} />
    </Dialog>
  );
}

function EditPostForm({ post, onClose }: { post: Post; onClose: () => void }) {
  const [text, setText] = useState(post.text ?? "");
  const update = useUpdatePost();
  const toast = useToast();
  const canSave = text.trim() !== (post.text ?? "").trim() && (text.trim() || post.image);

  return (
    <form
      className="flex flex-col gap-4 p-5"
      onSubmit={(event) => {
        event.preventDefault();
        update.mutate(
          { id: post.id, text: text.trim() },
          {
            onSuccess: () => {
              toast({ tone: "success", message: "Post updated" });
              onClose();
            },
          },
        );
      }}
    >
      <FormAlert message={update.isError ? errorMessage(update.error) : undefined} />
      <label htmlFor={`edit-${post.id}`} className="sr-only">
        Post text
      </label>
      <Textarea
        id={`edit-${post.id}`}
        value={text}
        onChange={(event) => setText(event.target.value)}
        rows={5}
        autoFocus
      />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={update.isPending} disabled={!canSave}>
          Save
        </Button>
      </div>
    </form>
  );
}
