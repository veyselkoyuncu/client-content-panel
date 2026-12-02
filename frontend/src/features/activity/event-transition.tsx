import { ArrowRight, Trash2, UserRound } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/ui/status-badge";
import type { StatusEvent } from "./api";

export function DeletedBadge() {
  return (
    <span className="inline-flex h-6 items-center gap-1 rounded-full bg-danger-bg px-2.5 text-xs font-bold whitespace-nowrap text-danger">
      <Trash2 aria-hidden className="size-3.5" />
      Silindi
    </span>
  );
}

function PersonChip({ person }: { person: StatusEvent["toAssignee"] }) {
  if (!person) {
    return (
      <span className="inline-flex h-6 items-center rounded-full bg-sunken px-2.5 text-xs font-bold text-muted">
        Atanmamış
      </span>
    );
  }
  return (
    <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-sunken py-0.5 pr-2.5 pl-0.5 text-xs font-bold whitespace-nowrap text-ink-soft">
      <Avatar name={person.name} size={20} shape="circle" />
      {person.name}
    </span>
  );
}

export function EventTransition({ event }: { event: StatusEvent }) {
  if (event.action === "assigned") {
    return (
      <span className="flex flex-wrap items-center gap-1.5">
        <UserRound aria-hidden className="size-3.5 text-subtle" />
        <span className="sr-only">Sorumlu değişti:</span>
        <PersonChip person={event.fromAssignee} />
        <ArrowRight aria-label="kişisinden" className="size-3.5 text-subtle" />
        <PersonChip person={event.toAssignee} />
      </span>
    );
  }
  if (event.action === "deleted") {
    return (
      <span className="flex flex-wrap items-center gap-1.5">
        {event.fromStatus && <StatusBadge status={event.fromStatus} />}
        <ArrowRight aria-label="durumundayken" className="size-3.5 text-subtle" />
        <DeletedBadge />
      </span>
    );
  }
  if (!event.fromStatus && event.toStatus) {
    return (
      <span className="flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
        Oluşturuldu <StatusBadge status={event.toStatus} />
      </span>
    );
  }
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {event.fromStatus && <StatusBadge status={event.fromStatus} />}
      <ArrowRight aria-label="durumundan" className="size-3.5 text-subtle" />
      {event.toStatus && <StatusBadge status={event.toStatus} />}
    </span>
  );
}

export const actorName = (event: StatusEvent) => event.user?.name ?? "Sistem";
