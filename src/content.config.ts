import { defineCollection } from 'astro:content';
import { glob, file } from 'astro/loaders';
import { z } from 'astro/zod';

// Data se zapisují z CMS (public/admin/config.yml). Při změně polí uprav obojí.

const aktuality = defineCollection({
  loader: glob({ pattern: '**/[^_]*.md', base: './src/content/aktuality' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    category: z.enum(['Pozvánka', 'Brigáda', 'Schůze', 'Informace']).default('Informace'),
    author: z.string().optional(),
    image: z.string().optional(),
    draft: z.boolean().default(false),
  }),
});

// Čas akce je místní (Europe/Prague), proto ho držíme jako text „RRRR-MM-DDTHH:mm“.
const casAkce = z
  .union([z.string(), z.date()])
  .transform((v) => (v instanceof Date ? v.toISOString().slice(0, 16) : String(v).slice(0, 16)))
  .refine((v) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v), 'Čekám datum ve tvaru 2027-04-10T13:00');

const akce = defineCollection({
  loader: glob({ pattern: '**/[^_]*.md', base: './src/content/akce' }),
  schema: z.object({
    title: z.string(),
    start: casAkce,
    place: z.string(),
    note: z.string().optional(),
  }),
});

const galerie = defineCollection({
  loader: glob({ pattern: '**/[^_]*.md', base: './src/content/galerie' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    images: z.array(z.object({ src: z.string(), alt: z.string().default('') })).default([]),
  }),
});

const stranky = defineCollection({
  loader: glob({ pattern: '**/[^_]*.md', base: './src/content/stranky' }),
  schema: z.object({ title: z.string() }),
});

export const collections = { aktuality, akce, galerie, stranky };
