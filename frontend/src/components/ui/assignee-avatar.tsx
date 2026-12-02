import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";

/** Round avatar for people, so it never reads as a client (clients use square avatars). */
export function AssigneeAvatar({
  assignee,
  size = 22,
  className,
}: {
  assignee: { name: string } | null;
  size?: number;
  className?: string;
}) {
  if (!assignee) return null;
  return (
    <span role="img" aria-label={`Sorumlu: ${assignee.name}`} title={`Sorumlu: ${assignee.name}`} className={cn("inline-flex", className)}>
      <Avatar name={assignee.name} size={size} shape="circle" />
    </span>
  );
}
