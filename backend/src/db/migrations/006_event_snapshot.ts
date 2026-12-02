import { type Kysely, sql } from 'kysely';

/**
 * History outlives the content: events keep the title and client they happened to, and deleting a
 * content leaves its events behind (content_id becomes null) plus a final `deleted` event.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    ALTER TABLE content_status_events
      ADD COLUMN action varchar(20),
      ADD COLUMN content_title varchar(200),
      ADD COLUMN client_id uuid REFERENCES clients(id) ON DELETE SET NULL,
      ADD COLUMN client_name varchar(120)
  `.execute(db);

  await sql`
    UPDATE content_status_events e
    SET action = CASE WHEN e.from_status IS NULL THEN 'created' ELSE 'status_changed' END,
        content_title = c.title,
        client_id = cl.id,
        client_name = cl.name
    FROM contents c JOIN clients cl ON cl.id = c.client_id
    WHERE c.id = e.content_id
  `.execute(db);

  await sql`
    ALTER TABLE content_status_events
      ALTER COLUMN action SET NOT NULL,
      ALTER COLUMN content_title SET NOT NULL,
      ALTER COLUMN client_name SET NOT NULL,
      ADD CONSTRAINT content_status_events_action_check CHECK (action IN ('created', 'status_changed', 'deleted')),
      ALTER COLUMN to_status DROP NOT NULL,
      ADD CONSTRAINT content_status_events_deleted_has_no_target CHECK ((action = 'deleted') = (to_status IS NULL)),
      ALTER COLUMN content_id DROP NOT NULL,
      DROP CONSTRAINT content_status_events_content_id_fkey,
      ADD CONSTRAINT content_status_events_content_id_fkey
        FOREIGN KEY (content_id) REFERENCES contents(id) ON DELETE SET NULL
  `.execute(db);

  await db.schema.createIndex('content_status_events_client_idx').on('content_status_events').column('client_id').execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DELETE FROM content_status_events WHERE content_id IS NULL OR action = 'deleted'`.execute(db);
  await sql`
    ALTER TABLE content_status_events
      DROP CONSTRAINT content_status_events_content_id_fkey,
      ADD CONSTRAINT content_status_events_content_id_fkey
        FOREIGN KEY (content_id) REFERENCES contents(id) ON DELETE CASCADE,
      ALTER COLUMN content_id SET NOT NULL,
      DROP CONSTRAINT content_status_events_deleted_has_no_target,
      ALTER COLUMN to_status SET NOT NULL,
      DROP COLUMN action,
      DROP COLUMN content_title,
      DROP COLUMN client_id,
      DROP COLUMN client_name
  `.execute(db);
}
