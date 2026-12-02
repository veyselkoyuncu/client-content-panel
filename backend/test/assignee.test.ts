import { describe, expect, it } from 'vitest';
import { TEST_USER, setupTestApp } from './helpers.js';

const { db, app, request, createClient, createContent } = setupTestApp();

async function addTeamMember(name: string) {
  const row = await db
    .insertInto('users')
    .values({ email: `${name.toLowerCase().replace(/\s/g, '.')}@panel.local`, name, passwordHash: null })
    .returning('id')
    .executeTakeFirstOrThrow();
  return row.id;
}

describe('content assignee', () => {
  it('lists the team in Turkish order without emails', async () => {
    await addTeamMember('Çağla Er');
    await addTeamMember('Can Bal');
    const { status, body } = await request('GET', '/api/users');
    expect(status).toBe(200);
    expect(body.data.map((u: { name: string }) => u.name)).toEqual(['Can Bal', 'Çağla Er', TEST_USER.name]);
    expect(Object.keys(body.data[0]).sort()).toEqual(['id', 'name']);
  });

  it('assigns, reassigns and clears the assignee', async () => {
    const client = await createClient('Deniz Kahve');
    const burcu = await addTeamMember('Burcu Tan');
    const emre = await addTeamMember('Emre Çelik');

    const created = await request('POST', '/api/contents', {
      clientId: client.id,
      title: 'Kış menüsü lansmanı',
      type: 'blog_post',
      assigneeId: burcu,
    });
    expect(created.status).toBe(201);
    expect(created.body.data.assignee).toEqual({ id: burcu, name: 'Burcu Tan' });

    const id = created.body.data.id;
    const reassigned = await request('PATCH', `/api/contents/${id}`, { assigneeId: emre });
    expect(reassigned.body.data.assignee).toEqual({ id: emre, name: 'Emre Çelik' });

    const untouched = await request('PATCH', `/api/contents/${id}`, { title: 'Kış menüsü lansmanı 2' });
    expect(untouched.body.data.assignee.id).toBe(emre);

    const cleared = await request('PATCH', `/api/contents/${id}`, { assigneeId: null });
    expect(cleared.body.data.assignee).toBeNull();
  });

  it('rejects an unknown or invalid assignee on the assigneeId field', async () => {
    const client = await createClient('Atlas Mobilya');
    const unknown = await request('POST', '/api/contents', {
      clientId: client.id,
      title: 'Showroom duyurusu',
      type: 'blog_post',
      assigneeId: '00000000-0000-4000-8000-000000000000',
    });
    expect(unknown.status).toBe(400);
    expect(unknown.body.error.details).toEqual([{ field: 'assigneeId', message: 'Seçilen kişi bulunamadı.' }]);

    const invalid = await request('POST', '/api/contents', {
      clientId: client.id,
      title: 'Showroom duyurusu',
      type: 'blog_post',
      assigneeId: 'burcu',
    });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.details[0].field).toBe('assigneeId');
  });

  it('filters by me, a person and unassigned, with matching counts', async () => {
    const client = await createClient('Kuzey Otomotiv');
    const me = (await request('GET', '/api/auth/me')).body.data.id as string;
    const kerem = await addTeamMember('Kerem Aksu');
    await createContent(client.id, { title: 'Benim', assigneeId: me });
    await createContent(client.id, { title: 'Keremin', assigneeId: kerem, status: 'in_review' });
    await createContent(client.id, { title: 'Sahipsiz' });

    const titles = async (query: string) => {
      const { body } = await request('GET', `/api/contents?${query}`);
      return { titles: body.data.map((c: { title: string }) => c.title), total: body.meta.total };
    };
    expect(await titles('assignee=me')).toEqual({ titles: ['Benim'], total: 1 });
    expect(await titles(`assignee=${kerem}`)).toEqual({ titles: ['Keremin'], total: 1 });
    expect(await titles('assignee=none')).toEqual({ titles: ['Sahipsiz'], total: 1 });
    expect((await request('GET', '/api/contents?assignee=someone')).status).toBe(400);
  });

  it('clears the assignment when the user is deleted', async () => {
    const client = await createClient('Lina Kozmetik');
    const leaving = await addTeamMember('Ayrılan Kişi');
    const content = await createContent(client.id, { assigneeId: leaving });
    await db.deleteFrom('users').where('id', '=', leaving).execute();
    const { body } = await request('GET', `/api/contents/${content.id}`);
    expect(body.data.assignee).toBeNull();
  });

  it('does not let a team member without a password sign in', async () => {
    await addTeamMember('Burcu Tan');
    const response = await (await app).inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'burcu.tan@panel.local', password: '' },
    });
    expect([400, 401]).toContain(response.statusCode);
    const withPassword = await (await app).inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'burcu.tan@panel.local', password: 'herhangi-bir-sifre' },
    });
    expect(withPassword.statusCode).toBe(401);
  });
});
