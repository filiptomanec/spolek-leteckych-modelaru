// Vygeneruje ikony a obrázek pro sdílení z public/favicon.svg (logo) a scripts/og.html.
// Spuštění: node scripts/ikony.mjs  (OG obrázek potřebuje Google Chrome; jinak se přeskočí)
import sharp from 'sharp';
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const pub = (p) => root + 'public/' + p;
const logo = await readFile(pub('favicon.svg'));
const POZADI = '#0F3D24';

const vykresli = (size) => sharp(logo, { density: Math.ceil((size / 48) * 72 * 2) }).resize(size, size).png().toBuffer();
async function naPodklad(size, pomer, out) {
  const vnitrni = Math.round(size * pomer);
  const img = await vykresli(vnitrni);
  await sharp({ create: { width: size, height: size, channels: 4, background: POZADI } })
    .composite([{ input: img, gravity: 'center' }]).png().toFile(pub(out));
}

await writeFile(pub('icon-192.png'), await vykresli(192));
await writeFile(pub('icon-512.png'), await vykresli(512));
await naPodklad(512, 0.78, 'icon-maskable-512.png'); // logo uvnitř bezpečné zóny (80 %)
await naPodklad(180, 0.86, 'apple-touch-icon.png');

// favicon.ico pro starší prohlížeče: ICO s vloženými PNG 16/32/48.
const velikosti = [16, 32, 48];
const pngs = await Promise.all(velikosti.map(vykresli));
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
if (existsSync(chrome)) {
  const tmp = root + 'scripts/.og-tmp.png';
  for (const [html, out] of [['og.html', 'og.jpg'], ['og-pl.html', 'og-pl.jpg']]) {
    execFileSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
      '--window-size=1200,630', `--screenshot=${tmp}`, 'file://' + root + 'scripts/' + html], { stdio: 'ignore' });
    await sharp(tmp).resize(1200, 630).jpeg({ quality: 86, mozjpeg: true }).toFile(pub(out));
  }
  execFileSync('rm', [tmp]);
} else console.warn('Chrome nenalezen – og.jpg se nepřegeneroval.');
console.log('Hotovo.');
