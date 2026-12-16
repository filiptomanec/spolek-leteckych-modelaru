// @ts-check
import { defineConfig } from 'astro/config';
import { readdir, stat, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, extname } from 'node:path';
import sharp from 'sharp';
import sitemap from '@astrojs/sitemap';

/**
 * Fotky nahrané členy přes správu webu (public/media/uploads) bývají přímo z telefonu (5–10 MB).
 * Po sestavení je ve výstupu zmenšíme na max. 2000 px a znovu zkomprimujeme. Název a formát
 * souboru zůstávají, takže odkazy v textech platí dál. Originály v repozitáři se nemění.
 */
function zmensitFotky() {
  const MAX = 2000;
  return {
    name: 'zmensit-fotky',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const slozka = join(fileURLToPath(dir), 'media', 'uploads');
        let soubory = [];
        try { soubory = await readdir(slozka); } catch { return; }
        for (const nazev of soubory) {
          const ext = extname(nazev).toLowerCase();
          if (!['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) continue;
          const cesta = join(slozka, nazev);
          const pred = (await stat(cesta)).size;
          try {
            const obr = sharp(cesta, { failOn: 'none' }).rotate();
            const { width = 0, height = 0 } = await obr.metadata();
            if (Math.max(width, height) <= MAX && pred < 600_000) continue;
            const zmenseny = obr.resize(MAX, MAX, { fit: 'inside', withoutEnlargement: true });
            const data = await (ext === '.png' ? zmenseny.png({ compressionLevel: 9, palette: true })
              : ext === '.webp' ? zmenseny.webp({ quality: 82 })
              : zmenseny.jpeg({ quality: 82, mozjpeg: true })).toBuffer();
            if (data.length < pred) {
              await writeFile(cesta, data);
              logger.info(`${nazev}: ${Math.round(pred / 1024)} kB → ${Math.round(data.length / 1024)} kB`);
            }
          } catch (e) {
            logger.warn(`${nazev}: nepodařilo se zmenšit (${e instanceof Error ? e.message : e})`);
          }
        }
      },
    },
  };
}

// https://astro.build/config
export default defineConfig({
  // Hlavní adresa webu (doména připojená ve Vercelu 16. 12. 2026; www přesměrovává sem).
  // (a stejně tak public/robots.txt a site_url v public/admin/config.yml).
  site: 'https://spolekleteckychmodelaru.cz',
  trailingSlash: 'ignore',
  // Polská verze webu je pod /pl/ se stejnými adresami (src/i18n.ts); sitemap k nim doplní hreflang.
  integrations: [sitemap({ i18n: { defaultLocale: 'cs', locales: { cs: 'cs-CZ', pl: 'pl-PL' } } }), zmensitFotky()],
});
