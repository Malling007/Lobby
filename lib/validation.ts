import { z } from 'zod'
import { categories, inputs } from './model'
export const slug = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  .max(64)
  .refine((v) => !['constructor', 'prototype', 'api', 'assets'].includes(v))
export const username = z.string().regex(/^[A-Za-z0-9_]{3,20}$/)
const asset = z
  .string()
  .max(512)
  .refine(
    (v) =>
      !v ||
      /^\/art\/[a-zA-Z0-9_.-]+$/.test(v) ||
      v.startsWith(process.env.NEXT_PUBLIC_SUPABASE_URL + '/storage/v1/object/public/artwork/'),
  )
export const gameSchema = z
  .object({
    slug,
    title: z.string().trim().min(1).max(50),
    description: z.string().trim().min(1).max(240),
    controls: z.string().max(1200),
    categories: z.array(z.enum(categories)).min(1),
    devices: z.array(z.enum(inputs)).min(1),
    cover: asset,
    thumbnail: asset,
    portrait: asset.optional(),
    video: asset.optional(),
    ratio: z.number().min(0.35).max(3),
    release: z.union([z.literal(''), z.iso.date()]),
    version: z.string().regex(/^[a-z0-9._-]{1,30}$/i),
    notes: z.string().max(2000),
    score: z.enum(['high', 'low', 'none']),
    rate: z.number().positive().max(1000000),
    unit: z.string().max(16),
    featured: z.number().int().min(0).max(999),
    status: z.enum(['draft', 'published', 'soon']),
    bundle: z.uuid().optional(),
    runtime: z.string().optional(),
  })
  .refine(
    (g) =>
      g.status === 'draft' ||
      (g.cover && g.thumbnail && (g.status === 'soon' || (g.release && g.controls))),
  )
export const guest = z.record(
  slug,
  z.object({
    last: z.number().positive().max(1e13).optional(),
    seconds: z.number().nonnegative().max(1e8).optional(),
    plays: z.number().int().nonnegative().max(1e7).optional(),
    best: z.number().int().nonnegative().optional(),
    favorite: z.boolean().optional(),
    save: z.unknown().optional(),
  }),
)
