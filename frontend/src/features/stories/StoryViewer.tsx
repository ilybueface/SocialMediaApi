import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { ChevronLeft, ChevronRight, Eye, Trash2, X } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { useCurrentUser } from "@/features/auth/authContext";
import { cn } from "@/utils/cn";
import { formatRelative } from "@/utils/formatDate";
import { useDeleteStory, useViewStory, type StoryGroup } from "./hooks";

const DURATION = 6000;

interface StoryViewerProps {
  groups: StoryGroup[];
  initialAuthorId: number;
  onClose: () => void;
}

export function StoryViewer({
  groups: liveGroups,
  initialAuthorId,
  onClose,
}: StoryViewerProps) {
  const me = useCurrentUser();
  const [order] = useState(() => liveGroups.map((group) => group.author.id));
  const groups = useMemo(
    () =>
      order
        .map((id) => liveGroups.find((group) => group.author.id === id))
        .filter((group): group is StoryGroup => group !== undefined),
    [order, liveGroups],
  );
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [groupIndex, setGroupIndex] = useState(() =>
    Math.max(
      0,
      groups.findIndex((group) => group.author.id === initialAuthorId),
    ),
  );
  const [storyIndex, setStoryIndex] = useState(() => {
    const group = groups.find((item) => item.author.id === initialAuthorId);
    const firstUnseen = group?.stories.findIndex((story) => !story.is_viewed) ?? -1;
    return Math.max(0, firstUnseen);
  });
  const [paused, setPaused] = useState(false);
  const view = useViewStory();
  const remove = useDeleteStory();
  const viewStory = view.mutate;

  const group = groups[groupIndex];
  const story = group?.stories[storyIndex];

  const next = useCallback(() => {
    if (!group) return;
    if (storyIndex < group.stories.length - 1) setStoryIndex(storyIndex + 1);
    else if (groupIndex < groups.length - 1) {
      setGroupIndex(groupIndex + 1);
      setStoryIndex(0);
    } else onClose();
  }, [group, storyIndex, groupIndex, groups.length, onClose]);

  const previous = useCallback(() => {
    if (storyIndex > 0) setStoryIndex(storyIndex - 1);
    else if (groupIndex > 0) {
      const previousGroup = groups[groupIndex - 1];
      setGroupIndex(groupIndex - 1);
      setStoryIndex(previousGroup ? previousGroup.stories.length - 1 : 0);
    }
  }, [storyIndex, groupIndex, groups]);

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  useEffect(() => {
    if (!story) {
      onClose();
      return;
    }
    if (!story.is_viewed && story.author.id !== me.id) viewStory(story.id);
  }, [story, me.id, viewStory, onClose]);

  useEffect(() => {
    if (paused || !story) return;
    const timer = setTimeout(next, DURATION);
    return () => clearTimeout(timer);
  }, [paused, story, next]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") next();
      if (event.key === "ArrowLeft") previous();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, previous]);

  if (!group || !story) return null;
  const isOwn = story.author.id === me.id;

  return (
    <dialog
      ref={dialogRef}
      aria-label={`Stories by ${group.author.username}`}
      onClose={onClose}
      className="m-auto h-dvh max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-black/90 sm:h-[min(90dvh,820px)] sm:w-auto sm:max-w-[460px]"
    >
      <div
        className="relative flex h-full w-full flex-col overflow-hidden bg-neutral-900 text-white sm:aspect-[9/16] sm:rounded-3xl"
        onPointerDown={() => setPaused(true)}
        onPointerUp={() => setPaused(false)}
        onPointerLeave={() => setPaused(false)}
      >
        {story.image ? (
          <img
            src={story.image}
            alt={story.text || `Story by ${group.author.username}`}
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div className="brand-gradient absolute inset-0" />
        )}
        <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-black/60 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-black/70 to-transparent" />

        <div className="relative z-10 flex gap-1 px-3 pt-3">
          {group.stories.map((item, index) => (
            <span
              key={item.id}
              className="h-0.5 flex-1 overflow-hidden rounded-full bg-white/30"
            >
              <span
                className={cn(
                  "block h-full bg-white",
                  index < storyIndex && "w-full",
                  index > storyIndex && "w-0",
                )}
                style={
                  index === storyIndex
                    ? {
                        width: "100%",
                        animation: `story-progress ${DURATION}ms linear`,
                        animationPlayState: paused ? "paused" : "running",
                      }
                    : undefined
                }
                key={`${item.id}-${storyIndex}`}
              />
            </span>
          ))}
        </div>

        <header className="relative z-10 flex items-center gap-3 px-4 pt-3">
          <Link
            to={`/users/${group.author.id}`}
            onClick={onClose}
            className="flex min-w-0 items-center gap-2.5"
          >
            <Avatar src={group.author.avatar} name={group.author.username} size="sm" />
            <span className="truncate text-sm font-semibold">
              {group.author.username}
            </span>
          </Link>
          <span className="text-xs text-white/70">
            {formatRelative(story.created_at)}
          </span>
          <div className="ml-auto flex items-center">
            {isOwn ? (
              <button
                type="button"
                aria-label="Delete story"
                disabled={remove.isPending}
                onClick={() => remove.mutate(story.id)}
                className="rounded-full p-2 hover:bg-white/15"
              >
                <Trash2 className="h-5 w-5" aria-hidden="true" />
              </button>
            ) : null}
            <button
              type="button"
              aria-label="Close stories"
              onClick={onClose}
              className="rounded-full p-2 hover:bg-white/15"
            >
              <X className="h-6 w-6" aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="relative z-10 flex flex-1 items-center">
          {story.text && !story.image ? (
            <p className="pointer-events-none absolute inset-x-6 top-1/2 -translate-y-1/2 text-center text-3xl leading-tight font-bold break-words whitespace-pre-wrap drop-shadow">
              {story.text}
            </p>
          ) : null}
          <button
            type="button"
            aria-label="Previous story"
            onClick={previous}
            className="flex h-full w-1/3 items-center justify-start pl-2 opacity-0 transition hover:opacity-100 focus-visible:opacity-100"
          >
            <ChevronLeft className="h-8 w-8 drop-shadow" aria-hidden="true" />
          </button>
          <div className="w-1/3" />
          <button
            type="button"
            aria-label="Next story"
            onClick={next}
            className="flex h-full w-1/3 items-center justify-end pr-2 opacity-0 transition hover:opacity-100 focus-visible:opacity-100"
          >
            <ChevronRight className="h-8 w-8 drop-shadow" aria-hidden="true" />
          </button>
        </div>

        <footer className="relative z-10 space-y-3 px-5 pb-6">
          {story.text && story.image ? (
            <p className="break-words whitespace-pre-wrap drop-shadow">{story.text}</p>
          ) : null}
          {isOwn ? (
            <p className="flex items-center gap-1.5 text-sm text-white/80">
              <Eye className="h-4 w-4" aria-hidden="true" />
              {story.view_count} {story.view_count === 1 ? "view" : "views"}
            </p>
          ) : null}
        </footer>
      </div>
    </dialog>
  );
}
