import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { Search, UserSearch } from "lucide-react";
import { usersApi } from "@/api/endpoints";
import { errorMessage } from "@/api/errors";
import { queryKeys } from "@/api/queryKeys";
import type { User } from "@/api/types";
import { Avatar } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { useCurrentUser } from "@/features/auth/authContext";
import { FollowButton } from "@/features/profile/FollowButton";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { displayName } from "@/utils/displayName";
import { formatCount } from "@/utils/formatDate";

export function PeoplePage() {
  const [params, setParams] = useSearchParams();
  const term = params.get("search") ?? "";
  const debounced = useDebouncedValue(term.trim());
  const users = useQuery({
    queryKey: queryKeys.userSearch(debounced),
    queryFn: ({ signal }) => usersApi.search(debounced, signal),
    placeholderData: (previous) => previous,
  });

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">People</h1>
        <p className="text-muted mt-1">Find friends and creators to follow.</p>
      </div>

      <div role="search" className="relative">
        <label htmlFor="people-search" className="sr-only">
          Search by name or username
        </label>
        <Search
          className="text-muted pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2"
          aria-hidden="true"
        />
        <input
          id="people-search"
          type="search"
          autoFocus
          value={term}
          onChange={(event) =>
            setParams(event.target.value ? { search: event.target.value } : {}, {
              replace: true,
            })
          }
          placeholder="Search by name or username"
          className="border-border bg-surface shadow-card focus:border-accent focus:ring-accent/15 h-13 w-full rounded-2xl border pr-4 pl-12 text-base outline-none focus:ring-4"
        />
      </div>

      <PeopleResults query={users} term={debounced} />
    </div>
  );
}

interface PeopleResultsProps {
  query: ReturnType<typeof useQuery<User[]>>;
  term: string;
}

function PeopleResults({ query, term }: PeopleResultsProps) {
  const me = useCurrentUser();

  if (query.isPending) {
    return (
      <Card
        className="divide-border divide-y"
        aria-busy="true"
        aria-label="Loading people"
      >
        {[0, 1, 2, 3].map((key) => (
          <div key={key} className="flex items-center gap-3 p-4">
            <Skeleton className="h-11 w-11 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="h-3 w-20" />
            </div>
          </div>
        ))}
      </Card>
    );
  }

  if (query.isError) {
    return (
      <ErrorState
        message={errorMessage(query.error)}
        onRetry={() => void query.refetch()}
      />
    );
  }

  const others = query.data.filter((user) => user.id !== me.id);
  if (others.length === 0) {
    return (
      <EmptyState
        icon={UserSearch}
        title={term ? `No one matches “${term}”` : "No one here yet"}
        description={
          term ? "Try a different name or username." : "Invite your friends to join."
        }
      />
    );
  }

  return (
    <Card className="divide-border divide-y overflow-hidden">
      <ul>
        {others.map((user) => (
          <li
            key={user.id}
            className="hover:bg-surface-2/60 flex items-center gap-3 p-4 transition"
          >
            <Link
              to={`/users/${user.id}`}
              className="flex min-w-0 flex-1 items-center gap-3"
            >
              <Avatar src={user.avatar} name={user.username} />
              <span className="min-w-0">
                <span className="block truncate font-semibold">{displayName(user)}</span>
                <span className="text-muted block truncate text-sm">
                  @{user.username} · {formatCount(user.followers_count)} followers
                </span>
                {user.bio ? (
                  <span className="mt-0.5 line-clamp-1 block text-sm">{user.bio}</span>
                ) : null}
              </span>
            </Link>
            <FollowButton user={user} size="sm" />
          </li>
        ))}
      </ul>
    </Card>
  );
}
