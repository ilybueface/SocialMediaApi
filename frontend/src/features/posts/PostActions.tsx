import { useState } from "react";
import { Link } from "react-router";
import { Bookmark, Heart, Link2, MessageCircle } from "lucide-react";
import type { Post } from "@/api/types";
import { useToast } from "@/components/toast/toastContext";
import { cn } from "@/utils/cn";
import { formatCount } from "@/utils/formatDate";
import { useLikePost, useToggleFavorite } from "./hooks";

export function PostActions({ post }: { post: Post }) {
  const like = useLikePost();
  const favorite = useToggleFavorite();
  const toast = useToast();
  const [burst, setBurst] = useState(0);
  const saved = post.favorite_id !== null;

  const copyLink = async () => {
    const url = `${window.location.origin}/posts/${post.id}`;
    try {
      await navigator.clipboard.writeText(url);
      toast({ tone: "success", message: "Link copied" });
    } catch {
      toast({ tone: "error", message: "Couldn't copy the link" });
    }
  };

  return (
    <div className="flex items-center gap-1 px-2 py-2 sm:px-3">
      <button
        type="button"
        aria-pressed={post.is_liked}
        aria-label={post.is_liked ? "Unlike" : "Like"}
        disabled={like.isPending}
        onClick={() => {
          if (!post.is_liked) setBurst((value) => value + 1);
          like.mutate(post);
        }}
        className={cn(
          "group flex h-10 items-center gap-2 rounded-full px-3 text-sm font-medium transition disabled:cursor-wait",
          post.is_liked
            ? "text-rose-500"
            : "text-muted hover:bg-rose-500/10 hover:text-rose-500",
        )}
      >
        <Heart
          key={burst}
          className={cn("h-5 w-5", post.is_liked && "animate-pop fill-current")}
          aria-hidden="true"
        />
        <span>{formatCount(post.likes_count)}</span>
      </button>

      <Link
        to={`/posts/${post.id}`}
        aria-label={`Comments (${post.comments_count})`}
        className="text-muted flex h-10 items-center gap-2 rounded-full px-3 text-sm font-medium transition hover:bg-sky-500/10 hover:text-sky-500"
      >
        <MessageCircle className="h-5 w-5" aria-hidden="true" />
        <span>{formatCount(post.comments_count)}</span>
      </Link>

      <div className="ml-auto flex items-center">
        <button
          type="button"
          onClick={copyLink}
          aria-label="Copy link"
          className="text-muted hover:bg-surface-2 hover:text-text flex h-10 w-10 items-center justify-center rounded-full transition"
        >
          <Link2 className="h-5 w-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-pressed={saved}
          aria-label={saved ? "Remove from saved" : "Save post"}
          disabled={favorite.isPending}
          onClick={() => favorite.mutate(post)}
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-full transition disabled:cursor-wait",
            saved ? "text-accent" : "text-muted hover:bg-accent-soft hover:text-accent",
          )}
        >
          <Bookmark
            className={cn("h-5 w-5", saved && "fill-current")}
            aria-hidden="true"
          />
        </button>
      </div>
    </div>
  );
}
