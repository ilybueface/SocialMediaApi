import { useState } from "react";
import { Link } from "react-router";
import { Users } from "lucide-react";
import { buttonStyles } from "@/components/ui/buttonStyles";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/States";
import { PostComposer } from "@/features/posts/PostComposer";
import { PostList } from "@/features/posts/PostList";
import { useFeed, type FeedOrdering } from "@/features/posts/hooks";
import { StoriesBar } from "@/features/stories/StoriesBar";
import { cn } from "@/utils/cn";

const tabs: { label: string; value: FeedOrdering }[] = [
  { label: "Latest", value: "-posted_time" },
  { label: "Top", value: "-likes_count" },
];

export function FeedPage() {
  const [ordering, setOrdering] = useState<FeedOrdering>("-posted_time");
  const feed = useFeed(ordering);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Home</h1>
        <div
          role="tablist"
          aria-label="Sort feed"
          className="bg-surface-2 flex rounded-full p-1"
        >
          {tabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={ordering === tab.value}
              onClick={() => setOrdering(tab.value)}
              className={cn(
                "rounded-full px-4 py-1.5 text-sm font-semibold transition",
                ordering === tab.value
                  ? "bg-surface text-text shadow-sm"
                  : "text-muted hover:text-text",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <StoriesBar />

      <Card className="hidden p-4 sm:block sm:p-5">
        <PostComposer />
      </Card>

      <PostList
        query={feed}
        empty={
          <EmptyState
            icon={Users}
            title="Your feed is quiet"
            description="Follow people to see their posts here. Your own posts live on your profile."
            action={
              <Link to="/people" className={buttonStyles()}>
                Find people
              </Link>
            }
          />
        }
      />
    </div>
  );
}
