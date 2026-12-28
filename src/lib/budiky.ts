// Letecké budíky pro stránku Meteo (vzhled přístrojů z větroně). Vrací SVG jako text: číselníky se vykreslí už při sestavení webu,
// v prohlížeči se jen otáčejí ručičky (.ruc) a přepisují okénka s hodnotou (okenko()), viz src/scripts/meteostanice.ts.
// Kreslí se v jednotkách: 5 jednotek = 1 mm skutečného přístroje, střed číselníku je (0, 0). Velké mají 80 mm, malé 57 mm.

export type Druh = 'vitr' | 'smer' | 'narazy' | 'teplota' | 'vlhkost' | 'baterie';
type Bod = [number, number];
type Stupnice = { lo: number; hi: number; rozsah: number; hlavni: number; stredni: number; vedlejsi: number };

export const STUPNICE: Record<Exclude<Druh, 'smer'>, Stupnice> = {
  vitr: { lo: 0, hi: 15, rozsah: 118, hlavni: 5, stredni: 1, vedlejsi: 0.2 },
  narazy: { lo: 0, hi: 15, rozsah: 118, hlavni: 5, stredni: 1, vedlejsi: 0.2 },
  teplota: { lo: -20, hi: 40, rozsah: 117, hlavni: 10, stredni: 5, vedlejsi: 1 },
  vlhkost: { lo: 0, hi: 100, rozsah: 117, hlavni: 20, stredni: 10, vedlejsi: 2 },
  baterie: { lo: 11, hi: 15, rozsah: 117, hlavni: 1, stredni: 0.5, vedlejsi: 0.1 },
};
/** Úhel ručičky. Mimo stupnici se opře o doraz těsně za krajní ryskou, přesnou hodnotu vždy ukazuje okénko. */
export const uhel = (druh: Exclude<Druh, 'smer'>, v: number) => {
  const { lo, hi, rozsah } = STUPNICE[druh];
  return Math.max(-rozsah - 5, Math.min(rozsah + 5, -rozsah + ((v - lo) / (hi - lo)) * 2 * rozsah));
};
const AZIMUT_DRAHY = 4; // osa dráhy podle situačního plánku letiště

const TISK = '#F1F1E9', TISK2 = '#C9CBC3', RUCKA = '#F6EFCB', RUCKA_STIN = '#9C9364';
const SX = 0.55, SY = 0.83; // světlo jde shora zleva, stín padá doprava dolů

const f = (x: number) => { const s = x.toFixed(2).replace(/\.?0+$/, ''); return s === '-0' || s === '' ? '0' : s; };
const bod = (r: number, a: number): Bod => [r * Math.sin((a * Math.PI) / 180), -r * Math.cos((a * Math.PI) / 180)];
const cesta = (b: Bod[]) => 'M' + b.map(([x, y]) => `${f(x)} ${f(y)}`).join('L') + 'Z';
const posun = (v: number) => `translate(${f(SX * v)} ${f(SY * v)})`;
const kruh = (r: number, fill: string, dalsi = '') => `<circle r="${f(r)}" fill="${fill}"${dalsi}/>`;
const ryska = (r1: number, r2: number, a: number, w: number, barva: string) => {
  const [x1, y1] = bod(r1, a), [x2, y2] = bod(r2, a);
  return `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${barva}" stroke-width="${f(w)}"/>`;
};
type Styl = { w?: number; barva?: string; uzke?: boolean; prostrk?: number; trida?: string };
/** Text svisle vystředěný na výšku číslic (verzálky Barlow mají 0,7 em). */
const text = (x: number, y: number, t: string, fs: number, { w = 500, barva = TISK, uzke = false, prostrk = 0, trida = '' }: Styl = {}) =>
  `<text x="${f(x)}" y="${f(y + fs * 0.35)}" text-anchor="middle" font-family="${uzke ? 'Barlow Condensed' : 'Barlow'}, Arial Narrow, sans-serif" font-weight="${w}" font-size="${f(fs)}"${prostrk ? ` letter-spacing="${f(prostrk)}"` : ''} fill="${barva}"${trida ? ` class="${trida}"` : ''}>${t}</text>`;
type Zastavka = [number, string, number?];
const zastavky = (z: Zastavka[]) => z.map(([o, c, a = 1]) => `<stop offset="${f(o)}" stop-color="${c}"${a !== 1 ? ` stop-opacity="${f(a)}"` : ''}/>`).join('');
const prechod = (id: string, x1: number, y1: number, x2: number, y2: number, z: Zastavka[]) =>
  `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}">${zastavky(z)}</linearGradient>`;
/** Přechod ve směru světla přes kruh o poloměru r. */
const poSvetle = (id: string, r: number, z: Zastavka[]) => prechod(id, -SX * r, -SY * r, SX * r, SY * r, z);
/** Rozmazaný okraj kruhu bez filtru (rychlý i na telefonu). `naopak` = tma kolem otvoru, tedy stín obruby na číselníku. */
const mekkyKruh = (id: string, r: number, sigma: number, kryti: number, x = 0, y = 0, naopak = false) => {
  const R = r + 2.1 * sigma, okraj: Bod[] = [[-2, 1], [-1.4, 0.92], [-0.7, 0.76], [0, 0.5], [0.7, 0.24], [1.4, 0.08], [2.1, 0]];
  return `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${f(x)}" cy="${f(y)}" r="${f(R)}">${zastavky(okraj.filter(([k]) => r + k * sigma > 0).map(([k, a]): Zastavka => [(r + k * sigma) / R, '#000', kryti * (naopak ? 1 - a : a)]))}</radialGradient>`;
};
const OBRUBA: Zastavka[] = [[0, '#2B302D'], [0.5, '#1A1D1B'], [1, '#0E100F']];

/** Imbusový šroubek s půlkulatou hlavou. */
function sroubek(p: string, x: number, y: number, natoceni: number) {
  const sest = Array.from({ length: 6 }, (_, i) => bod(4.7, natoceni + 60 * i));
  let s = `<g transform="translate(${f(x)} ${f(y)})"><circle r="16" fill="url(#${p}-sst)" transform="${posun(3.4)}"/>`
    + kruh(11, `url(#${p}-sr)`) + kruh(10.5, 'none', ` stroke="url(#${p}-srh)"`) + `<path d="${cesta(sest)}" fill="#060807"/>`;
  sest.forEach((a, i) => { // stěny imbusu odvrácené od světla ho chytají
    const b = sest[(i + 1) % 6], sv = (((a[0] + b[0]) / 2) * SX + ((a[1] + b[1]) / 2) * SY) / 4.1;
    if (sv > 0.1) s += `<line x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}" stroke="#B9C2BA" stroke-opacity="${f(0.6 * sv)}"/>`;
  });
  return s + '</g>';
}

/** Otvor v panelu, obruba a číselník. */
function zaklad(p: string, R: number) {
  const c = R - 12;
  const defs = [
    poSvetle(`${p}-ob`, R, OBRUBA),
    poSvetle(`${p}-obv`, R, [[0, '#8B958D'], [0.28, '#3C433E'], [0.6, '#151816'], [1, '#050605']]),
    poSvetle(`${p}-obn`, c, [[0, '#020302'], [0.4, '#0C0E0D'], [0.72, '#3A413C'], [1, '#626C65']]),
    poSvetle(`${p}-otv`, R, [[0, '#000', 0.55], [0.5, '#000', 0.2], [0.62, '#FFF', 0.03], [1, '#FFF', 0.17]]),
    poSvetle(`${p}-sk`, c, [[0, '#FFF', 0.2], [0.22, '#FFF', 0.05], [0.4, '#FFF', 0], [1, '#FFF', 0]]),
    poSvetle(`${p}-cep`, 13, [[0, '#343A36'], [0.55, '#1B1F1D'], [1, '#0C0E0D']]),
    poSvetle(`${p}-ceph`, 13, [[0, '#8D968F', 0.8], [0.45, '#5A625C', 0.15], [1, '#000', 0.6]]),
    poSvetle(`${p}-sr`, 11, [[0, '#4C534E'], [0.55, '#2A2F2C'], [1, '#151816']]),
    poSvetle(`${p}-srh`, 11, [[0, '#A3ADA5', 0.8], [0.45, '#6A736C', 0.1], [1, '#000', 0.6]]),
    `<radialGradient id="${p}-cis" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${c}">${zastavky([[0, '#171A18'], [0.75, '#131614'], [1, '#0E100F']])}</radialGradient>`,
    mekkyKruh(`${p}-sst`, 11.6, 1.8, 0.55), mekkyKruh(`${p}-pst`, R + 1, 9, 0.55), mekkyKruh(`${p}-cst`, 13.5, 2.4, 0.6), mekkyKruh(`${p}-ost`, c, 5, 0.72, SX * 9, SY * 9, true),
  ].join('');
  const spodek = `<circle r="${R + 20}" fill="url(#${p}-pst)" transform="${posun(11)}"/>` + kruh(R + 2.4, `url(#${p}-otv)`)
    + kruh(R, `url(#${p}-obv)`) + kruh(R - 1.3, `url(#${p}-ob)`) + kruh(c + 3.2, `url(#${p}-obn)`) + kruh(c, `url(#${p}-cis)`);
  // .zhasnuto = číselník bez podsvícení: než přijdou data nebo když se stanice odmlčí
  const vrsek = `<circle r="${f(c - 0.8)}" fill="none" stroke="url(#${p}-sk)" stroke-width="1.6"/><circle class="zhasnuto" r="${c}" fill="#020503"/>`;
  return { defs, spodek, stin: kruh(c, `url(#${p}-ost)`), vrsek };
}

const SIRKA: Record<string, number> = { '1': 0.4, '−': 0.55, J: 0.53, V: 0.66, Z: 0.58, S: 0.6, N: 0.68, E: 0.56, W: 0.92 };
/** Vzpřímená číslice, jejíž vnější okraj se dotýká kružnice o poloměru `ven`; široká čísla se tím sama posunou ke středu. */
function cislice(ven: number, a: number, t: string, fs: number, w = 500) {
  const hx = ([...t].reduce((s, z) => s + (SIRKA[z] ?? 0.58), 0) * fs) / 2, hy = fs * 0.35;
  const sn = Math.abs(Math.sin((a * Math.PI) / 180)), cs = Math.abs(Math.cos((a * Math.PI) / 180));
  const [x, y] = bod(ven - (sn * hx + cs * hy) * (1 - 0.28 * sn * cs), a);
  return text(x, y, t, fs, { w, trida: 'cislo' });
}

/** List kopí: od patky se rozšíří a před číslicemi přejde v tenkou jehlu; dvojice (poloměr, poloviční šířka). */
function kopi(od: number, sirka: number, nej: number, uzke: number, spicka: number): Bod[] {
  const a: Bod = [od, sirka * 0.5], b: Bod = [nej, sirka], c: Bod = [uzke, 1.7], e: Bod = [spicka, 0.8], s = (uzke - nej) * 0.45;
  const zaobli = (z: Bod, m: Bod, k: Bod, d1: number, d2: number): Bod[] => {
    const mezi = (o: Bod, d: number): Bod => [m[0] + ((o[0] - m[0]) * d) / Math.abs(o[0] - m[0]), m[1] + ((o[1] - m[1]) * d) / Math.abs(o[0] - m[0])];
    const p = mezi(z, d1), q = mezi(k, d2);
    return [0, 0.2, 0.4, 0.6, 0.8, 1].map((t): Bod => [(1 - t) ** 2 * p[0] + 2 * t * (1 - t) * m[0] + t * t * q[0], (1 - t) ** 2 * p[1] + 2 * t * (1 - t) * m[1] + t * t * q[1]]);
  };
  return [a, ...zaobli(a, b, c, s * 1.3, s), ...zaobli(b, c, e, s, s), e];
}
const patka = (ocas: number, doo: number, sirka: number): Bod[] => [[-ocas, 3], [-ocas + 2, 4.2], [0, 4], [doo, sirka * 0.5]];
const plech = (tvar: Bod[]) => cesta([...tvar.map(([r, w]): Bod => [-w, -r]), ...[...tvar].reverse().map(([r, w]): Bod => [w, -r])]);

/** Jedna vrstva ručičky: posun stínu zůstává ve směru světla, otáčí se jen vnitřní cesta. */
const vrstva = (jmeno: string, d: string, fill: string, v = 0, dalsi = '') => `<g transform="${posun(v)}"><path class="ruc" data-ruc="${jmeno}" d="${d}" fill="${fill}"${dalsi}/></g>`;
const stinPlechu = (jmeno: string, d: string, v: number) => vrstva(jmeno, d, '#000', v, ' stroke="#000" stroke-width="5" stroke-linejoin="round" opacity=".22"') + vrstva(jmeno, d, '#000', v, ' opacity=".4"');
const rucicka = (jmeno: string, tvar: Bod[], pat: Bod[], barva: string, hrana: string, vyska = 7) => stinPlechu(jmeno, plech([...pat, ...tvar]), vyska)
  + vrstva(jmeno, plech(pat), '#050605', 1.3) + vrstva(jmeno, plech(pat), '#232825') + vrstva(jmeno, plech(tvar), hrana, 1.3) + vrstva(jmeno, plech(tvar), barva);
const cepicka = (p: string, r: number) => `<circle r="${r + 7}" fill="url(#${p}-cst)" transform="${posun(7)}"/>`
  + kruh(r, `url(#${p}-cep)`) + kruh(r - 0.5, 'none', ` stroke="url(#${p}-ceph)"`) + kruh(3.1, '#0A0C0B') + kruh(2.2, '#3B423D');

// ---------- okénko s bubínky ----------

/** Každá číslice má svůj bubínek; čárka a stupeň jsou natištěné na bubínku číslice před nimi. */
function bubny(hodnota: string, fs: number) {
  const pridavek: Record<string, number> = { ',': fs * 0.28, '°': fs * 0.33 }, bub: { t: string; w: number }[] = [];
  for (const z of hodnota) { const b = bub[bub.length - 1]; if (z in pridavek && b) { b.t += z; b.w += pridavek[z]; } else bub.push({ t: z, w: fs * 0.55 }); }
  return { bub, w: bub.reduce((s, b) => s + b.w, 0) + 5, h: fs * 0.98 };
}
/** Zapuštěné počítadlo se středem v (0, y). `odkud` = hodnota, ze které se bubínky dotočí (skupiny .bubinek, data-krok = dráha);
    'start' znamená rozběh od nuly, místa vpravo přidají celé otáčky navíc. */
export function okenko(p: string, y: number, hodnota: string, fs: number, odkud: string | 'start' | null = null) {
  const { bub, w, h } = bubny(hodnota, fs), bb = fs * 0.55, x = -w / 2, yh = y - h / 2, krok = fs * 1.02;
  const styl: Styl = { w: 700, barva: '#FBFBF5', uzke: true };
  const drive = odkud && odkud !== 'start' ? bubny(odkud, fs).bub.map((b) => b.t[0]) : null;
  let s = `<defs><linearGradient id="${p}-bub" x1="0" y1="0" x2="0" y2="1">${zastavky([[0, '#050605'], [0.22, '#1B1E1C'], [0.45, '#2B2F2C'], [0.72, '#1D201E'], [1, '#070807']])}</linearGradient>`
    + `<linearGradient id="${p}-okr" x1="0" y1="0" x2=".35" y2="1">${zastavky([[0, '#000'], [0.5, '#1D211E'], [1, '#565E58']])}</linearGradient>`
    + prechod(`${p}-osh`, 0, yh, 0, yh + 9, [[0, '#000', 0.95], [0.35, '#000', 0.7], [1, '#000', 0]]) + prechod(`${p}-osl`, x, 0, x + 6, 0, [[0, '#000', 0.8], [1, '#000', 0]])
    + `<clipPath id="${p}-okc"><rect x="${f(x)}" y="${f(yh)}" width="${f(w)}" height="${f(h)}" rx="2.4"/></clipPath></defs>`
    + `<rect x="${f(x - 2.6)}" y="${f(yh - 2.6)}" width="${f(w + 5.2)}" height="${f(h + 5.2)}" rx="4.6" fill="url(#${p}-okr)"/><rect x="${f(x)}" y="${f(yh)}" width="${f(w)}" height="${f(h)}" rx="2.4" fill="#020302"/><g clip-path="url(#${p}-okc)">`;
  let cx = x + 2.5;
  bub.forEach(({ t, w: sz }, i) => {
    s += `<rect x="${f(cx + 0.8)}" y="${f(yh)}" width="${f(sz - 1.6)}" height="${f(h)}" fill="url(#${p}-bub)"/>`;
    const cil = Number(t[0]), od = drive && drive.length === bub.length ? Number(drive[i]) : NaN;
    const n = Number.isNaN(cil) ? 0 : odkud === 'start' ? cil + 10 * i : Number.isNaN(od) ? 0 : (cil - od + 10) % 10;
    s += n ? `<g class="bubinek" data-krok="${f(n * krok)}">${Array.from({ length: n + 1 }, (_, k) => text(cx + bb / 2, y + (k - n) * krok, String((cil - n + k + 100) % 10), fs, styl)).join('')}</g>` : text(cx + bb / 2, y, t[0], fs, styl);
    if (t[1] === ',') s += text(cx + bb * 0.95 + (sz - bb) / 2, y, ',', fs, styl);
    if (t[1] === '°') s += text(cx + bb * 0.95 + (sz - bb) / 2, y - fs * 0.035, '°', fs * 0.86, styl);
    cx += sz;
  });
  return s + `<rect x="${f(x)}" y="${f(yh)}" width="${f(w)}" height="9" fill="url(#${p}-osh)"/><rect x="${f(x)}" y="${f(yh)}" width="6" height="${f(h)}" fill="url(#${p}-osl)"/></g>`;
}
/** Stejné počítadlo osazené přímo do panelu, v úzkém černém rámečku. */
export function okenkoPanel(p: string, hodnota: string, fs: number, odkud: string | 'start' | null = null) {
  const { w, h } = bubny(hodnota, fs), W = w + 13, H = h + 13, x = W / 2, y = H / 2;
  const obd = (z: number, fill: string, dal = '') => `<rect x="${f(-x - z)}" y="${f(-y - z)}" width="${f(W + 2 * z)}" height="${f(H + 2 * z)}" rx="${f(6 + z)}" fill="${fill}"${dal}/>`;
  const stin = ([[5, 0.08], [3, 0.11], [1, 0.16], [-1, 0.2]] as Bod[]).map(([z, a]) => obd(z, '#000', ` opacity="${a}" transform="${posun(6)}"`)).join('');
  return `<svg viewBox="${f(-x)} ${f(-y)} ${f(W)} ${f(H)}" width="${f(W)}" height="${f(H)}" aria-hidden="true"><defs>${prechod(`${p}-ob`, -x, -y, x, y, OBRUBA)}${prechod(`${p}-obv`, -x * 0.6, -y, x * 0.6, y, [[0, '#8B958D'], [0.3, '#3C433E'], [0.65, '#151816'], [1, '#050605']])}</defs>${stin}${obd(0, `url(#${p}-obv)`)}${obd(-1.2, `url(#${p}-ob)`)}${okenko(p, 0, hodnota, fs, odkud)}</svg>`;
}

/** Celý přístroj. `nazev` a `jednotka` jsou natištěné na číselníku, `strany` = S, V, J, Z v daném jazyce.
    `drobny` = podoba velkého přístroje pro polovinu mobilu: méně rysek, větší číslice a okénko až na panelu pod ním. */
export function pristroj(druh: Druh, nazev: string, jednotka: string, strany: string[], drobny = false) {
  const vel = druh === 'vitr' || druh === 'narazy' || druh === 'smer';
  const R = vel ? 200 : 142.5, ven = R - 19, p = `b-${druh}${drobny ? '-m' : ''}`, { defs, spodek, stin, vrsek } = zaklad(p, R);
  const ram = vel ? 0.786 : 0.835, seme = [...druh].reduce((s, z) => s + z.charCodeAt(0), 0), cara = (w: number) => Math.max(w, drobny ? 1.84 : 1.2);
  const srouby = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as Bod[]).map(([sx, sy], i) => sroubek(p, sx * R * ram, sy * R * ram, (seme * 7 + i * 23) % 60)).join('');
  let k = '', r = '';
  if (druh === 'smer') {
    for (let a = 0; a < 360; a += drobny ? 10 : 5) k += a % 30 === 0 ? ryska(ven, ven - 17, a, cara(3), TISK) : a % 10 === 0 ? ryska(ven, ven - 12, a, cara(1.9), TISK) : ryska(ven, ven - 8, a, cara(1.1), TISK2);
    for (let a = 0; a < 360; a += 30) k += a % 90 === 0 ? cislice(ven - 21, a, strany[a / 90], drobny ? 41.4 : 35, 600) : cislice(ven - 21, a, String(a / 10), drobny ? 33 : 26);
    // Půdorys dráhy: délka půl průměru růžice, šířka je kvůli čitelnosti přes šipku větší než ve skutečnosti (252 × 50 m).
    k += `<g transform="rotate(${AZIMUT_DRAHY})"><rect x="-29" y="${-ven / 2}" width="58" height="${ven}" fill="#1F6B3A" stroke="${TISK}" stroke-width="${cara(1.8)}"/><path d="M0 ${-ven / 2 + 9}V${ven / 2 - 9}" stroke="${TISK}" stroke-width="${cara(2.2)}" stroke-dasharray="13 ${f((ven - 18 - 104) / 7)}"/></g>`;
    const q = drobny ? 115 : 123, a = 7.5, b = 23, h = 47;
    const sip = cesta([[-a, q - 24], [-a, -q + h - 4], [-b, -q + h], [0, -q], [b, -q + h], [a, -q + h - 4], [a, q - 24], [17, q - 13], [17, q + 1], [0, q - 13], [-17, q + 1], [-17, q - 13]]);
    r = stinPlechu('smer', sip, 7) + vrstva('smer', sip, '#8F7600', 1.5) + vrstva('smer', sip, '#FFD60A') + cepicka(p, 12);
  } else {
    const { lo, hi, rozsah, hlavni, stredni, vedlejsi } = STUPNICE[druh], dl = vel ? [20, 14, 9] : [13, 9.5, 6.5], fs = vel ? (drobny ? 41.4 : 35) : 21, mez = vel ? (drobny ? 5 : 7) : 3.5;
    const je = (v: number, n: number) => Math.abs((v - lo) / n - Math.round((v - lo) / n)) < 1e-6, dilek = drobny ? 0.5 : vedlejsi;
    for (let i = 0; i <= Math.round((hi - lo) / dilek); i++) {
      const v = lo + i * dilek, a = -rozsah + ((v - lo) / (hi - lo)) * 2 * rozsah;
      if (je(v, hlavni)) k += ryska(ven, ven - dl[0], a, cara(vel ? 3 : 2.6), TISK) + cislice(ven - dl[0] - mez, a, String(Math.round(v)).replace('-', '−'), fs);
      else if (je(v, stredni)) k += ryska(ven, ven - dl[1], a, cara(vel ? 1.9 : 1.7), TISK);
      else k += ryska(ven, ven - dl[2], a, cara(1.1), TISK2);
    }
    const popis = (y: number, n: number) => text(0, y, `${nazev}<tspan dx="${f(n * 0.4)}" font-weight="500" letter-spacing="0">${jednotka}</tspan>`, n, { w: 600, prostrk: n * (vel ? 0.06 : 0.025), trida: 'nazev' });
    const okno = (y: number, n: number) => `<g data-okno="${druh}" data-id="${p}" data-y="${y}" data-fs="${n}">${okenko(p, y, '–', n)}</g>`;
    if (vel) {
      k += drobny ? text(0, 74, nazev, 34.5, { w: 600, prostrk: 1.7 }) + text(0, 112.6, jednotka, 33.5) : okno(98, 80) + popis(159, 22);
      const z = drobny ? 1.6 : 1, z2 = drobny ? 1.25 : 1;
      if (druh === 'narazy') r += rucicka('pamet', [[18, 1.5 * z], [ven - 34, 1.5 * z], [ven - 33, 4.6 * z], [ven - 21, 0.6]], [[-24, 2.2 * z], [18, 1.7 * z]], '#E5372B', '#84180F', 4);
      r += rucicka(druh, kopi(44, 8.4 * z2, 88, 114, ven - 10), patka(33, 44, 8.4 * z2), RUCKA, RUCKA_STIN) + cepicka(p, 13);
    } else {
      k += okno(72, 49) + popis(111.5, 19) + text(0, 111.5, jednotka, 24, { w: 600, trida: 'jednotka' });
      r = rucicka(druh, kopi(27, 6.8, 53, 73, ven - 8.5), patka(23, 27, 6.8), RUCKA, RUCKA_STIN) + cepicka(p, 11);
    }
  }
  return `<svg class="budik${drobny ? ' drobny' : ''}" viewBox="${-R} ${-R} ${2 * R} ${2 * R}" role="img" data-budik="${druh}" aria-label="${nazev}"><defs>${defs}</defs>${srouby}${spodek}${k}${stin}${r}${vrsek}</svg>`;
}
