import { z } from 'zod';
import { SESSION_COOKIE } from '../modules/auth/auth.guard.js';
import { loginSchema } from '../modules/auth/auth.schemas.js';
import { createClientSchema, listClientsQuerySchema, updateClientSchema } from '../modules/clients/client.schemas.js';
import {
  CONTENT_PLATFORMS,
  CONTENT_STATUSES,
  CONTENT_TYPES,
  EVENT_ACTIONS,
} from '../modules/contents/content.constants.js';
import {
  createContentSchema,
  listContentsQuerySchema,
  updateContentSchema,
  updateStatusSchema,
} from '../modules/contents/content.schemas.js';
import { activityQuerySchema } from '../modules/history/history.schemas.js';

/**
 * The OpenAPI document is assembled here from the same Zod schemas the routes validate with, so request
 * bodies and query parameters cannot drift from the code. Response shapes are written by hand.
 */

type JsonSchema = Record<string, unknown>;

/** Request side of a Zod schema (defaults optional, before transforms), without noise for readers. */
function schemaOf(schema: z.ZodType): JsonSchema {
  const json = z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' }) as JsonSchema;
  return clean(json) as JsonSchema;
}

function clean(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(clean);
  if (value === null || typeof value !== 'object') return value;
  const result: JsonSchema = {};
  for (const [key, child] of Object.entries(value)) {
    if (key === '$schema') continue;
    // Zod's UUID regex is long and says nothing `format: uuid` does not.
    if (key === 'pattern' && (value as JsonSchema).format === 'uuid') continue;
    result[key] = clean(child);
  }
  return result;
}

function queryParameters(schema: z.ZodType) {
  const json = schemaOf(schema) as { properties?: Record<string, JsonSchema>; required?: string[] };
  return Object.entries(json.properties ?? {}).map(([name, property]) => ({
    name,
    in: 'query',
    required: json.required?.includes(name) ?? false,
    schema: property,
  }));
}

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const nullable = (schema: JsonSchema) => ({ anyOf: [schema, { type: 'null' }] });
const idRef = { id: { type: 'string', format: 'uuid' }, name: { type: 'string' } };

const json = (schema: JsonSchema, description = 'Başarılı') => ({
  description,
  content: { 'application/json': { schema } },
});
const data = (schema: JsonSchema) => ({ type: 'object', required: ['data'], properties: { data: schema } });
const list = (item: JsonSchema, meta: JsonSchema) => ({
  type: 'object',
  required: ['data', 'meta'],
  properties: { data: { type: 'array', items: item }, meta },
});
const body = (schema: z.ZodType) => ({ required: true, content: { 'application/json': { schema: schemaOf(schema) } } });

const errors = {
  validation: json(ref('Error'), 'Geçersiz istek (`VALIDATION_ERROR`, alan hataları `details` içinde)'),
  unauthorized: json(ref('Error'), 'Oturum yok ya da süresi dolmuş (`UNAUTHORIZED`)'),
  notFound: json(ref('Error'), 'Kayıt bulunamadı (`NOT_FOUND`)'),
};

const idParameter = { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } };

const components = {
  securitySchemes: {
    session: {
      type: 'apiKey',
      in: 'cookie',
      name: SESSION_COOKIE,
      description: '`POST /api/auth/login` ile alınan httpOnly oturum çerezi. 7 gün geçerlidir.',
    },
  },
  schemas: {
    Error: {
      type: 'object',
      required: ['error'],
      properties: {
        error: {
          type: 'object',
          required: ['code', 'message'],
          properties: {
            code: {
              type: 'string',
              examples: ['VALIDATION_ERROR', 'INVALID_TRANSITION', 'CONTENT_LOCKED', 'NOT_FOUND', 'UNAUTHORIZED'],
            },
            message: { type: 'string', examples: ['Gönderilen bilgiler geçersiz.'] },
            details: {
              type: 'array',
              items: {
                type: 'object',
                properties: { field: { type: 'string' }, message: { type: 'string' } },
              },
            },
          },
        },
      },
    },
    User: {
      type: 'object',
      properties: { id: { type: 'string', format: 'uuid' }, email: { type: 'string' }, name: { type: 'string' } },
    },
    TeamMember: { type: 'object', properties: idRef },
    Client: {
      type: 'object',
      properties: {
        id: { type: 'string', format: 'uuid' },
        name: { type: 'string' },
        contactName: { type: ['string', 'null'] },
        email: { type: ['string', 'null'] },
        phone: { type: ['string', 'null'] },
        website: { type: ['string', 'null'] },
        industry: { type: ['string', 'null'] },
        notes: { type: ['string', 'null'] },
        contentCount: { type: 'integer' },
        draftCount: { type: 'integer' },
        inReviewCount: { type: 'integer' },
        publishedCount: { type: 'integer' },
        nextDueDate: { type: ['string', 'null'], format: 'date' },
        createdAt: { type: 'string', format: 'date-time' },
        updatedAt: { type: 'string', format: 'date-time' },
      },
    },
    Content: {
      type: 'object',
      properties: {
        id: { type: 'string', format: 'uuid' },
        title: { type: 'string' },
        type: { type: 'string', enum: [...CONTENT_TYPES] },
        platforms: { type: 'array', items: { type: 'string', enum: [...CONTENT_PLATFORMS] } },
        status: { type: 'string', enum: [...CONTENT_STATUSES] },
        dueDate: { type: ['string', 'null'], format: 'date' },
        isOverdue: { type: 'boolean', description: 'Teslim tarihi bugünden (Europe/Istanbul) önce ve yayında değil' },
        link: { type: ['string', 'null'] },
        body: { type: ['string', 'null'], description: 'Yalnızca detayda' },
        client: { type: 'object', properties: idRef },
        assignee: nullable({ type: 'object', properties: idRef }),
        createdAt: { type: 'string', format: 'date-time' },
        updatedAt: { type: 'string', format: 'date-time' },
      },
    },
    Event: {
      type: 'object',
      properties: {
        id: { type: 'string', format: 'uuid' },
        action: { type: 'string', enum: [...EVENT_ACTIONS] },
        fromStatus: { type: ['string', 'null'], enum: [...CONTENT_STATUSES, null] },
        toStatus: {
          type: ['string', 'null'],
          enum: [...CONTENT_STATUSES, null],
          description: '`deleted` ve `assigned` için boş',
        },
        fromAssignee: {
          ...nullable({ type: 'object', properties: { id: { type: ['string', 'null'] }, name: { type: 'string' } } }),
          description: 'Yalnızca `assigned`: önceki sorumlu (boşsa atanmamıştı). Kullanıcı silinse de ad kalır.',
        },
        toAssignee: {
          ...nullable({ type: 'object', properties: { id: { type: ['string', 'null'] }, name: { type: 'string' } } }),
          description: 'Yalnızca `assigned`: yeni sorumlu (boşsa atama kaldırıldı).',
        },
        createdAt: { type: 'string', format: 'date-time' },
        user: nullable({ type: 'object', properties: idRef }),
        content: {
          type: 'object',
          description: 'Silinen içerikte `id` ve `status` boştur; başlık olay anındaki haliyle kalır.',
          properties: {
            id: { type: ['string', 'null'], format: 'uuid' },
            title: { type: 'string' },
            status: { type: ['string', 'null'], enum: [...CONTENT_STATUSES, null] },
          },
        },
        client: {
          type: 'object',
          properties: { id: { type: ['string', 'null'], format: 'uuid' }, name: { type: 'string' } },
        },
      },
    },
  },
};

const statusCounts = {
  type: 'object',
  properties: Object.fromEntries(CONTENT_STATUSES.map((status) => [status, { type: 'integer' }])),
};
const pageMeta = {
  type: 'object',
  properties: { total: { type: 'integer' }, page: { type: 'integer' }, pageSize: { type: 'integer' } },
};

const secured = { security: [{ session: [] }] };

const paths = {
  '/api/health': {
    get: {
      tags: ['Sistem'],
      summary: 'Servis ve veritabanı durumu',
      security: [],
      responses: {
        200: json({ type: 'object', properties: { status: { const: 'ok' } } }),
        503: json({ type: 'object', properties: { status: { const: 'unavailable' } } }, 'Veritabanına ulaşılamıyor'),
      },
    },
  },
  '/api/auth/login': {
    post: {
      tags: ['Oturum'],
      summary: 'Giriş yap',
      description: 'Başarılı girişte httpOnly `session` çerezi döner. Hatalı e-posta ve şifre aynı genel mesajı alır.',
      security: [],
      requestBody: body(loginSchema),
      responses: { 200: json(data(ref('User'))), 400: errors.validation, 401: json(ref('Error'), 'Bilgiler hatalı') },
    },
  },
  '/api/auth/logout': {
    post: { tags: ['Oturum'], summary: 'Çıkış yap', security: [], responses: { 204: { description: 'Oturum silindi' } } },
  },
  '/api/auth/me': {
    get: {
      tags: ['Oturum'],
      summary: 'Oturumdaki kullanıcı',
      ...secured,
      responses: { 200: json(data(ref('User'))), 401: errors.unauthorized },
    },
  },
  '/api/users': {
    get: {
      tags: ['Ekip'],
      summary: 'Ekip listesi',
      description: 'Sorumlu seçimi için. Şifresi olmayan üyeler giriş yapamaz ama atanabilir.',
      ...secured,
      responses: { 200: json(list(ref('TeamMember'), pageMeta)), 401: errors.unauthorized },
    },
  },
  '/api/clients': {
    get: {
      tags: ['Müşteriler'],
      summary: 'Müşteriler, durum bazlı içerik sayılarıyla',
      ...secured,
      parameters: queryParameters(listClientsQuerySchema),
      responses: { 200: json(list(ref('Client'), pageMeta)), 400: errors.validation, 401: errors.unauthorized },
    },
    post: {
      tags: ['Müşteriler'],
      summary: 'Müşteri oluştur',
      description: 'Ad, Türkçe büyük/küçük harf kurallarına göre benzersizdir.',
      ...secured,
      requestBody: body(createClientSchema),
      responses: {
        201: json(data(ref('Client')), 'Oluşturuldu'),
        400: errors.validation,
        401: errors.unauthorized,
        409: json(ref('Error'), 'Aynı adda müşteri var'),
      },
    },
  },
  '/api/clients/{id}': {
    parameters: [idParameter],
    get: {
      tags: ['Müşteriler'],
      summary: 'Müşteri detayı',
      ...secured,
      responses: { 200: json(data(ref('Client'))), 401: errors.unauthorized, 404: errors.notFound },
    },
    patch: {
      tags: ['Müşteriler'],
      summary: 'Müşteri güncelle',
      ...secured,
      requestBody: body(updateClientSchema),
      responses: {
        200: json(data(ref('Client'))),
        400: errors.validation,
        401: errors.unauthorized,
        404: errors.notFound,
        409: json(ref('Error'), 'Aynı adda müşteri var'),
      },
    },
    delete: {
      tags: ['Müşteriler'],
      summary: 'İçeriği olmayan müşteriyi sil',
      ...secured,
      responses: {
        204: { description: 'Silindi' },
        401: errors.unauthorized,
        404: errors.notFound,
        409: json(ref('Error'), 'Müşterinin içerikleri var'),
      },
    },
  },
  '/api/contents': {
    get: {
      tags: ['İçerikler'],
      summary: 'İçerikler',
      description:
        '`meta.total` filtrelenmiş toplamı, `meta.statusCounts` durum dışındaki filtrelere göre sayıları verir. ' +
        '`page` verilmezse tüm sonuç döner. `assignee`: `me`, `none` ya da kullanıcı id.',
      ...secured,
      parameters: queryParameters(listContentsQuerySchema),
      responses: {
        200: json(list(ref('Content'), { ...pageMeta, properties: { ...pageMeta.properties, statusCounts } })),
        400: errors.validation,
        401: errors.unauthorized,
      },
    },
    post: {
      tags: ['İçerikler'],
      summary: 'İçerik oluştur',
      description: 'Yeni içerik `draft` ya da `in_review` başlar. Platformlar yalnızca `social_post` için seçilebilir.',
      ...secured,
      requestBody: body(createContentSchema),
      responses: { 201: json(data(ref('Content')), 'Oluşturuldu'), 400: errors.validation, 401: errors.unauthorized },
    },
  },
  '/api/contents/{id}': {
    parameters: [idParameter],
    get: {
      tags: ['İçerikler'],
      summary: 'İçerik detayı',
      ...secured,
      responses: { 200: json(data(ref('Content'))), 401: errors.unauthorized, 404: errors.notFound },
    },
    patch: {
      tags: ['İçerikler'],
      summary: 'İçerik güncelle',
      description: 'Gönderilmeyen alanlar değişmez; `null` alanı temizler. Yayındaki içerik düzenlenemez.',
      ...secured,
      requestBody: body(updateContentSchema),
      responses: {
        200: json(data(ref('Content'))),
        400: errors.validation,
        401: errors.unauthorized,
        404: errors.notFound,
        409: json(ref('Error'), '`CONTENT_LOCKED` ya da `INVALID_TRANSITION`'),
      },
    },
    delete: {
      tags: ['İçerikler'],
      summary: 'İçerik sil',
      description: 'Geçmiş silinmez; silen kullanıcıyla bir `deleted` olayı eklenir. Yayındaki içerik silinemez.',
      ...secured,
      responses: {
        204: { description: 'Silindi' },
        401: errors.unauthorized,
        404: errors.notFound,
        409: json(ref('Error'), '`CONTENT_LOCKED`'),
      },
    },
  },
  '/api/contents/{id}/status': {
    parameters: [idParameter],
    patch: {
      tags: ['İçerikler'],
      summary: 'Durumu değiştir',
      description: 'İzin verilen geçişler: `draft → in_review`, `in_review → draft | published`.',
      ...secured,
      requestBody: body(updateStatusSchema),
      responses: {
        200: json(data(ref('Content'))),
        400: errors.validation,
        401: errors.unauthorized,
        404: errors.notFound,
        409: json(ref('Error'), '`INVALID_TRANSITION`'),
      },
    },
  },
  '/api/contents/{id}/unpublish': {
    parameters: [idParameter],
    post: {
      tags: ['İçerikler'],
      summary: 'Yayından kaldır',
      description: 'Yayındaki içeriği taslağa döndürür; kilitten çıkmanın tek yolu.',
      ...secured,
      responses: {
        200: json(data(ref('Content'))),
        401: errors.unauthorized,
        404: errors.notFound,
        409: json(ref('Error'), 'İçerik yayında değil (`INVALID_TRANSITION`)'),
      },
    },
  },
  '/api/contents/{id}/history': {
    parameters: [idParameter],
    get: {
      tags: ['Hareketler'],
      summary: 'İçeriğin geçmişi (en yeni önce)',
      ...secured,
      responses: {
        200: json(data({ type: 'array', items: ref('Event') })),
        401: errors.unauthorized,
        404: errors.notFound,
      },
    },
  },
  '/api/activity': {
    get: {
      tags: ['Hareketler'],
      summary: 'Tüm hareketler',
      description: 'Silinen içeriklerin olayları dahil. `status` yeni duruma, `action` hareket türüne göre süzer.',
      ...secured,
      parameters: queryParameters(activityQuerySchema),
      responses: { 200: json(list(ref('Event'), pageMeta)), 400: errors.validation, 401: errors.unauthorized },
    },
  },
  '/api/dashboard/summary': {
    get: {
      tags: ['Özet'],
      summary: 'Özet ekranı',
      description: 'Toplamlar, durum sayıları, geciken içerik sayısı, her durumdaki son içerikler ve yaklaşan teslimler.',
      ...secured,
      responses: {
        200: json(
          data({
            type: 'object',
            properties: {
              totalClients: { type: 'integer' },
              totalContents: { type: 'integer' },
              contentsByStatus: statusCounts,
              overdueCount: { type: 'integer' },
              latestByStatus: {
                type: 'object',
                properties: Object.fromEntries(
                  CONTENT_STATUSES.map((status) => [status, { type: 'array', items: ref('Content') }]),
                ),
              },
              attention: { type: 'array', items: ref('Content') },
            },
          }),
        ),
        401: errors.unauthorized,
      },
    },
  },
};

export function buildOpenApiDocument() {
  return {
    openapi: '3.1.0',
    info: {
      title: 'antflow API',
      version: '0.1.0',
      description:
        'Müşteri ve içerik takip paneli API\'si. Tüm yanıtlar JSON; başarıda `{ data }` ya da `{ data, meta }`, ' +
        'hatada `{ error: { code, message, details? } }`. Oturum gerektiren uçlar için önce `POST /api/auth/login`.',
    },
    tags: [
      { name: 'Sistem' },
      { name: 'Oturum' },
      { name: 'Ekip' },
      { name: 'Müşteriler' },
      { name: 'İçerikler' },
      { name: 'Hareketler' },
      { name: 'Özet' },
    ],
    components,
    paths,
  };
}
