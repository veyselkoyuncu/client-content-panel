import type { Migration } from 'kysely/migration';
import * as initialSchema from './001_initial_schema.js';
import * as addContentLink from './002_add_content_link.js';
import * as contentStatusEvents from './003_content_status_events.js';
import * as contentPlatforms from './004_content_platforms.js';
import * as contentAssignee from './005_content_assignee.js';
import * as eventSnapshot from './006_event_snapshot.js';
import * as assignmentEvents from './007_assignment_events.js';

export const migrations: Record<string, Migration> = {
  '001_initial_schema': initialSchema,
  '002_add_content_link': addContentLink,
  '003_content_status_events': contentStatusEvents,
  '004_content_platforms': contentPlatforms,
  '005_content_assignee': contentAssignee,
  '006_event_snapshot': eventSnapshot,
  '007_assignment_events': assignmentEvents,
};
