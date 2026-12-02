import { type Kysely, sql } from 'kysely';

/**
 * Assignee changes become `assigned` events with the previous and new person. Names are copied so the history
 * still reads correctly after a user is removed.
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    ALTER TABLE content_status_events
      ADD COLUMN from_assignee_id uuid REFERENCES users(id) ON DELETE SET NULL,
      ADD COLUMN from_assignee_name varchar(120),
      ADD COLUMN to_assignee_id uuid REFERENCES users(id) ON DELETE SET NULL,
      ADD COLUMN to_assignee_name varchar(120),
      DROP CONSTRAINT content_status_events_action_check,
      ADD CONSTRAINT content_status_events_action_check
        CHECK (action IN ('created', 'status_changed', 'deleted', 'assigned')),
      DROP CONSTRAINT content_status_events_deleted_has_no_target,
      ADD CONSTRAINT content_status_events_target_status
        CHECK ((action IN ('deleted', 'assigned')) = (to_status IS NULL)),
      -- Several events written in one transaction (create + assign) keep their order.
      ALTER COLUMN created_at SET DEFAULT clock_timestamp()
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DELETE FROM content_status_events WHERE action = 'assigned'`.execute(db);
  await sql`
    ALTER TABLE content_status_events
      ALTER COLUMN created_at SET DEFAULT now(),
      DROP CONSTRAINT content_status_events_target_status,
      ADD CONSTRAINT content_status_events_deleted_has_no_target CHECK ((action = 'deleted') = (to_status IS NULL)),
      DROP CONSTRAINT content_status_events_action_check,
      ADD CONSTRAINT content_status_events_action_check CHECK (action IN ('created', 'status_changed', 'deleted')),
      DROP COLUMN from_assignee_id,
      DROP COLUMN from_assignee_name,
      DROP COLUMN to_assignee_id,
      DROP COLUMN to_assignee_name
  `.execute(db);
}
