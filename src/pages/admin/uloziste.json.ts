// Podklady pro ukazatel zaplnění ve správě webu (src/cms/uloziste.ts). Počítají se při každém sestavení webu.
// Podle pole verze pozná stav nasazení (src/cms/nasazeni.ts), kterou změnu živý web už obsahuje.
import { readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { getCollection } from 'astro:content';
import { slovnik } from '../../i18n';
import { obsahAlba } from '../../lib/obsah';

const FOTKA = /\.(jpe?g|png|webp)$/i;
/** Kolik největších alb se ukáže zvlášť; zbytek se sečte. */
const NEJVETSICH = 8;

export async function GET() {
  const t = slovnik('cs');
  const koren = join(process.cwd(), 'public');
  // /media/… → velikost v bajtech
  const soubory = new Map(readdirSync(join(koren, 'media'), { recursive: true, withFileTypes: true })
    .filter((p) => p.isFile())
    .map((p) => {
      const cesta = join(p.parentPath, p.name);
      return ['/' + relative(koren, cesta).split(sep).join('/'), statSync(cesta).size] as const;
    }));
  const soucet = (cesty: Iterable<string>) => [...cesty].reduce((n, c) => n + (soubory.get(c) ?? 0), 0);

  const zbyva = new Set(soubory.keys()); // každý soubor se započítá jen jednou, i když je ve dvou albech
  const alba = (await getCollection('galerie')).map((a) => {
    const vlastni = new Set(a.data.images.flatMap((i) => (i.video ? [i.src, i.video] : [i.src])).filter((c) => zbyva.delete(c)));
    const rok = String(a.data.date.getUTCFullYear());
    return {
      nazev: a.data.title.includes(rok) || a.data.druh === 'plakaty' ? a.data.title : `${a.data.title} (${rok})`,
      obsah: obsahAlba(a, 'cs'),
      bajtu: soucet(vlastni),
    };
  }).filter((a) => a.bajtu).sort((a, b) => b.bajtu - a.bajtu);

  const dalsi = alba.length > NEJVETSICH + 1 ? alba.splice(NEJVETSICH) : [];
  const mimo = [...zbyva].filter((c) => FOTKA.test(c)).length;
  const polozky = [
    ...alba,
    { nazev: 'Další alba', obsah: `počet alb: ${dalsi.length}`, bajtu: dalsi.reduce((n, a) => n + a.bajtu, 0) },
    { nazev: 'Mimo galerii (aktuality, akce, stránky)', obsah: t.pocetFotek(mimo), bajtu: soucet(zbyva) },
  ].filter((p) => p.bajtu);

  return new Response(JSON.stringify({
    cas: new Date().toISOString(),
    verze: process.env.VERCEL_GIT_COMMIT_SHA, // mimo Vercel chybí
    fotek: [...soubory.keys()].filter((c) => FOTKA.test(c)).length,
    bajtu: soucet(soubory.keys()),
    polozky,
  }), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
