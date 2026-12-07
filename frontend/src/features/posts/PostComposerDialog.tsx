import { Dialog } from "@/components/ui/Dialog";
import { PostComposer } from "./PostComposer";

export function PostComposerDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} title="New post">
      <div className="p-5">
        <PostComposer onPublished={onClose} />
      </div>
    </Dialog>
  );
}
