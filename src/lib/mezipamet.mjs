import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

/**
 * Zpracuje položky souběžně, nejvýš tolik najednou, kolik má počítač jader (Vercel 2).
 * Jeden převod vytíží jedno jádro, takže víc naráz by nic nezrychlilo, jen zabralo paměť.
 */
export async function soubezne(polozky, zpracovat) {
  const fronta = polozky[Symbol.iterator]();
  await Promise.all(Array.from({ length: availableParallelism() }, async () => {
    for (const p of fronta) await zpracovat(p);
  }));
}

/**
 * Mezipaměť hotových fotek, aby se při každém nasazení nepřeváděly všechny znovu.
 * Leží v node_modules/.cache, protože node_modules Vercel mezi nasazeními uchovává.
 * Klíč je otisk obsahu fotky, nastavení převodu a verze sharpu: změněná fotka nebo jiná kvalita
 * se převede znovu sama. Smazat ji jde kdykoli, příští sestavení ji jen znovu naplní.
 */
export function mezipamet(nazev, nastaveni) {
  const slozka = fileURLToPath(new URL(`../../node_modules/.cache/fotky/${nazev}/`, import.meta.url));
  const verze = JSON.stringify([nastaveni, sharp.versions]);
  const pouzite = new Set();
  let zCache = 0, nove = 0;
  return {
    /** Vrátí uložený výsledek pro daný vstup, nebo ho spočítá funkcí `prevod` (vrací Buffer) a uloží. */
    async ziskat(vstup, varianta, prevod) {
      const klic = createHash('sha256').update(`${verze}\n${varianta}\n`).update(vstup).digest('hex');
      pouzite.add(klic);
      try {
        const data = await readFile(join(slozka, klic));
        zCache++;
        return data;
      } catch { /* ještě není uložený */ }
      const data = await prevod();
      const poradi = ++nove;
      try {
        await mkdir(slozka, { recursive: true });
        // Zápis přes dočasný soubor: přerušené sestavení nenechá v mezipaměti půlku fotky. Číslo v názvu odliší dvě stejné fotky převáděné naráz.
        const docasny = join(slozka, `${klic}.${poradi}.tmp`);
        await writeFile(docasny, data);
        await rename(docasny, join(slozka, klic));
      } catch { /* bez mezipaměti se web sestaví taky, jen pomaleji */ }
      return data;
    },
    /** Smaže výsledky, které toto sestavení nepoužilo (smazané fotky, staré nastavení), a vrátí souhrn do logu. */
    async uklidit() {
      let polozky = [];
      try { polozky = await readdir(slozka); } catch {}
      for (const p of polozky) if (!pouzite.has(p)) await rm(join(slozka, p), { force: true });
      return `${zCache} z mezipaměti, ${nove} nově převedeno`;
    },
  };
}
