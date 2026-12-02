import { ArrowRight, Trash2 } from "lucide-react";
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

export function EventTransition({ event }: { event: StatusEvent }) {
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
