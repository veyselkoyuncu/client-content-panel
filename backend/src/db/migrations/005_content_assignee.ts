import { type Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  // Team members can be assigned to contents without having a password to sign in with.
  await db.schema.alterTable('users').alterColumn('password_hash', (col) => col.dropNotNull()).execute();

  await db.schema
    .alterTable('contents')
    .addColumn('assignee_id', 'uuid', (col) => col.references('users.id').onDelete('set null'))
    .execute();
  await db.schema.createIndex('contents_assignee_id_idx').on('contents').column('assignee_id').execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable('contents').dropColumn('assignee_id').execute();
  await sql`DELETE FROM users WHERE password_hash IS NULL`.execute(db);
  await db.schema.alterTable('users').alterColumn('password_hash', (col) => col.setNotNull()).execute();
}
