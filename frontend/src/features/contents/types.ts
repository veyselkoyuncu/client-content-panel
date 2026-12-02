import type { ContentPlatform, ContentStatus, ContentType } from "@/lib/labels";

export interface Content {
  id: string;
  title: string;
  type: ContentType;
  platforms: ContentPlatform[];
  status: ContentStatus;
  dueDate: string | null;
  isOverdue: boolean;
  createdAt: string;
  updatedAt: string;
  client: { id: string; name: string };
  assignee: { id: string; name: string } | null;
  body?: string | null;
  link: string | null;
}

export type StatusCounts = Record<ContentStatus, number>;
