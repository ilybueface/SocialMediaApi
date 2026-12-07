import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { Skeleton } from "@/components/ui/Skeleton";
import { useCurrentUser } from "@/features/auth/authContext";
import { cn } from "@/utils/cn";
import { StoryComposerDialog } from "./StoryComposerDialog";
import { StoryViewer } from "./StoryViewer";
import { groupStories, useStories } from "./hooks";

export function StoriesBar() {
  const me = useCurrentUser();
  const stories = useStories();
  const [composerOpen, setComposerOpen] = useState(false);
  const [openAuthorId, setOpenAuthorId] = useState<number | null>(null);
  const groups = useMemo(
    () => groupStories(stories.data ?? [], me.id),
    [stories.data, me.id],
  );

  if (stories.isError) return null;

  return (
    <section aria-label="Stories">
      <ul className="-mx-3 flex [scrollbar-width:none] gap-4 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0">
        <li className="shrink-0">
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="flex w-18 flex-col items-center gap-1.5"
          >
            <span className="relative">
              <Avatar
                src={me.avatar}
                name={me.username}
                size="lg"
                className="opacity-90"
              />
              <span className="brand-gradient ring-bg absolute -right-0.5 -bottom-0.5 flex h-6 w-6 items-center justify-center rounded-full text-white ring-3">
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </span>
            <span className="w-full truncate text-center text-xs font-medium">
              Add story
            </span>
          </button>
        </li>

        {stories.isPending
          ? [0, 1, 2, 3].map((key) => (
              <li key={key} className="flex w-18 shrink-0 flex-col items-center gap-1.5">
                <Skeleton className="h-16 w-16 rounded-full" />
                <Skeleton className="h-2.5 w-12" />
              </li>
            ))
          : groups.map((group) => (
              <li key={group.author.id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => setOpenAuthorId(group.author.id)}
                  aria-label={`Open stories by ${group.author.username}${group.hasUnseen ? ", new" : ""}`}
                  className="flex w-18 flex-col items-center gap-1.5"
                >
                  <span
                    className={cn(
                      "rounded-full p-[3px]",
                      group.hasUnseen ? "brand-gradient" : "bg-border",
                    )}
                  >
                    <span className="bg-bg block rounded-full p-[2px]">
                      <Avatar
                        src={group.author.avatar}
                        name={group.author.username}
                        size="md"
                        className="h-[54px] w-[54px]"
                      />
                    </span>
                  </span>
                  <span className="text-muted w-full truncate text-center text-xs">
                    {group.author.id === me.id ? "Your story" : group.author.username}
                  </span>
                </button>
              </li>
            ))}
      </ul>

      <StoryComposerDialog open={composerOpen} onClose={() => setComposerOpen(false)} />
      {openAuthorId !== null ? (
        <StoryViewer
          groups={groups}
          initialAuthorId={openAuthorId}
          onClose={() => setOpenAuthorId(null)}
        />
      ) : null}
    </section>
  );
}
