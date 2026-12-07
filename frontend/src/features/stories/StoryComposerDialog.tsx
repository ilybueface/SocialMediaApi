import { useState } from "react";
import { errorMessage } from "@/api/errors";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { FormAlert } from "@/components/ui/FormAlert";
import { ImagePicker } from "@/components/ui/ImagePicker";
import { Textarea } from "@/components/ui/Input";
import { useToast } from "@/components/toast/toastContext";
import { useCreateStory } from "./hooks";

export function StoryComposerDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} title="New story">
      <StoryComposerForm onClose={onClose} />
    </Dialog>
  );
}

function StoryComposerForm({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const create = useCreateStory();
  const toast = useToast();
  const canSubmit = text.trim().length > 0 || image !== null;

  return (
    <form
      className="flex flex-col gap-4 p-5"
      onSubmit={(event) => {
        event.preventDefault();
        create.mutate(
          { text: text.trim(), image },
          {
            onSuccess: () => {
              toast({ tone: "success", message: "Story shared for the next 24 hours" });
              onClose();
            },
          },
        );
      }}
    >
      <p className="text-muted text-sm">Stories disappear after 24 hours.</p>
      <FormAlert message={create.isError ? errorMessage(create.error) : undefined} />
      <label htmlFor="story-text" className="sr-only">
        Story text
      </label>
      <Textarea
        id="story-text"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Say something…"
        rows={3}
        maxLength={500}
        autoFocus
      />
      <ImagePicker file={image} onChange={setImage} />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={create.isPending} disabled={!canSubmit}>
          Share story
        </Button>
      </div>
    </form>
  );
}
