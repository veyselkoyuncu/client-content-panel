import type { DB } from '../../db/database.js';
import { isForeignKeyViolation } from '../../shared/db-errors.js';
import { conflict, notFound, validationError } from '../../shared/errors.js';
import { STATUS_LABELS } from '../../shared/labels.js';
import { type ContentStatus, canTransition, INITIAL_STATUSES, PLATFORM_TYPE } from './content.constants.js';
import { toContentResponse } from './content.mapper.js';
import * as repository from './content.repository.js';
import type { CreateContentInput, ListContentsQuery, UpdateContentInput } from './content.schemas.js';

const CONTENT_NOT_FOUND = 'İçerik bulunamadı.';

const clientMissing = () => validationError([{ field: 'clientId', message: 'Seçilen müşteri bulunamadı.' }]);
const assigneeMissing = () => validationError([{ field: 'assigneeId', message: 'Seçilen kişi bulunamadı.' }]);

const ASSIGNEE_FOREIGN_KEY = 'contents_assignee_id_fkey';

const locked = () =>
  conflict('CONTENT_LOCKED', 'Yayındaki içerik düzenlenemez. Değişiklik için önce yayından kaldırın.');

const invalidTransition = (from: ContentStatus, to: ContentStatus) =>
  conflict(
    'INVALID_TRANSITION',
    `${STATUS_LABELS[from]} durumundaki içerik ${STATUS_LABELS[to]} durumuna taşınamaz.`,
  );

/** Turns a missing client or assignee (foreign key violation) into a field error. */
async function withReferenceCheck<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (isForeignKeyViolation(error, ASSIGNEE_FOREIGN_KEY)) {
      throw assigneeMissing();
    }
    if (isForeignKeyViolation(error)) {
      throw clientMissing();
    }
    throw error;
  }
}

async function lockContent(trx: DB, id: string) {
  const row = await repository.findForUpdate(trx, id);
  if (!row) {
    throw notFound(CONTENT_NOT_FOUND);
  }
  return row;
}

async function lockStatus(trx: DB, id: string) {
  return (await lockContent(trx, id)).status;
}

const platformsNotAllowed = () =>
  validationError([{ field: 'platforms', message: 'Platform yalnızca sosyal medya içeriğinde seçilebilir.' }]);

/** `me` is the signed-in user and `none` means unassigned (null); anything else is a user id. */
function resolveAssignee(assignee: string | undefined, userId: string): string | null | undefined {
  if (assignee === 'me') return userId;
  if (assignee === 'none') return null;
  return assignee;
}

export async function listContents(db: DB, { assignee, ...query }: ListContentsQuery, userId: string) {
  const assigneeId = resolveAssignee(assignee, userId);
  const filters = { clientId: query.clientId, type: query.type, platform: query.platform, assigneeId, q: query.q };
  const [rows, statusCounts] = await Promise.all([
    repository.list(db, { ...query, assigneeId }),
    repository.countByStatus(db, filters),
  ]);
  const total = query.status
    ? statusCounts[query.status]
    : statusCounts.draft + statusCounts.in_review + statusCounts.published;
  const pagination = query.page ? { page: query.page, pageSize: query.pageSize } : {};
  return { items: rows.map(toContentResponse), meta: { total, ...pagination, statusCounts } };
}

export async function getContent(db: DB, id: string) {
  const row = await repository.findById(db, id);
  if (!row) {
    throw notFound(CONTENT_NOT_FOUND);
  }
  return toContentResponse(row);
}

export async function createContent(db: DB, input: CreateContentInput, userId: string) {
  if (!INITIAL_STATUSES.includes(input.status)) {
    throw validationError([{ field: 'status', message: 'Yeni içerik Taslak veya Onayda olarak oluşturulabilir.' }]);
  }
  if (input.type !== PLATFORM_TYPE && input.platforms.length > 0) {
    throw platformsNotAllowed();
  }
  const id = await withReferenceCheck(() =>
    db.transaction().execute(async (trx) => {
      const contentId = await repository.insert(trx, input);
      await repository.insertEvent(trx, { contentId, action: 'created', fromStatus: null, toStatus: input.status, userId });
      if (input.assigneeId) {
        await repository.insertEvent(trx, { contentId, action: 'assigned', toAssigneeId: input.assigneeId, userId });
      }
      return contentId;
    }),
  );
  return getContent(db, id);
}

export async function updateContent(db: DB, id: string, input: UpdateContentInput, userId: string) {
  await withReferenceCheck(() =>
    db.transaction().execute(async (trx) => {
      const { status: current, type: currentType, assigneeId: currentAssignee } = await lockContent(trx, id);
      if (current === 'published') {
        throw locked();
      }
      const next = input.status;
      if (next && next !== current && !canTransition(current, next)) {
        throw invalidTransition(current, next);
      }
      const type = input.type ?? currentType;
      if (type !== PLATFORM_TYPE && input.platforms?.length) {
        throw platformsNotAllowed();
      }
      // Leaving the social post type drops the platforms that no longer apply.
      const clearPlatforms = type !== PLATFORM_TYPE && currentType === PLATFORM_TYPE;
      await repository.update(trx, id, clearPlatforms ? { ...input, platforms: [] } : input);
      if (next && next !== current) {
        await repository.insertEvent(trx, { contentId: id, action: 'status_changed', fromStatus: current, toStatus: next, userId });
      }
      if (input.assigneeId !== undefined && input.assigneeId !== currentAssignee) {
        await repository.insertEvent(trx, {
          contentId: id,
          action: 'assigned',
          fromAssigneeId: currentAssignee,
          toAssigneeId: input.assigneeId,
          userId,
        });
      }
    }),
  );
  return getContent(db, id);
}

export async function updateContentStatus(db: DB, id: string, status: ContentStatus, userId: string) {
  await db.transaction().execute(async (trx) => {
    const current = await lockStatus(trx, id);
    if (current === status) {
      return;
    }
    if (!canTransition(current, status)) {
      throw invalidTransition(current, status);
    }
    await repository.update(trx, id, { status });
    await repository.insertEvent(trx, { contentId: id, action: 'status_changed', fromStatus: current, toStatus: status, userId });
  });
  return getContent(db, id);
}

export async function unpublishContent(db: DB, id: string, userId: string) {
  await db.transaction().execute(async (trx) => {
    const current = await lockStatus(trx, id);
    if (current !== 'published') {
      throw conflict('INVALID_TRANSITION', 'Yalnızca yayındaki içerik yayından kaldırılabilir.');
    }
    await repository.update(trx, id, { status: 'draft' });
    await repository.insertEvent(trx, { contentId: id, action: 'status_changed', fromStatus: 'published', toStatus: 'draft', userId });
  });
  return getContent(db, id);
}

export async function deleteContent(db: DB, id: string, userId: string) {
  await db.transaction().execute(async (trx) => {
    const current = await lockStatus(trx, id);
    if (current === 'published') {
      throw locked();
    }
    // The event is written first so it can copy the title and client; deleting then detaches all events.
    await repository.insertEvent(trx, { contentId: id, action: 'deleted', fromStatus: current, toStatus: null, userId });
    await repository.remove(trx, id);
  });
}
