// @ts-check
import { defineConfig } from 'astro/config';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, extname, relative, sep } from 'node:path';
import sharp from 'sharp';
import sitemap from '@astrojs/sitemap';
import { satteri } from '@astrojs/markdown-satteri';
import { readFileSync } from 'node:fs';
import { bezpecnyMarkdown, jeHttpsOdkaz } from './src/lib/bezpecnost.mjs';
import { mezipamet, soubezne } from './src/lib/mezipamet.mjs';

/**
 * Fotky nahrané členy přes správu webu (public/media/uploads) bývají přímo z telefonu (5–10 MB).
 * Po sestavení je ve výstupu zmenšíme na max. 2000 px a znovu zkomprimujeme. Název a formát
 * souboru zůstávají, takže odkazy v textech platí dál. Originály v repozitáři se nemění.
 * Fotky, které zmenšil už prohlížeč při nahrání (src/cms/fotky.ts), se nechávají být: další komprese by jen ubrala kvalitu a čas.
 * Hotové fotky se berou z mezipaměti (src/lib/mezipamet.mjs), převádějí se jen nové.
 */
function zmensitFotky() {
  const MAX = 2000;
  /** Do kolika bajtů se nechá být soubor, který rozměrem nepřesahuje MAX. JPG z prohlížeče mívají do 1,5 MB. */
  const STACI = { '.jpg': 2_500_000, '.jpeg': 2_500_000, '.png': 600_000, '.webp': 600_000 };
  const PNG = { compressionLevel: 9, palette: true };
  const WEBP = { quality: 82 };
  const JPEG = { quality: 82, mozjpeg: true };
  return {
    name: 'zmensit-fotky',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const slozka = join(fileURLToPath(dir), 'media', 'uploads');
        let soubory = [];
        try { soubory = await readdir(slozka); } catch { return; }
        const cache = mezipamet('zmensene', { MAX, PNG, WEBP, JPEG });
        await soubezne(soubory, async (nazev) => {
          const ext = extname(nazev).toLowerCase();
          if (!(ext in STACI)) return;
          const cesta = join(slozka, nazev);
          try {
            const vstup = await readFile(cesta);
            const pred = vstup.length;
            const obr = sharp(vstup, { failOn: 'none' }).rotate();
            const { width = 0, height = 0 } = await obr.metadata();
            if (Math.max(width, height) <= MAX && pred < STACI[ext]) return;
            const data = await cache.ziskat(vstup, ext, () => {
              const zmenseny = obr.resize(MAX, MAX, { fit: 'inside', withoutEnlargement: true });
              return (ext === '.png' ? zmenseny.png(PNG) : ext === '.webp' ? zmenseny.webp(WEBP) : zmenseny.jpeg(JPEG)).toBuffer();
            });
            if (data.length < pred) {
              await writeFile(cesta, data);
              logger.info(`${nazev}: ${Math.round(pred / 1024)} kB → ${Math.round(data.length / 1024)} kB`);
            }
          } catch (e) {
            logger.warn(`${nazev}: nepodařilo se zmenšit (${e instanceof Error ? e.message : e})`);
          }
        });
        logger.info(`Zmenšení: ${await cache.uklidit()}`);
      },
    },
  };
}

/**
 * Všechny fotky z /media se na webu načítají jako WebP (o 60–80 % menší než JPG), aby web byl rychlý i na pomalém internetu.
 * Po sestavení se ke každému JPG/PNG v dist/media vytvoří:
 *   název.webp                  – max. 1600 px (zvětšení v galerii, odkazy na plnou velikost),
 *   název-400/-600/-800/-1200.webp   – menší velikosti; <img> je dostane přes srcset a prohlížeč si vybere podle
 *                                 šířky displeje (sizes v šabloně, jinak celá šířka).
 * V HTML se odkazy na /media/*.jpg|png v src, href a data-full přepíšou na .webp a prvek dostane data-ext s původní příponou;
 * <img> navíc dostane width/height, aby se místo pro obrázek vyhradilo dřív, než se stáhne.
 * Originály zůstávají vedle: sdílení na sociálních sítích (og:image) a JSON-LD je dál používají, a skript v Layout.astro
 * na ně přepne prohlížeče bez WebP (Safari 13 a starší). Nové fotky nahrané přes správu webu se převedou samy.
 * Už převedené fotky se berou z mezipaměti (src/lib/mezipamet.mjs).
 */
function webpObrazky() {
  const VELKY = 1600;
  const MENSI = [400, 600, 800, 1200];
  const RASTR = /\.(jpe?g|png)$/i;
  const WEBP = { quality: 78, effort: 5 };
  return {
    name: 'webp-obrazky',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const koren = fileURLToPath(dir);
        const projit = async (slozka) => {
          let polozky = [];
          try { polozky = await readdir(slozka, { withFileTypes: true }); } catch { return []; }
          const vysledek = [];
          for (const p of polozky) {
            const cesta = join(slozka, p.name);
            if (p.isDirectory()) vysledek.push(...(await projit(cesta)));
            else vysledek.push(cesta);
          }
          return vysledek;
        };
        // 1) Převod fotek
        let pred = 0, po = 0, pocet = 0;
        const cache = mezipamet('webp', { ...WEBP, postup: 'přímo z originálu' }); // při změně postupu převodu změň i text, ať se fotky převedou znovu
        const rozmery = new Map(); // /media/…/nazev → [šířka, výška] velké WebP (pro width/height v <img>, ať stránka neposkakuje)
        await soubezne((await projit(join(koren, 'media'))).filter((c) => RASTR.test(c)), async (cesta) => {
          const zaklad = cesta.replace(RASTR, '');
          try {
            const original = await readFile(cesta);
            for (const [max, cil] of [[VELKY, `${zaklad}.webp`], ...MENSI.map((m) => [m, `${zaklad}-${m}.webp`])]) {
              // Každá velikost přímo z originálu: uložit si mezitím natočenou kopii by fotku zbytečně zkomprimovalo o jednou víc.
              const data = await cache.ziskat(original, `${max}`, () => sharp(original, { failOn: 'none' }).rotate()
                .resize(max, max, { fit: 'inside', withoutEnlargement: true }).webp(WEBP).toBuffer());
              await writeFile(cil, data);
              if (max === VELKY) {
                pred += original.length; po += data.length; pocet++;
                const { width, height } = await sharp(data).metadata();
                rozmery.set('/' + relative(koren, zaklad).split(sep).join('/'), [width, height]);
              }
            }
          } catch (e) {
            logger.warn(`${cesta}: WebP se nepodařilo vytvořit (${e instanceof Error ? e.message : e})`);
          }
        });
        logger.info(`WebP: ${pocet} fotek, ${Math.round(pred / 1024)} kB → ${Math.round(po / 1024)} kB (velikosti: ${await cache.uklidit()})`);
        // 2) Přepis odkazů v HTML (mimo správu webu /admin)
        const odkaz = /(\s(?:src|href|data-full)=")(\/media\/[^"]+?)\.(jpe?g|png)"/gi;
        let prepsano = 0;
        for (const soubor of (await projit(koren)).filter((c) => c.endsWith('.html') && !c.includes(`${join(koren, 'admin')}`))) {
          const html = await readFile(soubor, 'utf8');
          const novy = html.replace(/<(img|a|button|div|figure)\b[^>]*>/gi, (tag, jmeno) => {
            let ext = '';
            let t = tag.replace(odkaz, (_, atr, cesta, pripona) => { ext ||= pripona; return `${atr}${cesta}.webp"`; });
            if (!ext) return tag;
            prepsano++;
            if (jmeno.toLowerCase() === 'img' && !/\ssrcset=/i.test(t)) {
              const src = t.match(/\ssrc="([^"]+)\.webp"/i);
              const r = src && rozmery.get(src[1]);
              if (r && !/\swidth=/i.test(t)) t = t.replace(/\ssrc="/i, ` width="${r[0]}" height="${r[1]}" src="`);
              if (src) t = t.replace(/\ssrc="/i, ` srcset="${MENSI.map((m) => `${src[1]}-${m}.webp ${m}w`).join(', ')}, ${src[1]}.webp ${VELKY}w" src="`);
            }
            return t.replace(/\s*(\/?)>$/, ` data-ext="${ext}"$1>`);
          });
          if (novy !== html) await writeFile(soubor, novy);
        }
        logger.info(`WebP: přepsáno ${prepsano} odkazů v HTML`);
      },
    },
  };
}

/**
 * Kontrola obsahu ze správy webu před sestavením. Když člen zadá do odkazu na Facebook nebo mapu
 * něco jiného než https:// adresu, nebo nahraje soubor, který není obrázek, sestavení skončí chybou
 * a na webu zůstane předchozí verze (správa webu ukáže neúspěšné nasazení).
 */
function kontrolaObsahu() {
  const OBRAZKY = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif'];
  return {
    name: 'kontrola-obsahu',
    hooks: {
      'astro:config:setup': async () => {
        const chyby = [];
        for (const soubor of ['src/data/web.json']) {
          const { kontakt = {} } = JSON.parse(readFileSync(new URL(soubor, import.meta.url), 'utf8'));
          for (const pole of ['facebook', 'mapUrl']) {
            if (kontakt[pole] && !jeHttpsOdkaz(kontakt[pole])) chyby.push(`${soubor}: kontakt.${pole} musí začínat https://`);
          }
        }
        let nahrane = [];
        try { nahrane = await readdir(new URL('./public/media/uploads/', import.meta.url)); } catch {}
        for (const nazev of nahrane) {
          if (extname(nazev).toLowerCase() === '.mp4') continue; // videa do galerie
          if (!OBRAZKY.includes(extname(nazev).toLowerCase())) chyby.push(`public/media/uploads/${nazev}: povolené jsou jen obrázky (${OBRAZKY.join(', ')}) a videa .mp4`);
        }
        if (chyby.length) throw new Error(`Obsah webu neprošel kontrolou:\n- ${chyby.join('\n- ')}`);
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
  integrations: [kontrolaObsahu(), sitemap({ filter: (adresa) => !adresa.includes('/admin/'), i18n: { defaultLocale: 'cs', locales: { cs: 'cs-CZ', pl: 'pl-PL' } } }), zmensitFotky(), webpObrazky()],
  // Texty ze správy webu: HTML se nevykreslí (zobrazí se jako text) a nebezpečné odkazy se zahodí.
  markdown: { processor: satteri({ hastPlugins: [bezpecnyMarkdown] }) },
});
