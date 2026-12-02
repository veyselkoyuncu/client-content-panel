import { type Kysely, sql } from 'kysely';

const PLATFORMS = ['instagram', 'linkedin', 'tiktok', 'x', 'facebook', 'youtube'];

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable('contents')
    .addColumn('platforms', sql`text[]`, (col) => col.notNull().defaultTo(sql`'{}'`))
    .execute();

  await sql`
    ALTER TABLE contents
      ADD CONSTRAINT contents_platforms_allowed CHECK (platforms <@ ${sql.lit(`{${PLATFORMS.join(',')}}`)}::text[]),
      ADD CONSTRAINT contents_platforms_social_only CHECK (type = 'social_post' OR cardinality(platforms) = 0)
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable('contents').dropColumn('platforms').execute();
}
