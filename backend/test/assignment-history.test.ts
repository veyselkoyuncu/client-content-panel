import { describe, expect, it } from 'vitest';
import { setupTestApp } from './helpers.js';

const { db, request, createClient, createContent } = setupTestApp();

async function addTeamMember(name: string) {
  const row = await db
    .insertInto('users')
    .values({ email: `${name.toLowerCase().replace(/\s/g, '.')}@panel.local`, name, passwordHash: null })
    .returning('id')
    .executeTakeFirstOrThrow();
  return row.id;
}

interface Event {
  action: string;
  toStatus: string | null;
  fromAssignee: { id: string | null; name: string } | null;
  toAssignee: { id: string | null; name: string } | null;
}

const history = async (id: string) => (await request('GET', `/api/contents/${id}/history`)).body.data as Event[];

describe('assignment history', () => {
  it('records the first assignee right after creation', async () => {
    const client = await createClient('Deniz Kahve');
    const burcu = await addTeamMember('Burcu Tan');
    const content = await createContent(client.id, { assigneeId: burcu });

    const events = await history(content.id);
    expect(events.map((e) => e.action)).toEqual(['assigned', 'created']);
    expect(events[0]).toMatchObject({ toStatus: null, fromAssignee: null, toAssignee: { id: burcu, name: 'Burcu Tan' } });
  });

  it('records reassigning and unassigning, but not unrelated updates', async () => {
    const client = await createClient('Atlas Mobilya');
    const burcu = await addTeamMember('Burcu Tan');
    const emre = await addTeamMember('Emre Çelik');
    const content = await createContent(client.id, { assigneeId: burcu });

    await request('PATCH', `/api/contents/${content.id}`, { title: 'Yeni başlık' });
    await request('PATCH', `/api/contents/${content.id}`, { assigneeId: burcu });
    await request('PATCH', `/api/contents/${content.id}`, { assigneeId: emre });
    await request('PATCH', `/api/contents/${content.id}`, { assigneeId: null });

    const assigned = (await history(content.id)).filter((e) => e.action === 'assigned');
    expect(assigned.map((e) => [e.fromAssignee?.name ?? null, e.toAssignee?.name ?? null])).toEqual([
      ['Emre Çelik', null],
      ['Burcu Tan', 'Emre Çelik'],
      [null, 'Burcu Tan'],
    ]);
  });

  it('records a status change and a reassignment made in one update as two events', async () => {
    const client = await createClient('Kuzey Otomotiv');
    const kerem = await addTeamMember('Kerem Aksu');
    const content = await createContent(client.id);

    await request('PATCH', `/api/contents/${content.id}`, { status: 'in_review', assigneeId: kerem });
    expect((await history(content.id)).map((e) => e.action)).toEqual(['assigned', 'status_changed', 'created']);
  });

  it('filters assignment events on the activity page and keeps them out of status filters', async () => {
    const client = await createClient('Lina Kozmetik');
    const burcu = await addTeamMember('Burcu Tan');
    await createContent(client.id, { assigneeId: burcu });

    const assigned = await request('GET', '/api/activity?action=assigned');
    expect(assigned.body.meta.total).toBe(1);
    expect((await request('GET', '/api/activity?status=draft')).body.data.map((e: Event) => e.action)).toEqual(['created']);
  });

  it('keeps the name when the assigned user is removed', async () => {
    const client = await createClient('Pera Hukuk');
    const leaving = await addTeamMember('Ayrılan Kişi');
    const content = await createContent(client.id, { assigneeId: leaving });
    await db.deleteFrom('users').where('id', '=', leaving).execute();

    const [event] = await history(content.id);
    expect(event!.toAssignee).toEqual({ id: null, name: 'Ayrılan Kişi' });
  });
});
