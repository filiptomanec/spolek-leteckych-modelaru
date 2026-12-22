/**
 * Vánoční letadlo se saněmi (HeroVanoce.astro). Pohyb se počítá, není to předkreslená animace:
 *
 * - Let z boku: letadlo sleduje křivku, rychlost se mění s výškou (ve stoupání ztrácí, v klesání nabírá)
 *   a příď se natáčí podle přetížení. Saně jsou hmotné těleso na ohebném laně (Verletova integrace).
 * - Přistání: prostorový model v metrech promítnutý do perspektivy dráhy. Sestup, podrovnání,
 *   dosednutí na odpružené lyže s odskokem, brzdění, vzlet. Saně táhne lano, na zemi je brzdí tření.
 * - Dárky: volný pád rychlostí saní, otevření padáku, houpání pod vrchlíkem, dopad do sněhu.
 *
 * Každá figura se předem spočítá po 1/240 s a uloží po 1/120 s, přehrávání jen interpoluje.
 */

const KROK = 1 / 240;
const ZAZNAM = 120; // snímků za sekundu
const G = 190; // tíže v obrázku (px/s²), odpovídá velikosti letadla
const VITR = -16; // px/s, vane doleva jako větrný rukáv
const K = 0.72; // měřítko letadla z boku

type Snimek = number[];
type Program = 'akrobacie' | 'shoz' | 'pristani' | 'cely';
type JmenoFigury = 'smycka' | 'vykrut' | 'prulet' | 'shoz';
interface Figura { cesta: string; v: number; y: number; energie: number; smer: 1 | -1; vykrut?: [number, number] }

/** v = rychlost (px/s) ve výšce y; energie = jaký podíl výšky zaplatí letadlo rychlostí (zbytek motor). */
const FIGURY: Record<JmenoFigury, Figura> = {
  smycka: {
    cesta: 'M-760 790C-300 792 100 796 320 784 520 772 640 724 760 646 868 576 950 500 1075 500A187 187 0 0 0 1075 126 187 187 0 0 0 1075 500C1300 500 1560 430 2200 120',
    v: 520, y: 500, energie: 0.75, smer: 1,
  },
  vykrut: { cesta: 'M2200 690C1700 690 1400 640 1120 585 880 538 770 440 722 290 690 190 690 60 690-460V-1700', v: 480, y: 600, energie: 0.5, smer: -1, vykrut: [1430, 1010] },
  prulet: { cesta: 'M-760 790C-300 792 120 796 340 782 620 764 760 640 860 480 950 336 1060 290 1180 290 1400 290 1700 330 2200 400', v: 470, y: 780, energie: 0.5, smer: 1 },
  shoz: { cesta: 'M2200 340C1700 300 1400 268 1100 266 900 265 760 210 712 60 690-10 690-160 690-480V-1700', v: 370, y: 266, energie: 0.4, smer: -1 },
};

/** Kam mají dárky dopadnout: x, y země a měřítko (dál = menší). */
const CILE = [[1218, 868, 0.8], [1162, 842, 0.62], [842, 872, 0.82], [768, 906, 1], [640, 924, 1.05]];
const NAKLON = [7, -5, 4, -8, 6]; // jak zůstanou ležet ve sněhu (stupně)

const mez = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a: number, b: number, q: number) => a + (b - a) * q;
const hladce = (q: number) => { const c = mez(q); return c * c * (3 - 2 * c); };
const st = (rad: number) => (rad * 180) / Math.PI;
const f1 = (n: number) => n.toFixed(2);

function snimekV(zaznam: Snimek[], t: number): Snimek {
  const i = mez(t * ZAZNAM, 0, zaznam.length - 1), a = Math.floor(i), q = i - a;
  const A = zaznam[a], B = zaznam[Math.min(a + 1, zaznam.length - 1)];
  return A.map((v, j) => v + (B[j] - v) * q);
}

/* ---------- Let z boku ---------- */

const CLANKU = 6; // články lana
const LANO = 60; // délka lana (px)
const SANE = 103 * K; // od závěsu k zádi saní

/** Snímek: x, y, náklon, výkrut, lano (CLANKU + 1 bodů), záď saní. */
function letZBoku(f: Figura): Snimek[] {
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', f.cesta);
  const delka = p.getTotalLength(), D = 3, n = Math.floor(delka / D);
  const X: number[] = [], Y: number[] = [], U: number[] = [];
  for (let i = 0; i <= n; i++) { const b = p.getPointAtLength(i * D); X.push(b.x); Y.push(b.y); }
  for (let i = 0; i <= n; i++) {
    const a = Math.max(0, i - 2), b = Math.min(n, i + 2);
    let u = Math.atan2(Y[b] - Y[a], X[b] - X[a]);
    if (i) { while (u - U[i - 1] > Math.PI) u -= 2 * Math.PI; while (u - U[i - 1] < -Math.PI) u += 2 * Math.PI; }
    U.push(u);
  }
  const z = (T: number[], s: number) => { const i = mez(s / D, 0, n), a = Math.floor(i); return mix(T[a], T[Math.min(n, a + 1)], i - a); };

  // Lano: bod 0 drží letadlo, bod CLANKU je závěs saní, poslední bod záď saní.
  const N = CLANKU + 2, clanek = LANO / CLANKU;
  const x = new Array(N).fill(0), y = new Array(N).fill(0), px = new Array(N).fill(0), py = new Array(N).fill(0);
  const vaha = x.map((_, i) => (i === 0 ? 0 : i < CLANKU ? 1 : 0.12)); // převrácená hmotnost
  const odpor = x.map((_, i) => (i === N - 1 ? 3.4 : i === CLANKU ? 1.7 : 1.8)); // záď brzdí víc, saně se srovnají po větru

  const ven: Snimek[] = [];
  let s = 0, naklon = NaN, krok = 0;
  while (s < delka) {
    const vyska = Math.max(z(Y, s), -350);
    const v = Math.sqrt(Math.max(210 ** 2, f.v ** 2 + 2 * G * f.energie * (vyska - f.y)));
    s += v * KROK;
    const cx = z(X, s), cy = z(Y, s), u = z(U, s);
    // Přetížení = dostředivé zrychlení + tíha kolmo k trupu; čím větší, tím větší úhel náběhu.
    const zakriv = (z(U, s + 14) - z(U, s - 14)) / 28;
    const pretizeni = -f.smer * zakriv * v * v + f.smer * G * Math.cos(u);
    const nabeh = Math.sign(pretizeni) * Math.min(8, 2.4 * Math.sqrt(Math.abs(pretizeni) / G)) * (Math.PI / 180);
    const cil = u - f.smer * nabeh;
    naklon = Number.isNaN(naklon) ? cil : naklon + (cil - naklon) * Math.min(1, KROK / 0.07);

    // Ostruha, za kterou je uvázané lano.
    const hx = -89 * K, hy = -2 * K * f.smer, co = Math.cos(naklon), si = Math.sin(naklon);
    const ox = cx + hx * co - hy * si, oy = cy + hx * si + hy * co;
    if (!krok) for (let i = 0; i < N; i++) {
      const d = i <= CLANKU ? i * clanek : LANO + SANE;
      x[i] = ox - d * Math.cos(u); y[i] = oy - d * Math.sin(u) + d * 0.2;
      px[i] = x[i] - v * Math.cos(u) * KROK; py[i] = y[i] - v * Math.sin(u) * KROK;
    }
    for (let i = 1; i < N; i++) {
      const vx = x[i] - px[i], vy = y[i] - py[i];
      px[i] = x[i]; py[i] = y[i];
      x[i] += vx - odpor[i] * KROK * (vx - VITR * KROK); y[i] += vy - odpor[i] * KROK * vy + G * KROK * KROK;
    }
    x[0] = ox; y[0] = oy;
    for (let k = 0; k < 24; k++) for (let i = 0; i < N - 1; i++) {
      const tyc = i === CLANKU, L = tyc ? SANE : clanek;
      const dx = x[i + 1] - x[i], dy = y[i + 1] - y[i], d = Math.hypot(dx, dy) || 1e-6;
      if (!tyc && d <= L) continue; // lano jen táhne, netlačí
      const r = (d - L) / d / (vaha[i] + vaha[i + 1]);
      x[i] += dx * r * vaha[i]; y[i] += dy * r * vaha[i]; x[i + 1] -= dx * r * vaha[i + 1]; y[i + 1] -= dy * r * vaha[i + 1];
    }
    if (krok++ % (1 / KROK / ZAZNAM) === 0) {
      const vykrut = f.vykrut ? hladce((f.vykrut[0] - cx) / (f.vykrut[0] - f.vykrut[1])) * 2 * Math.PI : 0;
      const sn = [cx, cy, naklon, vykrut];
      for (let i = 0; i < N; i++) sn.push(x[i], y[i]);
      ven.push(sn);
    }
  }
  return ven;
}

/* ---------- Přistání (metry) ---------- */

const TIHA = 9.81, OKO = 6.84, OHNISKO = 1000, OBZOR = 784, STRED = 1.02;
const promitni = (X: number, Yv: number, Z: number) => ({ x: 1000.7 + (OHNISKO * X) / Z, y: OBZOR + (OHNISKO * (OKO - Yv)) / Z, m: OHNISKO / Z });
const ZL = 8; // článků lana při přistání
const ZCL = 12.5 / ZL;

interface Pristani { zaznam: Snimek[]; dosedL: number; dosedS: number; odlepL: number; odlepS: number; kolejL: number[]; kolejS: number[] }

/** Snímek: letadlo X, Y, Z, náklon, rychlost · saně jsou poslední bod lana (X, Y, Z bodů 0…ZL). */
function pristani(): Pristani {
  let X = STRED + 0.9, Y = 17.5, Z = 12, vx = -0.4, vy = -5.5, vz = 13.2, naklon = 0, vn = 0;
  let faze: 'sestup' | 'dojezd' | 'stoji' | 'rozjezd' | 'stoupani' = 'sestup', tf = 0, t = 0, krok = 0;
  const N = ZL + 1, b = Array.from({ length: N }, (_, i) => [X, Y + 1.1 - i * ZCL * 0.45, Z - 4.4 - i * ZCL * 0.89]);
  const pb = b.map((q) => [q[0] - vx * KROK, q[1] - vy * KROK, q[2] - vz * KROK]);
  const vaha = b.map((_, i) => (i === 0 ? 0 : i === ZL ? 0.07 : 1));
  const ven: Snimek[] = [];
  const u = { dosedL: 0, dosedS: 0, odlepL: 1e9, odlepS: 1e9, kolejL: [0, 0], kolejS: [0, 0] };
  const NAD = 4, TAU = NAD / (5.5 - 1.7); // podrovnání od 4 m, dosednutí rychlostí asi 1,7 m/s

  while (t < 40) {
    t += KROK; tf += KROK;
    // Svisle
    if (faze === 'sestup') {
      const cil = Y > NAD ? -5.5 : -(Y + 1.7 * TAU) / TAU;
      vy += ((cil - vy) / 0.2) * KROK;
      vz += (Y > NAD ? 0 : -1.2) * KROK;
      if (Y <= 0) { faze = 'dojezd'; tf = 0; u.dosedL = t; u.kolejL[0] = Z; vn = -24; }
    } else if (faze === 'stoupani') {
      vy += ((7.6 - vy) / 1.1) * KROK; vz += (22 - vz) * 0.35 * KROK;
    } else {
      // Lyže na pružinách: tíha, zbývající vztlak a tlumené pérování.
      const vztlak = TIHA * Math.min(faze === 'rozjezd' ? 1.4 : 0.8, 0.8 * (vz / 11.6) ** 2 * (faze === 'rozjezd' ? 1.25 : 1));
      vy += (vztlak - TIHA + (Y < 0 ? -120 * Y - 3.2 * vy : 0)) * KROK;
      const naZemi = Y <= 0.03;
      if (faze === 'dojezd') {
        vz -= (naZemi ? 2.5 + 0.006 * vz * vz : 0.5) * KROK;
        if (vz <= 0) { vz = 0; faze = 'stoji'; tf = 0; }
      } else if (faze === 'stoji') { if (tf > 1.5) { faze = 'rozjezd'; tf = 0; } }
      else {
        vz += 4.6 * mez(tf / 0.8) * KROK;
        if (vz > 12.6) { faze = 'stoupani'; tf = 0; u.odlepL = t; u.kolejL[1] = Z; }
      }
    }
    Y += vy * KROK; Z += vz * KROK;
    // Stranou: pilot srovnává na osu dráhy, náklon odpovídá bočnímu zrychlení.
    const poryv = faze === 'sestup' ? 0.9 * Math.sin(t * 2.1) + 0.45 * Math.sin(t * 4.3 + 1) : 0;
    const ax = faze === 'sestup' ? -1.5 * (X - STRED) - 1.9 * vx + poryv : faze === 'stoupani' ? 2.1 * hladce((tf - 0.8) / 2) : -5 * vx;
    vx += ax * KROK; X += vx * KROK;
    const cilN = faze === 'sestup' || faze === 'stoupani' ? st(Math.atan(ax / TIHA)) : 0;
    vn += (70 * (cilN - naklon) - (faze === 'dojezd' ? 4 : 9) * vn) * KROK; naklon += vn * KROK;

    // Lano a saně
    for (let i = 1; i < N; i++) {
      const q = b[i], o = pb[i], posl = i === ZL, od = posl ? 0.95 : 1.3;
      const v = [q[0] - o[0], q[1] - o[1], q[2] - o[2]];
      for (let j = 0; j < 3; j++) { o[j] = q[j]; q[j] += v[j] * (1 - od * KROK * (posl && q[1] <= 0.001 ? 0.2 : 1)); }
      q[1] -= TIHA * KROK * KROK;
    }
    b[0][0] = X; b[0][1] = Math.max(Y, -0.1) + 1.1; b[0][2] = Z - 4.4;
    for (let k = 0; k < 24; k++) for (let i = 0; i < N - 1; i++) {
      const A = b[i], B = b[i + 1], d3 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], d = Math.hypot(d3[0], d3[1], d3[2]) || 1e-6;
      if (d <= ZCL) continue;
      const r = (d - ZCL) / d / (vaha[i] + vaha[i + 1]);
      for (let j = 0; j < 3; j++) { A[j] += d3[j] * r * vaha[i]; B[j] -= d3[j] * r * vaha[i + 1]; }
    }
    for (let i = 1; i < N; i++) {
      const q = b[i], o = pb[i];
      if (q[1] >= 0) continue;
      const dopad = (o[1] - q[1]) / KROK;
      if (i === ZL && !u.dosedS) { u.dosedS = t; u.kolejS[0] = q[2]; }
      q[1] = 0; o[1] = dopad > 1 && i === ZL ? -dopad * 0.22 * KROK : 0; // saně jednou lehce poskočí
      // Tření: zpomaluje, ale neobrátí směr.
      const vzS = (q[2] - o[2]) / KROK, brzda = Math.min(Math.abs(vzS), (i === ZL ? 3.3 : 2) * KROK);
      o[2] = q[2] - (vzS - Math.sign(vzS) * brzda) * KROK; o[0] = q[0] - (q[0] - o[0]) * 0.97;
    }
    if (faze === 'stoupani' && u.odlepS > 1e8 && b[ZL][1] > 0.02) { u.odlepS = t; u.kolejS[1] = b[ZL][2]; }

    if (krok++ % (1 / KROK / ZAZNAM) === 0) ven.push([X, Y, Z, naklon, vz, ...b.flat()]);
    if (faze === 'stoupani' && tf > 6.2) break;
  }
  return { zaznam: ven, ...u };
}

/* ---------- Dárky na padácích ---------- */

interface Darek { od: number; zaznam: Snimek[]; dopad: number; lehne: number; y: number; m: number; mAt: (y: number) => number; uhel: number; x: number }

/** Dárek odhozený ze saní ve snímku i. Snímek: dárek x, y · vrchlík x, y · nafouknutí. */
function shodit(let_: Snimek[], i: number, yZem: number, m1: number): Darek {
  const zav = 4 + CLANKU * 2, a = let_[i], c = let_[Math.min(i + 1, let_.length - 1)];
  const sx = (q: Snimek) => (q[zav] + q[zav + 2]) / 2, sy = (q: Snimek) => (q[zav + 1] + q[zav + 3]) / 2;
  let x = sx(a), y = sy(a) + 14, vx = (sx(c) - x) * ZAZNAM, vy = (sy(c) - sy(a)) * ZAZNAM;
  let px = x, py = y - 6, pvx = vx, pvy = vy, naf = 0;
  const y0 = y, HM = 0.12, CD = ((1 + HM) * G) / 78 ** 2; // ustálený pád 78 px/s
  const mAt = (yy: number) => mix(K, m1, mez((yy - y0) / (yZem - y0)));
  const ven: Snimek[] = [];
  let dopad = 0, lehne = 0, uhel = 0, t = 0, krok = 0;
  while (t < 16) {
    t += KROK;
    const m = mAt(y), vitr = VITR + 9 * Math.sin(t * 1.3 + i) + (dopad ? -16 : 0);
    naf = dopad ? Math.max(0.2, naf - KROK * 1.5) : hladce((t - 0.35) / 0.6);
    // Vrchlík nese skoro všechen odpor, dárek skoro všechnu hmotnost – odtud houpání.
    const rx = pvx - vitr, ry = pvy, r = Math.hypot(rx, ry), kp = Math.min(0.9 / KROK, ((0.0012 + CD * naf) * r) / HM);
    pvx -= rx * kp * KROK; pvy += (G - ry * kp) * KROK;
    if (!lehne) { px += pvx * KROK; py += pvy * KROK; }
    if (dopad < 1e-6 || y < yZem - 28 * m1 - 0.01 || Math.abs(vy) > 1) {
      const o = 0.0006 * Math.hypot(vx, vy);
      vx -= vx * o * KROK; vy += (G - vy * o) * KROK; x += vx * KROK; y += vy * KROK;
    }
    // Šňůry
    const L = 50 * m, dx = px - x, dy = py - y, d = Math.hypot(dx, dy) || 1e-6;
    if (d > L && !lehne) {
      const nx = dx / d, ny = dy / d, W = 1 / HM + (dopad ? 0 : 1), pre = d - L, rv = (pvx - vx) * nx + (pvy - vy) * ny;
      px -= (nx * pre) / HM / W; py -= (ny * pre) / HM / W; if (!dopad) { x += (nx * pre) / W; y += (ny * pre) / W; }
      if (rv > 0) { pvx -= (nx * rv) / HM / W; pvy -= (ny * rv) / HM / W; if (!dopad) { vx += (nx * rv) / W; vy += (ny * rv) / W; } }
    }
    const dno = yZem - 28 * m1;
    if (y >= dno && t > 0.5) {
      if (!dopad) { dopad = t; uhel = st(Math.atan2(px - x, y - py)); }
      y = dno; vy = vy > 25 ? -vy * 0.3 : 0; vx *= 0.2;
    }
    if (dopad && !lehne && py >= yZem - 5) { lehne = t; py = yZem - 5; }
    if (krok++ % (1 / KROK / ZAZNAM) === 0) ven.push([x, y, px, py, naf]);
    if (lehne && t > lehne + 0.3) break;
  }
  return { od: i / ZAZNAM, zaznam: ven, dopad, lehne: lehne || t, y: yZem, m: m1, mAt, uhel, x };
}

/** Najde okamžik odhozu tak, aby dárek dopadl na své místo. */
function namirit(let_: Snimek[], [cil, y, m]: number[]): Darek {
  let a = let_.findIndex((q) => q[4 + CLANKU * 2] < 1850), b = let_.findIndex((q) => q[5 + CLANKU * 2] < 60);
  for (let k = 0; k < 11 && b - a > 1; k++) { const s = (a + b) >> 1; if (shodit(let_, s, y, m).x > cil) a = s; else b = s; }
  return shodit(let_, a, y, m);
}

/* ---------- Přehrávání ---------- */

type Polozka = { f: JmenoFigury } | { f: 'pristani' } | { f: 'dopad' } | { f: 'uklid' } | { f: 'cekej'; d: number };
const cekej = (d: number): Polozka => ({ f: 'cekej', d });
const PROGRAMY: Record<Program, Polozka[]> = {
  akrobacie: [{ f: 'smycka' }, cekej(0.2), { f: 'vykrut' }],
  shoz: [{ f: 'shoz' }, { f: 'dopad' }],
  pristani: [{ f: 'prulet' }, cekej(0.2), { f: 'pristani' }],
  cely: [{ f: 'smycka' }, cekej(0.2), { f: 'shoz' }, { f: 'dopad' }, { f: 'vykrut' }, cekej(0.2), { f: 'pristani' }],
};
const PORADI: Program[] = ['akrobacie', 'shoz', 'pristani', 'cely'];
const PAUZA = 0.8; // s mezi programy (navíc k úklidu dráhy a k příletu)

interface Castice { x: number; y: number; vx: number; vy: number; g: number; r: number; t: number; zivot: number; zem: number }

class Letka {
  private k: Record<string, SVGElement> = {};
  private kruhy: SVGElement[];
  private castice: Castice[] = [];
  private figury = new Map<JmenoFigury, Snimek[]>();
  private pristani_?: Pristani;
  private darky_: Darek[] = [];
  private svg: SVGSVGElement;
  private fronta: Polozka[] = [];
  private cislo = 0;
  private t = 0;
  private od = 0;
  private do_ = 0;
  private tShoz = -1;
  private hodiny = 0;
  private emise = 0;
  private mobil = false;

  constructor(private hero: HTMLElement, private program: Program | 'stridat') {
    this.svg = hero.querySelector('.scena svg')!;
    this.svg.querySelectorAll<SVGElement>('[data-k]').forEach((e) => { this.k[e.dataset.k!] = e; });
    this.kruhy = [...this.k.castice.children] as SVGElement[];
    this.dalsiProgram();
    this.pripravit();
  }

  /** Další figury spočítá předem po kouskách, když má prohlížeč volno, aby start figury necukl. */
  private pripravit() {
    const ukoly = [() => this.let('shoz'), ...CILE.map((_, i) => () => this.darek(i)), () => this.let('vykrut'), () => this.let('prulet'), () => { this.pristani_ ??= pristani(); }];
    const volno = window.requestIdleCallback?.bind(window) ?? ((f: () => void) => setTimeout(f, 200));
    const dalsi = () => { ukoly.shift()?.(); if (ukoly.length) volno(dalsi); };
    volno(dalsi);
  }

  private darek(i: number) { return (this.darky_[i] ??= namirit(this.let('shoz'), CILE[i])); }

  private dalsiProgram() {
    const p = this.program === 'stridat' ? PORADI[this.cislo++ % PORADI.length] : this.program;
    this.fronta = [...PROGRAMY[p], { f: 'uklid' }, cekej(PAUZA)];
    this.zacit();
  }

  private let(f: JmenoFigury) {
    let z = this.figury.get(f);
    if (!z) this.figury.set(f, (z = letZBoku(FIGURY[f])));
    return z;
  }

  /** Viditelná část kresby v jejích souřadnicích. Poměrem dvou obdélníků, aby nevadil CSS zoom stránky.
      Na mobilu je nad scénou text: tam obloha končí kousek nad měsícem. */
  private okno() {
    const s = this.svg.getBoundingClientRect(), r = this.hero.getBoundingClientRect(), m = 960 / s.height;
    const h = (r.top - s.top) * m, text = h < -200;
    return { l: (r.left - s.left) * m, p: (r.right - s.left) * m, h: text ? 30 : h, text };
  }

  private zacit() {
    const p = this.fronta[0];
    this.t = 0; this.od = 0; this.emise = 0;
    const zBoku = p.f in FIGURY;
    this.mobil = this.okno().text;
    this.ukaz('bok', zBoku); this.ukaz('zezadu', p.f === 'pristani');
    if (zBoku) {
      // Úseky mimo obrazovku přeskočit, jinak by se na úzkém displeji dlouho nic nedělo.
      const z = this.let(p.f as JmenoFigury), o = this.okno(), zad = z[0].length - 2;
      const videt = (x: number, y: number) => x > o.l - 110 && x < o.p + 110 && y > o.h - 110;
      let a = z.findIndex((q) => videt(q[0], q[1])), b = z.length - 1;
      while (b > a && !videt(z[b][zad], z[b][zad + 1])) b--;
      a = Math.max(0, a);
      this.od = a / ZAZNAM; this.do_ = b / ZAZNAM + 0.6;
      if (p.f === 'shoz') { CILE.forEach((_, i) => this.darek(i)); this.tShoz = this.od; }
    } else if (p.f === 'pristani') { this.pristani_ ??= pristani(); this.do_ = this.pristani_.zaznam.length / ZAZNAM; }
    else if (p.f === 'cekej') this.do_ = p.d;
    else if (p.f === 'uklid') this.do_ = this.tShoz >= 0 || this.k.koleje.hasAttribute('d') ? 1 : 0;
    else this.do_ = 1e9;
  }

  krok(dt: number) {
    this.hodiny += dt; this.t += dt;
    const pred = this.tShoz;
    if (this.tShoz >= 0) this.tShoz += dt;
    const p = this.fronta[0], t = this.od + this.t;
    if (p.f in FIGURY) this.kresliBok(p.f as JmenoFigury, t);
    else if (p.f === 'pristani') this.kresliPristani(t, dt);
    if (this.tShoz >= 0) this.kresliDarky(pred, this.tShoz, p.f === 'uklid' ? 1 - mez(this.t) : 1);
    if (p.f === 'uklid') this.k.koleje.style.opacity = String(1 - mez(this.t));
    this.kresliCastice(dt);

    const lezi = p.f === 'dopad' && this.tShoz > Math.max(...this.darky_.map((d) => d.od + d.lehne)) + 1.2;
    if (t >= this.do_ || lezi) {
      if (p.f === 'uklid') { this.tShoz = -1; this.k.koleje.removeAttribute('d'); this.k.koleje.style.opacity = '1'; }
      this.fronta.shift();
      if (this.fronta.length) this.zacit(); else this.dalsiProgram();
    }
  }

  private ukaz(jm: string, ano: boolean) { this.k[jm].style.display = ano ? '' : 'none'; }
  private atr(jm: string, a: Record<string, string | number>) { for (const n in a) this.k[jm].setAttribute(n, typeof a[n] === 'number' ? f1(a[n] as number) : String(a[n])); }

  private kresliBok(jm: JmenoFigury, t: number) {
    const f = FIGURY[jm], z = this.let(jm), q = snimekV(z, t), [x, y, naklon, fi] = q, zad = q.length - 2;
    const co = Math.cos(fi), si = Math.sin(fi);
    // Na mobilu letadlo se saněmi zmizí ve tmě dřív, než by vletělo za text.
    // Na konci figury se rozplyne i zbytek kouřové stopy.
    this.k.bok.style.opacity = f1((this.mobil ? mez((Math.min(y, q[zad + 1]) + 70) / 90) : 1) * mez((this.do_ - t) / 0.5));
    this.atr('letadlo', { transform: `translate(${f1(x)} ${f1(y)}) rotate(${f1(st(naklon))}) scale(${K} ${K * f.smer}) translate(-85 -32)` });
    // Výkrut: trup je válec, mění se jen to, co z něj vyčnívá. Bližší půlka křídla jde před trup, vzdálenější za něj.
    const svisle = `translate(0 32) scale(1 ${co.toFixed(3)}) translate(0 -32)`;
    this.atr('nahoru', { transform: svisle }); this.atr('kabina', { transform: svisle });
    const plocha = (blizsi: string, dalsi: string, stred: number, rozpeti: number, tl: number) => {
      const s = 32 + stred * co, h = Math.abs(si) * rozpeti / 2, o = (tl / 2) * Math.abs(co) + 1.2 * Math.abs(si), dolu = si >= 0 ? 1 : -1;
      const dej = (e: string, sm: number) => this.atr(e, { y: sm > 0 ? s - o : s - h - o, height: h + 2 * o });
      dej(blizsi, dolu); dej(dalsi, -dolu);
    };
    plocha('kridloP', 'kridloZ', -25, 220, 8); plocha('vyskaP', 'vyskaZ', -10.5, 78, 5);
    const lopatka = 52 * Math.abs(Math.cos(this.hodiny * 61));
    this.atr('vrtule', { y: 32 - lopatka / 2, height: Math.max(3, lopatka) });

    const zx = q[zad - 2], zy = q[zad - 1];
    this.atr('sane', { transform: `translate(${f1(zx)} ${f1(zy)}) rotate(${f1(st(Math.atan2(zy - q[zad + 1], zx - q[zad])))}) scale(${K} ${K * f.smer}) translate(-113 -6)` });
    let d = `M${f1(q[4])} ${f1(q[5])}`;
    for (let i = 1; i < CLANKU; i++) { const a = 4 + i * 2; d += `Q${f1(q[a])} ${f1(q[a + 1])} ${f1((q[a] + q[a + 2]) / 2)} ${f1((q[a + 1] + q[a + 3]) / 2)}`; }
    this.atr('lano', { d: `${d}L${f1(zx)} ${f1(zy)}` });

    // Kouřová stopa: kudy saně opravdu letěly, starší část se rozšiřuje a odnáší ji vítr.
    [[0.06, 0.42, 3, 0.4], [0.4, 0.95, 5, 0.22], [0.93, 1.7, 8, 0.11]].forEach(([a, b, w, o], i) => {
      let c = '';
      for (let s = a; s <= b; s += 0.035) { const cas = t - s; if (cas < this.od) break; const h = snimekV(z, cas); c += `${c ? 'L' : 'M'}${f1(h[zad] + VITR * s)} ${f1(h[zad + 1] + 6 * s)}`; }
      this.atr(`stopa${i + 1}`, { d: c || 'M0 0', 'stroke-width': w, 'stroke-opacity': o });
    });
  }

  private kresliPristani(t: number, dt: number) {
    const P = this.pristani_!, q = snimekV(P.zaznam, t), [X, Y, Z, naklon, v] = q, konec = P.zaznam.length / ZAZNAM;
    const sX = q[5 + ZL * 3], sY = q[6 + ZL * 3], sZ = q[7 + ZL * 3];
    // Na mobilu je nad scénou text, letadlo tam nemá odkud přiletět, proto se plynule objeví.
    const nabeh = this.mobil ? mez((t - 0.4) / 0.5) : 1;
    this.k.zezadu.style.opacity = f1(nabeh * mez((konec - t) / 1.2));
    const l = promitni(X, Math.max(Y, 0), Z), telo = promitni(X, Math.max(Y, -0.25), Z), s = promitni(sX, sY, Math.max(sZ, 3));
    this.atr('zletadlo', { transform: `translate(${f1(telo.x)} ${f1(telo.y)}) rotate(${f1(naklon)}) scale(${(telo.m / 20).toFixed(4)})` });
    this.atr('zlyze', { transform: `translate(${f1(l.x)} ${f1(l.y)}) rotate(${f1(Y > 0.02 ? naklon : naklon * 0.35)}) scale(${(l.m / 20).toFixed(4)})` });
    this.atr('zvrtule', { transform: `rotate(${f1((this.hodiny * 1900) % 360)} 0 -42)` });
    this.k.majak.style.opacity = this.hodiny % 1.1 < 0.12 ? '1' : '.25';
    const jede = sY < 0.03 && t > P.dosedS, drnca = jede ? Math.sin(sZ * 2.1) * 1.4 * mez(v / 10) : (sX - X) * -2;
    // Saně visí za letadlem, takže by těsně před pozorovatelem byly obrovské; vynoří se ze tmy až o kus dál.
    const vidS = f1(mez((sZ - 8) / 5));
    this.k.zsane.style.opacity = vidS; this.k.zlano.style.opacity = vidS;
    this.atr('zsane', { transform: `translate(${f1(s.x)} ${f1(s.y)}) rotate(${f1(drnca)}) scale(${(s.m * 0.033).toFixed(4)})` });
    let d = '';
    for (let i = 0; i <= ZL; i++) { const a = 5 + i * 3; if (q[a + 2] < 3.5) break; const b = promitni(q[a], q[a + 1] + (i === ZL ? 0.75 : 0.05), q[a + 2]); d += `${d ? 'L' : 'M'}${f1(b.x)} ${f1(b.y)}`; }
    this.atr('zlano', { d: d || 'M0 0', 'stroke-width': mez(l.m * 0.07, 0.6, 2.4) });
    const stin = (jm: string, x: number, y: number, z: number, sire: number) => {
      const g = promitni(x - y * 0.12, 0, Math.max(z, 3)), h = Math.max(0, y);
      this.atr(jm, { cx: g.x, cy: g.y, rx: g.m * sire * (1 + h * 0.05), ry: g.m * sire * 0.1 }); this.k[jm].style.opacity = f1(0.34 / (1 + h * 0.4));
    };
    stin('stinL', X, Y, Z, 4.4); stin('stinS', sX, sY, sZ, 1.5);

    // Stopy lyží zůstávají na dráze.
    const pas = (z0: number, z1: number, x: number, w: number) => {
      const A = promitni(x - w, 0, z0), B = promitni(x + w, 0, z0), C = promitni(x + w, 0, z1), D = promitni(x - w, 0, z1);
      return `M${f1(A.x)} ${f1(A.y)}L${f1(B.x)} ${f1(B.y)}L${f1(C.x)} ${f1(C.y)}L${f1(D.x)} ${f1(D.y)}z`;
    };
    let kol = '';
    if (t > P.dosedS) { const z1 = t < P.odlepS ? sZ : P.kolejS[1]; kol += pas(P.kolejS[0], z1, STRED - 0.95, 0.13) + pas(P.kolejS[0], z1, STRED + 0.95, 0.13); }
    if (t > P.dosedL) { const z1 = t < P.odlepL ? Z : P.kolejL[1]; kol += pas(P.kolejL[0], z1, STRED - 1.35, 0.17) + pas(P.kolejL[0], z1, STRED + 1.35, 0.17); }
    if (kol) this.atr('koleje', { d: kol });

    // Sníh od lyží: při dosednutí vyletí najednou, při jízdě podle rychlosti.
    const prach = (x: number, z: number, n: number, sila: number, roz: number) => {
      const g = promitni(x, 0, z);
      for (let i = 0; i < n; i++) { const sm = Math.random() < 0.5 ? -1 : 1; this.pridej(g.x + sm * roz * g.m, g.y, sm * (0.4 + Math.random() * 2.2) * sila * g.m, -(0.8 + Math.random() * 2.6) * sila * g.m, TIHA * 0.7 * g.m, (0.05 + Math.random() * 0.13) * g.m, 0.9, g.y); }
    };
    if (t >= P.dosedS && t - dt < P.dosedS) prach(sX, sZ, 24, 1.1, 0.9);
    if (t >= P.dosedL && t - dt < P.dosedL) prach(X, Z, 26, 1, 1.35);
    if (v > 0.6 && (jede || (Y < 0.02 && t > P.dosedL))) {
      this.emise += dt * 60 * mez(v / 12);
      while (this.emise > 1) { this.emise--; const naSane = jede && Math.random() < 0.6; if (naSane) prach(sX, sZ, 1, 0.35 + 0.5 * mez(v / 12), 0.95); else if (Y < 0.02) prach(X, Z, 1, 0.35 + 0.5 * mez(v / 12), 1.35); }
    }
  }

  private kresliDarky(pred: number, ted: number, viditelnost: number) {
    this.k.darky.style.opacity = f1(viditelnost);
    this.darky_.forEach((d, i) => {
      const u = ted - d.od;
      this.ukaz(`darek${i}`, u >= 0);
      if (u < 0) return;
      const [x, y, px, py, naf] = snimekV(d.zaznam, u), m = d.mAt(y), po = u - d.dopad;
      const uhel = st(Math.atan2(px - x, y - py)), napnuto = mez((u - 0.35) / 0.4);
      // Po dopadu se krabice zhoupne do klidové polohy a pružně se stlačí.
      const rot = po < 0 ? uhel * 0.85 * napnuto + (1 - napnuto) * u * -40 : NAKLON[i] + (d.uhel * 0.85 - NAKLON[i]) * Math.exp(-6 * po) * Math.cos(13 * po);
      const stlac = po < 0 ? 0 : 0.2 * Math.exp(-8 * po) * Math.cos(24 * po);
      const r = (rot * Math.PI) / 180, bx = po < 0 ? x - Math.sin(r) * 28 * m : x, by = po < 0 ? y + Math.cos(r) * 28 * m : y + 28 * m + 3 * m * mez(po / 0.12);
      this.atr(`krab${i}`, { transform: `translate(${f1(bx)} ${f1(by)}) rotate(${f1(rot)}) scale(${(m * (1 + stlac * 0.6)).toFixed(3)} ${(m * (1 - stlac)).toFixed(3)})` });
      // Vrchlík: rozevírá se, dýchá, po dopadu splaskne a lehne si vedle dárku.
      const spl = hladce((u - d.lehne + 0.25) / 0.7), dech = 1 + 0.035 * Math.sin(u * 5 + i) * naf, sir = po > 0 ? 1 - 0.1 * spl : 0.22 + 0.78 * naf;
      const vys = po > 0 ? mix(mix(0.62, 1, mez(1 - po * 1.4)), 0.24, spl) : 0.5 + 0.5 * naf, uv = uhel * (1 - spl) * (po > 0 ? Math.max(0.35, 1 - po) : 1) + spl * -4;
      this.atr(`padak${i}`, { transform: `translate(${f1(px)} ${f1(py)}) rotate(${f1(uv)}) scale(${(m * sir * dech).toFixed(3)} ${(m * vys).toFixed(3)})` });
      this.k[`padak${i}`].style.opacity = f1(mez((u - 0.3) / 0.12));
      const ur = (uv * Math.PI) / 180, hx = x + (po > 0 ? Math.sin(r) * 28 * m : 0), hy = y + (po > 0 ? 3 * m : 0), vule = Math.max(0, 50 * m - Math.hypot(px - x, py - y)) * 0.45;
      const sn = [-38, -19, 19, 38].map((o) => { const ex = px + Math.cos(ur) * o * m * sir, ey = py + Math.sin(ur) * o * m * sir; return `M${f1(hx)} ${f1(hy)}Q${f1((hx + ex) / 2)} ${f1(Math.min((hy + ey) / 2 + vule, d.y - 1))} ${f1(ex)} ${f1(ey)}`; }).join('');
      this.atr(`snury${i}`, { d: sn }); this.k[`snury${i}`].style.opacity = f1(naf > 0.05 ? 0.85 - 0.45 * spl : 0);
      const bliz = mez(1 - (d.y - by) / 260);
      this.atr(`dstin${i}`, { cx: bx, cy: d.y + 1, rx: 17 * d.m * (1.6 - 0.6 * bliz), ry: 3.6 * d.m }); this.k[`dstin${i}`].style.opacity = f1(0.24 * bliz * bliz);
      const nav = po < 0 ? 0 : hladce(po / 0.22);
      this.atr(`zavej${i}`, { cx: bx, cy: d.y + 3.5 * d.m, rx: 21 * d.m * nav, ry: 4.6 * d.m * nav });
      if (ted >= d.od + d.dopad && pred < d.od + d.dopad) for (let j = 0; j < 13; j++) {
        const sm = j % 2 ? 1 : -1; this.pridej(bx + sm * 12 * d.m, d.y, sm * (12 + Math.random() * 52) * d.m, -(25 + Math.random() * 62) * d.m, G, (1.4 + Math.random() * 2.6) * d.m, 0.9, d.y + 2);
      }
      if (ted >= d.od + d.lehne && pred < d.od + d.lehne) for (let j = 0; j < 5; j++) this.pridej(px + (j - 2) * 14 * d.m, d.y, (j - 2) * 9, -12 - Math.random() * 18, G * 0.6, 1.6 * d.m, 0.6, d.y + 2);
    });
  }

  private pridej(x: number, y: number, vx: number, vy: number, g: number, r: number, zivot: number, zem: number) {
    if (this.castice.length < this.kruhy.length) this.castice.push({ x, y, vx, vy, g, r, t: 0, zivot: zivot * (0.6 + Math.random() * 0.5), zem });
  }

  private kresliCastice(dt: number) {
    this.castice = this.castice.filter((c) => (c.t += dt) < c.zivot);
    this.kruhy.forEach((e, i) => {
      const c = this.castice[i];
      if (!c) { if (e.getAttribute('r') !== '0') e.setAttribute('r', '0'); return; }
      c.vx -= c.vx * 1.8 * dt; c.vy += (c.g - c.vy * 1.2) * dt; c.x += c.vx * dt; c.y = Math.min(c.zem, c.y + c.vy * dt);
      const q = c.t / c.zivot;
      e.setAttribute('cx', f1(c.x)); e.setAttribute('cy', f1(c.y)); e.setAttribute('r', f1(c.r * (1 + q * 1.8))); e.setAttribute('opacity', f1(0.8 * (1 - q) ** 1.3));
    });
  }
}

export function spustit(hero: HTMLElement) {
  const klid = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pauza = () => document.documentElement.classList.contains('pauza');
  const jmena = [...PORADI, 'stridat'];
  // Výběr programu: ?let=akrobacie | shoz | pristani | cely, jinak podle Nastavení webu.
  const zAdresy = new URLSearchParams(location.search).get('let');
  const program = [zAdresy, hero.dataset.let].find((p) => p && jmena.includes(p)) ?? 'stridat';

  let letka: Letka | undefined, videt = true, pred: number | null = null, raf = 0;
  new IntersectionObserver(([z]) => { videt = z.isIntersecting; }).observe(hero);
  const snimek = (ted: number) => {
    raf = requestAnimationFrame(snimek);
    const dt = pred === null ? 0 : Math.min((ted - pred) / 1000, 0.05);
    pred = ted;
    // Zastavené animace už při načtení: letadlo stojí před měsícem.
    if (pauza()) { hero.dataset.leti = ''; return; }
    if (!videt) return;
    letka ??= new Letka(hero, program as Program | 'stridat');
    letka.krok(dt);
    hero.dataset.leti = '';
    if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__letka = letka;
  };
  const nastavit = () => {
    cancelAnimationFrame(raf); pred = null;
    if (!klid.matches) raf = requestAnimationFrame(snimek);
  };
  klid.addEventListener('change', nastavit);
  nastavit();
}
