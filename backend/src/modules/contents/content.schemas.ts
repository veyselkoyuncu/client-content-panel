import { z } from 'zod';
import { optionalText, optionalUrl, searchQuery } from '../../shared/schemas.js';
import { CONTENT_PLATFORMS, CONTENT_STATUSES, CONTENT_TYPES, type ContentPlatform } from './content.constants.js';

const clientId = z.uuid({ error: 'Müşteri seçin.' });

const title = z
  .string({ error: 'Başlık zorunludur.' })
  .trim()
  .min(3, { error: 'Başlık en az 3 karakter olmalıdır.' })
  .max(200, { error: 'Başlık en fazla 200 karakter olabilir.' });

const type = z.enum(CONTENT_TYPES, { error: 'Geçerli bir içerik türü seçin.' });
const status = z.enum(CONTENT_STATUSES, { error: 'Geçerli bir durum seçin.' });
const platform = z.enum(CONTENT_PLATFORMS, { error: 'Geçerli bir platform seçin.' });

const isPlatform = (value: string): value is ContentPlatform => (CONTENT_PLATFORMS as readonly string[]).includes(value);

// Errors stay on the `platforms` field, and the list is stored without duplicates in a fixed order.
const platforms = z
  .array(z.string().meta({ enum: [...CONTENT_PLATFORMS] }), { error: 'Platformlar liste olarak gönderilmelidir.' })
  .refine((values) => values.every(isPlatform), { error: 'Geçerli platformlar seçin.' })
  .transform((values) => CONTENT_PLATFORMS.filter((value) => values.includes(value)));

const assigneeId = z
  .uuid({ error: 'Geçerli bir kişi seçin.' })
  .nullish()
  .transform((value) => value ?? null);

const dueDate = z.iso
  .date({ error: 'Geçerli bir tarih girin (YYYY-AA-GG).' })
  .nullish()
  .transform((value) => value ?? null);

export const createContentSchema = z.object({
  clientId,
  title,
  type,
  platforms: platforms.default([]),
  assigneeId,
  status: status.default('draft'),
  body: optionalText(10000),
  link: optionalUrl(2048),
  dueDate,
});

export const updateContentSchema = z
  .object({ clientId, title, type, platforms, assigneeId, status, body: optionalText(10000), link: optionalUrl(2048), dueDate })
  .partial();

export const updateStatusSchema = z.object({ status });

export const CONTENT_SORTS = ['dueDate', '-updatedAt', '-createdAt', 'title'] as const;

export const listContentsQuerySchema = z.object({
  status: status.optional(),
  clientId: z.uuid({ error: 'Geçersiz müşteri.' }).optional(),
  type: type.optional(),
  platform: platform.optional(),
  // `me` is the signed-in user, `none` the unassigned contents.
  assignee: z
    .union([z.literal('me'), z.literal('none'), z.uuid()], { error: 'Geçersiz sorumlu filtresi.' })
    .optional(),
  q: searchQuery,
  sort: z.enum(CONTENT_SORTS, { error: 'Geçersiz sıralama.' }).default('-updatedAt'),
  page: z.coerce.number({ error: 'Geçersiz sayfa.' }).int().min(1, { error: 'Geçersiz sayfa.' }).optional(),
  pageSize: z.coerce
    .number({ error: 'Geçersiz sayfa boyutu.' })
    .int()
    .min(1, { error: 'Geçersiz sayfa boyutu.' })
    .max(100, { error: 'Sayfa boyutu en fazla 100 olabilir.' })
    .default(20),
});

export type CreateContentInput = z.infer<typeof createContentSchema>;
export type UpdateContentInput = z.infer<typeof updateContentSchema>;
export type ListContentsQuery = z.infer<typeof listContentsQuerySchema>;
