import { sql } from 'kysely';
import type { DB } from '../../db/database.js';
import { containsText } from '../../shared/sql.js';
import type { ContentStatus, EventAction } from '../contents/content.constants.js';

export interface ActivityFilters {
  clientId?: string;
  status?: ContentStatus;
  action?: EventAction;
  q?: string;
}

// Live contents and clients show their current names; deleted ones fall back to the event's snapshot.
const contentTitle = sql<string>`coalesce(c.title, e.content_title)`;
const clientName = sql<string>`coalesce(cl.name, e.client_name)`;

function fromEvents(db: DB) {
  return db
    .selectFrom('contentStatusEvents as e')
    .leftJoin('contents as c', 'c.id', 'e.contentId')
    .leftJoin('clients as cl', 'cl.id', 'e.clientId');
}

function selectEvents(db: DB) {
  return fromEvents(db)
    .leftJoin('users as u', 'u.id', 'e.userId')
    .leftJoin('users as fa', 'fa.id', 'e.fromAssigneeId')
    .leftJoin('users as ta', 'ta.id', 'e.toAssigneeId')
    .select([
      'e.fromAssigneeId',
      sql<string | null>`coalesce(fa.name, e.from_assignee_name)`.as('fromAssigneeName'),
      'e.toAssigneeId',
      sql<string | null>`coalesce(ta.name, e.to_assignee_name)`.as('toAssigneeName'),
      'e.id',
      'e.action',
      'e.fromStatus',
      'e.toStatus',
      'e.createdAt',
      'e.contentId',
      contentTitle.as('contentTitle'),
      'c.status as contentStatus',
      'e.clientId',
      clientName.as('clientName'),
      'u.id as userId',
      'u.name as userName',
    ]);
}

export type EventRow = Awaited<ReturnType<ReturnType<typeof selectEvents>['execute']>>[number];

export function listForContent(db: DB, contentId: string) {
  return selectEvents(db).where('e.contentId', '=', contentId).orderBy('e.createdAt', 'desc').orderBy('e.id').execute();
}

function filtered<Q extends ReturnType<typeof fromEvents>>(query: Q, filters: ActivityFilters): Q {
  let result = query;
  if (filters.clientId) result = result.where('e.clientId', '=', filters.clientId) as Q;
  if (filters.status) result = result.where('e.toStatus', '=', filters.status) as Q;
  if (filters.action) result = result.where('e.action', '=', filters.action) as Q;
  if (filters.q) result = result.where(containsText(contentTitle, filters.q)) as Q;
  return result;
}

export function listActivity(db: DB, filters: ActivityFilters, page: number, pageSize: number) {
  return filtered(selectEvents(db), filters)
    .orderBy('e.createdAt', 'desc')
    .orderBy('e.id')
    .limit(pageSize)
    .offset((page - 1) * pageSize)
    .execute();
}

export async function countActivity(db: DB, filters: ActivityFilters) {
  const row = await filtered(fromEvents(db), filters)
    .select((eb) => eb.cast<number>(eb.fn.countAll(), 'integer').as('count'))
    .executeTakeFirstOrThrow();
  return row.count;
}
