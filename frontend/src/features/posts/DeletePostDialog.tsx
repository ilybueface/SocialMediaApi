import { errorMessage } from "@/api/errors";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { FormAlert } from "@/components/ui/FormAlert";
import { useToast } from "@/components/toast/toastContext";
import { useDeletePost } from "./hooks";

interface DeletePostDialogProps {
  postId: number;
  open: boolean;
  onClose: () => void;
  onDeleted?: () => void;
}

export function DeletePostDialog({
  postId,
  open,
  onClose,
  onDeleted,
}: DeletePostDialogProps) {
  const remove = useDeletePost();
  const toast = useToast();

  return (
    <Dialog open={open} onClose={onClose} title="Delete post?">
      <div className="flex flex-col gap-4 p-5">
        <p className="text-muted text-sm">
          This can't be undone. The post, its likes and comments will be removed.
        </p>
        <FormAlert message={remove.isError ? errorMessage(remove.error) : undefined} />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            loading={remove.isPending}
            onClick={() =>
              remove.mutate(postId, {
                onSuccess: () => {
                  toast({ tone: "success", message: "Post deleted" });
                  onClose();
                  onDeleted?.();
                },
              })
            }
          >
            Delete
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
