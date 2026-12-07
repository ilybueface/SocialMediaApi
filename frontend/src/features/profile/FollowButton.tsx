import { UserCheck, UserPlus } from "lucide-react";
import type { User } from "@/api/types";
import { Button } from "@/components/ui/Button";
import { useFollow } from "./hooks";

export function FollowButton({ user, size = "md" }: { user: User; size?: "sm" | "md" }) {
  const follow = useFollow();
  const Icon = user.is_followed ? UserCheck : UserPlus;

  return (
    <Button
      size={size}
      variant={user.is_followed ? "outline" : "primary"}
      aria-pressed={user.is_followed}
      disabled={follow.isPending}
      onClick={() => follow.mutate(user)}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
      {user.is_followed ? "Following" : "Follow"}
    </Button>
  );
}
