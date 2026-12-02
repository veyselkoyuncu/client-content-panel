import { describe, expect, it } from 'vitest';
import { setupTestApp } from './helpers.js';

const { db, request, createClient, createContent } = setupTestApp();

describe('content platforms', () => {
  it('stores platforms of a social post without duplicates in a fixed order', async () => {
    const client = await createClient('Deniz Kahve');
    const { status, body } = await request('POST', '/api/contents', {
      clientId: client.id,
      title: 'Kış menüsü lansmanı',
      type: 'social_post',
      platforms: ['linkedin', 'instagram', 'linkedin'],
    });
    expect(status).toBe(201);
    expect(body.data.platforms).toEqual(['instagram', 'linkedin']);

    const other = await createContent(client.id);
    expect((other as { platforms?: string[] }).platforms).toEqual([]);
  });

  it('rejects unknown platforms on the platforms field', async () => {
    const client = await createClient('Atlas Mobilya');
    const { status, body } = await request('POST', '/api/contents', {
      clientId: client.id,
      title: 'Showroom duyurusu',
      type: 'social_post',
      platforms: ['instagram', 'myspace'],
    });
    expect(status).toBe(400);
    expect(body.error.details).toEqual([{ field: 'platforms', message: 'Geçerli platformlar seçin.' }]);
  });

  it('only allows platforms on social posts', async () => {
    const client = await createClient('Mavi Diş Kliniği');
    const created = await request('POST', '/api/contents', {
      clientId: client.id,
      title: 'Blog yazısı',
      type: 'blog_post',
      platforms: ['instagram'],
    });
    expect(created.status).toBe(400);
    expect(created.body.error.details[0].field).toBe('platforms');

    const blog = await createContent(client.id);
    const updated = await request('PATCH', `/api/contents/${blog.id}`, { platforms: ['x'] });
    expect(updated.status).toBe(400);
  });

  it('clears platforms when the type changes away from social post', async () => {
    const client = await createClient('Kuzey Otomotiv');
    const post = await createContent(client.id, { type: 'social_post', platforms: ['instagram', 'youtube'] });

    const { status, body } = await request('PATCH', `/api/contents/${post.id}`, { type: 'web_page' });
    expect(status).toBe(200);
    expect(body.data.platforms).toEqual([]);
  });

  it('filters by platform and counts with the filter', async () => {
    const client = await createClient('Lina Kozmetik');
    await createContent(client.id, { title: 'Instagram ve TikTok', type: 'social_post', platforms: ['instagram', 'tiktok'] });
    await createContent(client.id, { title: 'Sadece LinkedIn', type: 'social_post', platforms: ['linkedin'] });
    await createContent(client.id, { title: 'Blog' });

    const { body } = await request('GET', '/api/contents?platform=tiktok');
    expect(body.data.map((c: { title: string }) => c.title)).toEqual(['Instagram ve TikTok']);
    expect(body.meta.total).toBe(1);

    expect((await request('GET', '/api/contents?platform=myspace')).status).toBe(400);
  });

  it('is enforced by the database as well', async () => {
    const client = await createClient('Pera Hukuk');
    const blog = await createContent(client.id);
    await expect(
      db.updateTable('contents').set({ platforms: ['instagram'] }).where('id', '=', blog.id).execute(),
    ).rejects.toThrow(/contents_platforms_social_only/);
  });
});
