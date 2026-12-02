import type { DB } from '../../db/database.js';
import { turkishOrder } from '../../shared/sql.js';

export function listTeam(db: DB) {
  return db.selectFrom('users').select(['id', 'name']).orderBy(turkishOrder('name')).execute();
}
