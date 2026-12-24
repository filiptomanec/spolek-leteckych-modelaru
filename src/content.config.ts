import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import type { Loader } from 'astro/loaders';
import { z } from 'astro/zod';
import { jeAdresaObrazku, jeAdresaVidea } from './lib/bezpecnost.mjs';

/** Cesta k obrázku z CMS: /media/… nebo https://, nic jiného (např. javascript:). */
const obrazek = z.string().refine(jeAdresaObrazku, 'Obrázek musí být soubor na webu (/media/…) nebo https:// adresa');

// Data se zapisují z CMS (public/admin/config.yml). Při změně polí uprav obojí.
// Pole *_pl jsou nepovinné polské překlady (web /pl/); bez nich se ukáže čeština.

/**
 * Glob loader, který navíc převede polský text aktuality nebo akce (pole body_pl, Markdown ve frontmatteru)
 * na HTML do body_pl_html – stejným Markdownem jako hlavní text.
 */
function sPolstinou(base: string): Loader {
  const g = glob({ pattern: '**/[^_]*.md', base });
  return {
    name: 'glob-s-polstinou',
    load: (ctx) => g.load({
      ...ctx,
      parseData: async (props) => {
        const data = await ctx.parseData(props);
        // body_pl_html smí vzniknout jen tady z Markdownu, nikdy přímo z frontmatteru (vkládá se jako HTML).
        delete (data as { body_pl_html?: unknown }).body_pl_html;
        const md = (data as { body_pl?: unknown }).body_pl;
        if (typeof md === 'string' && md.trim()) Object.assign(data, { body_pl_html: (await ctx.renderMarkdown(md)).html });
        return data;
      },
    }),
  };
}

const aktuality = defineCollection({
  loader: sPolstinou('./src/content/aktuality'),
  schema: z.object({
    title: z.string(),
    title_pl: z.string().optional(),
    body_pl: z.string().optional(),
    /** Vyplní loader z body_pl, v CMS se nezadává. */
    body_pl_html: z.string().optional(),
    date: z.coerce.date(),
    category: z.enum(['Pozvánka', 'Brigáda', 'Schůze', 'Informace']).default('Informace'),
    author: z.string().optional(),
    image: obrazek.optional(),
    /** Album z galerie (název souboru bez .md). Prázdné pole z CMS může přijít jako null nebo ''. */
    album: z.string().nullish().transform((v) => v || undefined),
    draft: z.boolean().default(false),
  }),
});

// Čas akce je místní (Europe/Prague), proto ho držíme jako text „RRRR-MM-DDTHH:mm“.
const casAkce = z
  .union([z.string(), z.date()])
  .transform((v) => (v instanceof Date ? v.toISOString().slice(0, 16) : String(v).slice(0, 16)))
  .refine((v) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v), 'Čekám datum ve tvaru 2027-04-10T13:00');

// Akce má vlastní stránku /akce/<id>/ s nepovinným textem a fotkou (pozvánka).
// Se zaškrtnutým do_aktualit se ukáže i mezi aktualitami, seřazená podle data vložení (date).
const akce = defineCollection({
  loader: sPolstinou('./src/content/akce'),
  schema: z.object({
    title: z.string(),
    title_pl: z.string().optional(),
    start: casAkce,
    place: z.string(),
    note: z.string().optional(),
    note_pl: z.string().optional(),
    /** Ukázat akci i mezi aktualitami (a na úvodu). */
    do_aktualit: z.boolean().default(false),
    /** Datum vložení pozvánky (řazení mezi aktualitami); CMS ho vyplní samo. */
    date: z.coerce.date().optional(),
    image: obrazek.optional(),
    body_pl: z.string().optional(),
    /** Vyplní loader z body_pl, v CMS se nezadává. */
    body_pl_html: z.string().optional(),
  }),
});

const galerie = defineCollection({
  loader: glob({ pattern: '**/[^_]*.md', base: './src/content/galerie' }),
  schema: z.object({
    title: z.string(),
    title_pl: z.string().optional(),
    date: z.coerce.date(),
    // Fotky se řadí do roku podle data alba; plakáty mají v galerii vlastní oddíl.
    druh: z.enum(['fotky', 'plakaty']).default('fotky'),
    popis: z.string().optional(),
    popis_pl: z.string().optional(),
    images: z.array(z.object({
      src: obrazek,
      /** Vyplněné u videa; src je pak jeho náhledový obrázek. */
      video: z.string().nullish().transform((v) => v || undefined)
        .refine((v) => !v || jeAdresaVidea(v), 'Video musí být soubor MP4 na webu (/media/….mp4)'),
      alt: z.string().default(''),
      alt_pl: z.string().optional(),
    })).default([]),
  }),
});

// Polské verze stránek jsou ve složce pl/ (id „pl/o-spolku“).
const stranky = defineCollection({
  loader: glob({ pattern: '**/[^_]*.md', base: './src/content/stranky' }),
  schema: z.object({ title: z.string() }),
});

export const collections = { aktuality, akce, galerie, stranky };
