export const CONTENT_TYPES = ['social_post', 'blog_post', 'web_page', 'other'] as const;
export const CONTENT_STATUSES = ['draft', 'in_review', 'published'] as const;
export const CONTENT_PLATFORMS = ['instagram', 'linkedin', 'tiktok', 'x', 'facebook', 'youtube'] as const;

export type ContentType = (typeof CONTENT_TYPES)[number];
export type ContentStatus = (typeof CONTENT_STATUSES)[number];
export type ContentPlatform = (typeof CONTENT_PLATFORMS)[number];

export const EVENT_ACTIONS = ['created', 'status_changed', 'deleted', 'assigned'] as const;
export type EventAction = (typeof EVENT_ACTIONS)[number];

/** Only social posts go out on platforms; every other type keeps an empty list. */
export const PLATFORM_TYPE: ContentType = 'social_post';

export const INITIAL_STATUSES: readonly ContentStatus[] = ['draft', 'in_review'];

export const ALLOWED_TRANSITIONS: Record<ContentStatus, readonly ContentStatus[]> = {
  draft: ['in_review'],
  in_review: ['draft', 'published'],
  published: [],
};

export const canTransition = (from: ContentStatus, to: ContentStatus) => ALLOWED_TRANSITIONS[from].includes(to);
