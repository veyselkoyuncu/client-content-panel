import { useQuery } from "@tanstack/react-query";
import { api, type DataResponse } from "@/lib/api";
import type { ContentStatus } from "@/lib/labels";

export type EventAction = "created" | "status_changed" | "deleted" | "assigned";

/** `id` is null when the user has since been removed; the name is kept. */
export type EventPerson = { id: string | null; name: string } | null;

export interface StatusEvent {
  id: string;
  action: EventAction;
  fromStatus: ContentStatus | null;
  /** Null for `deleted` and `assigned` events. */
  toStatus: ContentStatus | null;
  /** Only on `assigned` events; null on either side means unassigned. */
  fromAssignee: EventPerson;
  toAssignee: EventPerson;
  createdAt: string;
  user: { id: string; name: string } | null;
  /** `id` and `status` are null once the content has been deleted; the title is kept. */
  content: { id: string | null; title: string; status: ContentStatus | null };
  client: { id: string | null; name: string };
}

export interface ActivityFilters {
  clientId?: string;
  status?: ContentStatus;
  action?: EventAction;
  q?: string;
  page: number;
  pageSize: number;
}

interface ActivityResponse {
  data: StatusEvent[];
  meta: { total: number; page: number; pageSize: number };
}

export const activityKeys = {
  all: ["activity"] as const,
  content: (id: string) => ["activity", "content", id] as const,
  list: (filters: ActivityFilters) => ["activity", "list", filters] as const,
};

export function useContentHistory(contentId: string | undefined) {
  return useQuery({
    queryKey: activityKeys.content(contentId ?? ""),
    queryFn: () => api.get<DataResponse<StatusEvent[]>>(`/contents/${contentId}/history`).then((r) => r.data),
    enabled: Boolean(contentId),
  });
}

export function useActivity(filters: ActivityFilters) {
  const params = new URLSearchParams({ page: String(filters.page), pageSize: String(filters.pageSize) });
  if (filters.clientId) params.set("clientId", filters.clientId);
  if (filters.status) params.set("status", filters.status);
  if (filters.action) params.set("action", filters.action);
  if (filters.q) params.set("q", filters.q);
  return useQuery({
    queryKey: activityKeys.list(filters),
    queryFn: () => api.get<ActivityResponse>(`/activity?${params}`),
    placeholderData: (previous) => previous,
  });
}
