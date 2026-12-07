import { useState } from "react";
import { useNavigate } from "react-router";
import { Search } from "lucide-react";
import { Card } from "@/components/ui/Card";

export function SearchAside() {
  const navigate = useNavigate();
  const [term, setTerm] = useState("");

  return (
    <aside className="sticky top-8 hidden h-fit w-80 shrink-0 flex-col gap-4 lg:flex">
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          navigate(`/people?search=${encodeURIComponent(term.trim())}`);
        }}
      >
        <label htmlFor="aside-search" className="sr-only">
          Search people
        </label>
        <div className="relative">
          <Search
            className="text-muted pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            id="aside-search"
            type="search"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Search people"
            className="border-border bg-surface focus:border-accent focus:ring-accent/15 h-12 w-full rounded-full border pr-4 pl-11 text-sm outline-none focus:ring-4"
          />
        </div>
      </form>
      <Card className="overflow-hidden">
        <div className="brand-gradient h-20" />
        <div className="space-y-2 p-5">
          <h2 className="font-semibold">Grow your circle</h2>
          <p className="text-muted text-sm">
            Your feed shows posts from people you follow. Find friends and creators to
            make it yours.
          </p>
        </div>
      </Card>
    </aside>
  );
}
