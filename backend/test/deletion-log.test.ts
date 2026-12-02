import { describe, expect, it } from 'vitest';
import { TEST_USER, setupTestApp } from './helpers.js';

const { db, request, createClient, createContent } = setupTestApp();

interface Event {
  action: string;
  fromStatus: string | null;
  toStatus: string | null;
  user: { name: string } | null;
  content: { id: string | null; title: string; status: string | null };
  client: { id: string | null; name: string };
}

describe('deletion log', () => {
  it('keeps the history and records who deleted the content', async () => {
    const client = await createClient('Deniz Kahve');
    const content = await createContent(client.id, { title: 'Silinecek içerik', status: 'in_review' });

    expect((await request('DELETE', `/api/contents/${content.id}`)).status).toBe(204);

    const { body } = await request('GET', '/api/activity');
    const events = body.data as Event[];
    // Content can start in review, so it has a single creation event before the deletion.
    expect(events.map((e) => e.action)).toEqual(['deleted', 'created']);
    expect(events[0]).toMatchObject({
      fromStatus: 'in_review',
      toStatus: null,
      user: { name: TEST_USER.name },
      content: { id: null, title: 'Silinecek içerik', status: null },
      client: { id: client.id, name: 'Deniz Kahve' },
    });
    expect(events.every((e) => e.content.id === null)).toBe(true);
  });

  it('filters deleted events and still filters them by client and title', async () => {
    const a = await createClient('Atlas Mobilya');
    const b = await createClient('Kuzey Otomotiv');
    const gone = await createContent(a.id, { title: 'Kış kampanyası' });
    await createContent(b.id, { title: 'Kalan içerik' });
    await request('DELETE', `/api/contents/${gone.id}`);

    const deleted = await request('GET', '/api/activity?action=deleted');
    expect(deleted.body.meta.total).toBe(1);
    expect(deleted.body.data[0].content.title).toBe('Kış kampanyası');

    expect((await request('GET', `/api/activity?clientId=${a.id}`)).body.meta.total).toBe(2);
    expect((await request('GET', '/api/activity?q=KIŞ')).body.meta.total).toBe(2);
    expect((await request('GET', '/api/activity?action=archived')).status).toBe(400);
  });

  it('shows the current title of a live content and the snapshot of a deleted one', async () => {
    const client = await createClient('Lina Kozmetik');
    const content = await createContent(client.id, { title: 'Eski başlık' });
    await request('PATCH', `/api/contents/${content.id}`, { title: 'Yeni başlık' });

    const live = await request('GET', `/api/contents/${content.id}/history`);
    expect(live.body.data[0].content.title).toBe('Yeni başlık');

    await request('DELETE', `/api/contents/${content.id}`);
    const after = await request('GET', '/api/activity');
    expect(after.body.data.map((e: Event) => e.content.title)).toEqual(['Yeni başlık', 'Eski başlık']);
  });

  it('keeps the client name after the client itself is deleted', async () => {
    const client = await createClient('Pera Hukuk');
    const content = await createContent(client.id, { title: 'Bülten' });
    await request('DELETE', `/api/contents/${content.id}`);
    expect((await request('DELETE', `/api/clients/${client.id}`)).status).toBe(204);

    const { body } = await request('GET', '/api/activity');
    expect(body.data[0].client).toEqual({ id: null, name: 'Pera Hukuk' });
  });

  it('does not delete published content or write an event for it', async () => {
    const client = await createClient('Mavi Diş Kliniği');
    const content = await createContent(client.id, { status: 'published' });
    expect((await request('DELETE', `/api/contents/${content.id}`)).status).toBe(409);
    expect((await request('GET', '/api/activity?action=deleted')).body.meta.total).toBe(0);
  });

  it('rejects a deleted event with a target status in the database', async () => {
    const client = await createClient('Ege Butik Otel');
    const content = await createContent(client.id);
    await expect(
      db
        .insertInto('contentStatusEvents')
        .values({
          contentId: content.id,
          action: 'deleted',
          fromStatus: 'draft',
          toStatus: 'draft',
          contentTitle: 'x',
          clientName: 'y',
          userId: null,
        })
        .execute(),
    ).rejects.toThrow(/content_status_events_deleted_has_no_target/);
  });
});
