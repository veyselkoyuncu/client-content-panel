import { describe, expect, it } from 'vitest';
import { setupTestApp } from './helpers.js';

const { app } = setupTestApp();

const METHODS = ['get', 'post', 'patch', 'delete'] as const;

async function fetchDocument() {
  const response = await (await app).inject({ method: 'GET', url: '/api/docs/json' });
  return { status: response.statusCode, document: response.json() };
}

/**
 * Every route the app serves under /api, except the docs themselves, as "METHOD /path/{param}".
 * Read from Fastify's route tree, where each nesting level is four characters deep.
 */
async function servedRoutes() {
  const routes: string[] = [];
  const stack: string[] = [];
  const printed = (await app).printRoutes({ commonPrefix: false });
  for (const line of printed.split('\n')) {
    const match = line.match(/^(.*?)[├└]── (\S+) \(([A-Z, ]+)\)$/);
    if (!match) continue;
    const depth = match[1]!.length / 4;
    stack.length = depth;
    stack.push(match[2]!);
    const path = stack.join('');
    if (!path.startsWith('/api/') || path.startsWith('/api/docs')) continue;
    for (const method of match[3]!.split(', ')) {
      if (method !== 'HEAD') routes.push(`${method} ${path.replace(/:(\w+)/g, '{$1}')}`);
    }
  }
  return routes.sort();
}

describe('openapi document', () => {
  it('is served without a session as OpenAPI 3.1', async () => {
    const { status, document } = await fetchDocument();
    expect(status).toBe(200);
    expect(document.openapi).toBe('3.1.0');
    expect(document.components.securitySchemes.session).toMatchObject({ type: 'apiKey', in: 'cookie', name: 'session' });

    const ui = await (await app).inject({ method: 'GET', url: '/api/docs/' });
    expect(ui.statusCode).toBe(200);
    expect(ui.headers['content-type']).toContain('text/html');
  });

  it('documents exactly the routes the app serves', async () => {
    const { document } = await fetchDocument();
    const documented: string[] = [];
    for (const [path, item] of Object.entries(document.paths as Record<string, Record<string, unknown>>)) {
      for (const method of METHODS) {
        if (item[method]) documented.push(`${method.toUpperCase()} ${path}`);
      }
    }
    expect(documented.sort()).toEqual(await servedRoutes());
  });

  it('takes request schemas from the Zod schemas', async () => {
    const { document } = await fetchDocument();
    const create = document.paths['/api/contents'].post.requestBody.content['application/json'].schema;
    expect(create.required).toEqual(expect.arrayContaining(['clientId', 'title', 'type']));
    expect(create.properties.type.enum).toEqual(['social_post', 'blog_post', 'web_page', 'other']);
    expect(create.properties.platforms.items.enum).toContain('instagram');

    const listParams = document.paths['/api/contents'].get.parameters.map((p: { name: string }) => p.name);
    expect(listParams).toEqual(expect.arrayContaining(['status', 'clientId', 'type', 'platform', 'assignee', 'q', 'page']));

    const activityParams = document.paths['/api/activity'].get.parameters.map((p: { name: string }) => p.name);
    expect(activityParams).toContain('action');
  });
});
