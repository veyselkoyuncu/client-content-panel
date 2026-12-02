import type { ColumnType, Generated, Insertable, Selectable, Updateable } from 'kysely';
import type { ContentPlatform, ContentStatus, ContentType, EventAction } from '../modules/contents/content.constants.js';

type CreatedAt = ColumnType<Date, Date | undefined, never>;
type UpdatedAt = ColumnType<Date, Date | undefined, never>;

export interface UsersTable {
  id: Generated<string>;
  email: string;
  name: string;
  /** Null for team members who can be assigned to contents but cannot sign in. */
  passwordHash: string | null;
  createdAt: CreatedAt;
  updatedAt: UpdatedAt;
}

export interface SessionsTable {
  id: Generated<string>;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  createdAt: CreatedAt;
}

export interface ClientsTable {
  id: Generated<string>;
  name: string;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  industry: string | null;
  notes: string | null;
  createdAt: CreatedAt;
  updatedAt: UpdatedAt;
}

export interface ContentsTable {
  id: Generated<string>;
  clientId: string;
  title: string;
  type: ContentType;
  platforms: ColumnType<ContentPlatform[], ContentPlatform[] | undefined, ContentPlatform[]>;
  assigneeId: string | null;
  status: ColumnType<ContentStatus, ContentStatus | undefined, ContentStatus>;
  body: string | null;
  link: string | null;
  dueDate: string | null;
  createdAt: CreatedAt;
  updatedAt: UpdatedAt;
}

export interface ContentStatusEventsTable {
  id: Generated<string>;
  /** Null once the content has been deleted; the snapshot columns keep the event readable. */
  contentId: string | null;
  action: EventAction;
  fromStatus: ContentStatus | null;
  /** Null for `deleted` and `assigned` events. */
  toStatus: ContentStatus | null;
  contentTitle: string;
  clientId: string | null;
  clientName: string;
  /** Set only on `assigned` events; the names survive the user being removed. */
  fromAssigneeId: string | null;
  fromAssigneeName: string | null;
  toAssigneeId: string | null;
  toAssigneeName: string | null;
  userId: string | null;
  createdAt: ColumnType<Date, Date | undefined, never>;
}

export interface Database {
  users: UsersTable;
  sessions: SessionsTable;
  clients: ClientsTable;
  contents: ContentsTable;
  contentStatusEvents: ContentStatusEventsTable;
}

export type User = Selectable<UsersTable>;
export type NewUser = Insertable<UsersTable>;

export type Client = Selectable<ClientsTable>;
export type NewClient = Insertable<ClientsTable>;
export type ClientUpdate = Updateable<ClientsTable>;

export type Content = Selectable<ContentsTable>;
export type NewContent = Insertable<ContentsTable>;
export type ContentUpdate = Updateable<ContentsTable>;
