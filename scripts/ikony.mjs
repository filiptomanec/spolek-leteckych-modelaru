// Vygeneruje ikony (záložka, záložky, plocha telefonu) ze znaku spolku a obrázek pro sdílení ze scripts/og.html.
// Zdroje: scripts/logo-ikona.png = logo s nápisem (bez webové adresy) pro velké ikony na plochu telefonu,
// scripts/znak-ikona.png = logo bez nápisů (dráha + letadlo) pro malou ikonu záložky, kde by nápis byl jen šum.
// Spuštění: node scripts/ikony.mjs  (OG obrázek potřebuje Google Chrome; BEZ_OG=1 ho přeskočí)
import sharp from 'sharp';
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const pub = (p) => root + 'public/' + p;
const znak = await readFile(root + 'scripts/znak-ikona.png');
const logo = await readFile(root + 'scripts/logo-ikona.png');
const POZADI = '#0F3D24';

// Obrázek na tmavě zeleném čtverci; `pomer` = šířka obrázku vůči ikoně, `kulate` = zaoblené rohy (jinak plný čtverec).
async function ikona(size, pomer, kulate = true, zdroj = znak) {
  const sirka = Math.round(size * pomer);
  const img = await sharp(zdroj).resize({ width: sirka }).png().toBuffer();
  const rx = kulate ? (size * 11) / 48 : 0;
  const podklad = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${rx}" fill="${POZADI}"/></svg>`);
  return sharp(podklad).composite([{ input: img, gravity: 'center' }]).png().toBuffer();
}

await writeFile(pub('icon-192.png'), await ikona(192, 0.8, true, logo));
await writeFile(pub('icon-512.png'), await ikona(512, 0.8, true, logo));
await writeFile(pub('icon-maskable-512.png'), await ikona(512, 0.62, false, logo)); // logo uvnitř bezpečné zóny (kruh 80 %)
await writeFile(pub('apple-touch-icon.png'), await ikona(180, 0.84, false, logo));

// favicon.svg: čtverec + znak vložený jako PNG (znak je kreslený, ne vektor).
const svgZnak = (await sharp(znak).resize({ width: 192 }).png({ compressionLevel: 9, palette: true }).toBuffer()).toString('base64');
const { width: zw, height: zh } = await sharp(znak).metadata();
const w = 42, h = Math.round((w * zh / zw) * 10) / 10;
await writeFile(pub('favicon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 48 48"><rect width="48" height="48" rx="11" fill="${POZADI}"/><image x="${(48 - w) / 2}" y="${(48 - h) / 2}" width="${w}" height="${h}" href="data:image/png;base64,${svgZnak}" xlink:href="data:image/png;base64,${svgZnak}"/></svg>\n`);

// favicon.ico pro starší prohlížeče: ICO s vloženými PNG 16/32/48.
const velikosti = [16, 32, 48];
const pngs = await Promise.all(velikosti.map((s) => ikona(s, 0.88)));
const hlavicka = Buffer.alloc(6 + 16 * pngs.length);
hlavicka.writeUInt16LE(0, 0); hlavicka.writeUInt16LE(1, 2); hlavicka.writeUInt16LE(pngs.length, 4);
let offset = hlavicka.length;
pngs.forEach((png, i) => {
  const o = 6 + 16 * i, s = velikosti[i];
  hlavicka.writeUInt8(s, o); hlavicka.writeUInt8(s, o + 1); hlavicka.writeUInt16LE(1, o + 4); hlavicka.writeUInt16LE(32, o + 6);
  hlavicka.writeUInt32LE(png.length, o + 8); hlavicka.writeUInt32LE(offset, o + 12); offset += png.length;
});
await writeFile(pub('favicon.ico'), Buffer.concat([hlavicka, ...pngs]));

// Obrázek pro sdílení 1200×630 (Chrome headless vyrenderuje scripts/og.html s písmy Barlow Condensed a JetBrains Mono).
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
if (process.env.BEZ_OG) console.log('OG obrázek přeskočen (BEZ_OG).');
else if (existsSync(chrome)) {
  const tmp = root + 'scripts/.og-tmp.png';
  for (const [html, out] of [['og.html', 'og.jpg'], ['og-pl.html', 'og-pl.jpg']]) {
    execFileSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
      '--window-size=1200,630', `--screenshot=${tmp}`, 'file://' + root + 'scripts/' + html], { stdio: 'ignore' });
    await sharp(tmp).resize(1200, 630).jpeg({ quality: 86, mozjpeg: true }).toFile(pub(out));
  }
  execFileSync('rm', [tmp]);
} else console.warn('Chrome nenalezen – og.jpg se nepřegeneroval.');
console.log('Hotovo.');
