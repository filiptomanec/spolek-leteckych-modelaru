/**
 * Kresby silvestrovského režimu (varianta C „Raketa s doutnákem“). Vrací hotové SVG jako text, do stránky
 * ho vloží src/lib/silvestr.ts. Modul se stahuje jen 31. 12. a 1. 1., jindy web nezatěžuje.
 * Kresba má souřadnice 1440 × 960 jako vánoční úvod; na mobilu je vidět výřez x 640–1380.
 * Animace opakovaných výbuchů jsou v src/styles/silvestr.css, jednorázový děj řídí silvestr.ts přes data-k.
 */

const ZLUTA = '#FFD60A', CERVENA = '#E5372B', ZELENA = '#35B874', TMAVA = '#07131F', PAPIR = '#F3F7F9';

const r1 = (n: number) => +n.toFixed(1);
/** Pokaždé stejná „náhodná“ řada čísel. */
const nahodne = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const umisti = (x: number, y: number, kresba: string, otoceni = 0, m = 1) =>
  `<g transform="translate(${x} ${y})${otoceni ? ` rotate(${otoceni})` : ''}${m !== 1 ? ` scale(${m})` : ''}">${kresba}</g>`;

/* ---------- Ohňostroj: každá vrstva výbuchu je jedna cesta ---------- */

type Bod = [number, number];
type Typ = 'pivonka' | 'vrba' | 'kruh';
interface Vybuch { x: number; y: number; r: number; typ: Typ; a: string; d: number; t: number; op?: number }

const tecky = (body: Bod[]) => body.map(([x, y]) => `M${r1(x)} ${r1(y)}h.01`).join('');
const dokola = <T>(n: number, f: (u: number, i: number) => T, od = 0) => Array.from({ length: n }, (_, i) => f(od + (i / n) * Math.PI * 2, i));

function paprsky(typ: Typ, r: number, a: string): string {
  const b = PAPIR, cos = Math.cos, sin = Math.sin;
  if (typ === 'pivonka') {
    const p = dokola(18, (u, i): Bod => [u, r * (i % 2 ? 0.84 : 1)]);
    return `<path d="${p.map(([u, R]) => `M${r1(cos(u) * r * 0.42)} ${r1(sin(u) * r * 0.42)}L${r1(cos(u) * R * 0.9)} ${r1(sin(u) * R * 0.9)}`).join('')}" stroke="${a}" stroke-width="${r1(r * 0.035 + 1)}"/>`
      + `<path d="${tecky(p.map(([u, R]) => [cos(u) * R, sin(u) * R]))}" stroke="${b}" stroke-width="${r1(r * 0.06 + 2)}"/>`
      + `<path d="${dokola(9, (u) => `M${r1(cos(u) * r * 0.14)} ${r1(sin(u) * r * 0.14)}L${r1(cos(u) * r * 0.32)} ${r1(sin(u) * r * 0.32)}`, 0.2).join('')}" stroke="${b}" stroke-width="${r1(r * 0.03 + 1)}"/>`;
  }
  if (typ === 'vrba') {
    const p = dokola(16, (u, i): Bod => [cos(u) * r * (i % 2 ? 0.8 : 1), sin(u) * r * (i % 2 ? 0.7 : 0.85)]);
    return `<path d="${p.map(([x, y]) => `M${r1(x * 0.2)} ${r1(y * 0.2)}Q${r1(x * 0.8)} ${r1(y - r * 0.12)} ${r1(x)} ${r1(y + r * 0.38)}`).join('')}" stroke="${a}" stroke-width="${r1(r * 0.03 + 1)}"/>`
      + `<path d="${tecky(p.map(([x, y]) => [x, y + r * 0.38 + 6]))}" stroke="${b}" stroke-width="${r1(r * 0.05 + 2)}"/>`;
  }
  return `<path d="${tecky([...dokola(20, (u): Bod => [cos(u) * r, sin(u) * r]), ...dokola(8, (u): Bod => [cos(u) * r * 0.36, sin(u) * r * 0.36])])}" stroke="${a}" stroke-width="${r1(r * 0.07 + 2)}"/>`
    + `<path d="${tecky(dokola(14, (u): Bod => [cos(u) * r * 0.7, sin(u) * r * 0.7], 0.2))}" stroke="${b}" stroke-width="${r1(r * 0.055 + 2)}"/>`;
}

/** Opakovaný výbuch i s raketou, která k němu zpoza kopce vyletí. */
function vybuch({ x, y, r, typ, a, d, t, op = 1 }: Vybuch): string {
  const cas = `animation-duration:${t}s;animation-delay:${r1(-d)}s`;
  return `<g opacity="${op}"><path class="sil-raketa" pathLength="1" d="M${x + 14} 800Q${x + 10} ${(y + 800) / 2} ${x} ${y}" stroke="${PAPIR}" stroke-width="3" stroke-dasharray=".22 1" style="${cas}"/>`
    + `<g transform="translate(${x} ${y})"><g class="sil-vybuch" style="${cas}">${paprsky(typ, r, a)}</g></g></g>`;
}

const SNIH = 'M-1000 812Q-400 852 0 838 260 790 560 812T1040 802 1440 822Q1900 850 2440 806V961H-1000z';
const zare = (l: Vybuch[]) => l.map((o) => `<path class="sil-zare" d="${SNIH}" fill="${o.a}" style="animation-duration:${o.t}s;animation-delay:${r1(-o.d)}s"/>`).join('');

/* Velká show: vzadu hodně malých a tlumených výbuchů, před nimi velké. Časy jsou rozložené rovnoměrně, takže pořád něco září. */
const BARVY = [ZLUTA, '#FF6A5C', '#5FD698', '#8CC4F0', '#FFF1A8'];
const TYPY: Typ[] = ['pivonka', 'vrba', 'kruh'];
type Zapis = [x: number, y: number, r: number, typ: number, barva: number];
const rozloz = (l: Zapis[], t: number, op?: number): Vybuch[] =>
  l.map(([x, y, r, typ, b], i) => ({ x, y, r, typ: TYPY[typ], a: BARVY[b], t, op, d: r1(((i * 0.618) % 1) * t + 0.3) }));

const VZADU = rozloz([
  [575, 420, 40, 0, 3], [640, 300, 34, 2, 1], [700, 640, 38, 1, 0], [790, 130, 36, 2, 2], [830, 400, 46, 0, 4], [930, 650, 34, 0, 1], [985, 135, 40, 1, 3], [1010, 560, 44, 2, 0],
  [1100, 400, 36, 0, 2], [1175, 125, 38, 2, 4], [1200, 640, 40, 0, 3], [1300, 390, 46, 1, 1], [1350, 130, 36, 0, 0], [1410, 440, 40, 2, 2], [1420, 660, 34, 0, 4], [600, 590, 36, 2, 0],
], 6.2, 0.55);
const VPREDU = rozloz([[875, 585, 104, 0, 2], [1140, 565, 112, 1, 0], [1375, 560, 92, 2, 1], [660, 520, 88, 1, 1], [1010, 480, 84, 2, 3], [1260, 470, 90, 0, 4], [770, 470, 78, 0, 0], [1390, 230, 86, 0, 3]], 7);
const OBRI = rozloz([[800, 300, 190, 0, 1], [1230, 310, 205, 2, 3], [1020, 280, 180, 1, 2]], 7.6, 0.34);
/** Nedočkavci na obzoru už 31. 12. */
const NEDOCKAVI = rozloz([[772, 612, 44, 0, 1], [1322, 590, 52, 1, 0], [880, 655, 26, 2, 2], [1235, 640, 28, 0, 2]], 7);
const RANNI = rozloz([[1050, 205, 118, 0, 0], [735, 480, 96, 0, 1], [1235, 455, 98, 1, 0], [700, 192, 72, 2, 2], [1385, 520, 74, 2, 1], [900, 500, 78, 0, 2], [1375, 175, 72, 1, 1], [1060, 480, 70, 2, 0]], 7);
const ohnostroj = (...l: Vybuch[][]) => l.flat().map(vybuch).join('');

/* ---------- Doutnák ---------- */

const DOUTNAK: number[][] = [[700, 870, 740, 942, 780, 906], [815, 875, 850, 938, 885, 916], [930, 890, 955, 942, 985, 906], [996, 893, 1003, 886, 1003, 872]];
const DOUTNAK_D = `M660 905${DOUTNAK.map((c) => `C${c.join(' ')}`).join('')}`;
/** Body podél doutnáku: x, y, vzdálenost od začátku. */
const BODY = (() => {
  const b: [number, number, number][] = [[660, 905, 0]];
  let x = 660, y = 905, d = 0;
  for (const [a1, b1, a2, b2, x2, y2] of DOUTNAK) {
    for (let i = 1; i <= 24; i++) {
      const t = i / 24, u = 1 - t, p = b[b.length - 1];
      const X = u ** 3 * x + 3 * u * u * t * a1 + 3 * u * t * t * a2 + t ** 3 * x2, Y = u ** 3 * y + 3 * u * u * t * b1 + 3 * u * t * t * b2 + t ** 3 * y2;
      d += Math.hypot(X - p[0], Y - p[1]);
      b.push([X, Y, d]);
    }
    x = x2; y = y2;
  }
  return b;
})();
/** Kde je jiskra, když shořel podíl q (0–1) doutnáku. */
export function jiskra(q: number): string {
  const L = BODY[BODY.length - 1][2] * q, i = Math.max(1, BODY.findIndex((b) => b[2] >= L)), a = BODY[i - 1], b = BODY[i], k = (L - a[2]) / (b[2] - a[2]);
  return `translate(${r1(a[0] + (b[0] - a[0]) * k)} ${r1(a[1] + (b[1] - a[1]) * k)})`;
}

/* ---------- Letadlo s transparentem ---------- */

/** Výchylka látky ve vzdálenosti s za letadlem: vlna běží dozadu a ke konci sílí. */
const vlna = (s: number, t: number) => (2 + s * 0.024) * Math.sin(s * 0.02 - t * 4);
export function latka(L: number, H: number, t: number): string {
  const s = Array.from({ length: L / 20 + 1 }, (_, i) => i * 20);
  const okraj = (o: number) => s.map((x) => `${-x} ${(vlna(x, t) + o).toFixed(1)}`);
  return `M${okraj(-H / 2).join('L')}L${30 - L} ${vlna(L - 30, t).toFixed(1)}L${okraj(H / 2).reverse().join('L')}z`;
}
export const pismeno = (s: number, t: number) =>
  `translate(${-s} ${vlna(s, t).toFixed(1)}) rotate(${((-Math.atan((vlna(s + 4, t) - vlna(s - 4, t)) / 8) * 180) / Math.PI).toFixed(1)})`;

const letadlo = (m: number) => `<g transform="rotate(-2) scale(${m}) translate(-85 -32)">
<rect x="72" y="3" width="76" height="8" rx="4" fill="#C9D8E0"/><path d="M2 27L-9-8H11L32 24z" fill="#B3241B"/><path d="M112 44v16M140 44v16M108 20l-6-12M134 20l4-12" stroke="#F4F8F7" stroke-width="3"/><path d="M86 62h66q9 0 11-8" stroke="${ZLUTA}" stroke-width="4" stroke-linecap="round"/>
<path d="M-4 27Q58 16 112 15 168 15 181 32 168 49 112 49 58 47-4 36z" fill="${CERVENA}"/><path d="M-3 33.5Q70 36 178 34" stroke="#F4F8F7" stroke-width="2.4"/><path d="M103 17.5Q128 13 142 18L153 28H103z" fill="${TMAVA}"/>
<rect x="72" y="0" width="76" height="8" rx="4" fill="#F4F8F7"/><ellipse cx="183" cy="32" rx="3.5" ry="27" fill="#D6E2E8" opacity=".5"/></g>`;

/** x, y = střed letadla; m = měřítko; H = výška látky; F = velikost písma. */
function vlek({ x, y, m, H, F, text }: { x: number; y: number; m: number; H: number; F: number; text: string }): string {
  const sirka = (z: string) => F * (z === ' ' ? 0.24 : /W/.test(z) ? 0.74 : /[MN]/.test(z) ? 0.56 : /[ELF]/.test(z) ? 0.43 : /I/.test(z) ? 0.29 : /J/.test(z) ? 0.38 : 0.5);
  const mista: number[] = [];
  let p = 26;
  for (const z of [...text].reverse()) { mista.unshift(r1(p + sirka(z) / 2)); p += sirka(z); }
  const L = Math.ceil((p + 50) / 20) * 20, zad = r1(-89 * m), bx = zad - 78;
  return `<g data-k="vlek" data-x="${x}" data-y="${y}" transform="translate(${x} ${y})"><path d="M${zad} 0Q${zad - 20} 9 ${zad - 40} 8L${bx} ${10 - H / 2}M${zad - 40} 8L${bx} ${10 + H / 2}" stroke="#D7E1E6" stroke-width="2"/>
<g transform="translate(${bx} 10)"><path data-k="latka" data-l="${L}" data-h="${H}" d="${latka(L, H, 0)}" fill="${PAPIR}"/><path d="M0 ${-H / 2 - 5}V${H / 2 + 5}" stroke="${CERVENA}" stroke-width="7" stroke-linecap="round"/>
<g fill="#B3241B" font-family="'Barlow Condensed',sans-serif" font-weight="900" font-size="${F}" text-anchor="middle">${[...text].map((z, i) => (z === ' ' ? '' : `<g data-p="${mista[i]}" transform="${pismeno(mista[i], 0)}"><text y="${r1(F * 0.355)}">${z}</text></g>`)).join('')}</g></g>
${letadlo(m)}</g>`;
}

/* ---------- Krajina (stejná jako vánoční úvod) ---------- */

const nahoda = nahodne(7);
const HVEZDY = Array.from({ length: 120 }, () => [Math.round(-300 + nahoda() * 2040), Math.round(-900 + nahoda() * 1530), [2, 2.6, 3.4][Math.floor(nahoda() * 3)]])
  .filter(([x, y]) => !(x > -60 && x < 640 && y > 100 && y < 740)); // za textem by vypadaly jako háčky a čárky
const hvezdy = (op: number) => [false, true].map((nad) => `<g${nad ? ' class="sil-nad"' : ''} stroke="#D7E1E6" stroke-linecap="round" opacity="${op}">${[2, 2.6, 3.4].map((s) => `<path d="${tecky(HVEZDY.filter((h) => h[2] === s && h[1] < 100 === nad).map((h): Bod => [h[0], h[1]]))}" stroke-width="${s}"/>`).join('')}</g>`).join('');
const mrak = (x: number, y: number, m: number, f: string, t: number, d: number) =>
  `<g class="sil-mrak" style="animation-duration:${t}s;animation-delay:-${d}s"><path transform="translate(${x} ${y}) scale(${m})" d="M-96 24a24 24 0 0 1 10-46 44 44 0 0 1 80-22 34 34 0 0 1 56 18 26 26 0 0 1 36 50z" fill="${f}"/></g>`;
const SVETLA = Array.from({ length: 9 }, (_, k) => {
  const q = (k / 8) ** 1.9, r = 2.2 + q * 6;
  return `<g class="sil-svetlo" style="animation-delay:${r1(-k * 0.18)}s">${[[972, 770], [1036, 1284]].map(([a, b]) => { const c = `cx="${r1(a + (b - a) * q)}" cy="${r1(806 + q * 150)}"`; return `<circle ${c} r="${r1(r * 2.1)}" fill="#FFB800" opacity=".3"/><circle ${c} r="${r1(r)}" fill="#FFB800"/>`; }).join('')}</g>`;
}).join('');
const SMRKY = [[28, 905, 0.85], [112, 925, 0.62], [560, 838, 0.5], [610, 846, 0.36], [1400, 846, 1.25], [1325, 850, 0.8], [-240, 880, 1.1], [-150, 870, 0.7], [-620, 890, 1.2], [1640, 862, 0.9], [1730, 880, 1.3], [2080, 872, 1]].map(([x, y, m]) =>
  umisti(x, y, '<path d="M-5 0h10v-16h-10z" fill="#3A2716"/><path d="M0-150L30-100H16L42-56H24L54-12H-54L-24-56H-42L-16-100H-30z" fill="#0D3B3A"/><path d="M0-150L30-100Q14-108 4-99T-30-100zM16-100L42-56Q24-66 6-56T-42-56L-34-70Q0-84 16-100z" fill="#F3F7F9"/>', 0, m)).join('');
const RUKAV = `<path d="M700 846v-104" stroke="${TMAVA}" stroke-width="5" stroke-linecap="round"/><g class="sil-rukav"><path d="M698 744l-64 8v18l64 8z" fill="#F4F8F7"/><path d="M698 744l-14 1.7v30.6l14 1.7zM670 747.5l-14 1.8v23.4l14 1.8z" fill="${CERVENA}"/></g>`;

function krajina(kopec: string, snih: string, snih2: string, draha: string, odlesk: string, svetla: string): string {
  return `<path d="M-1000 742Q-500 790 0 760 240 690 520 752T1010 742 1440 716Q1900 690 2440 740V961H-1000z" fill="${kopec}"/><path d="${SNIH}" fill="${snih}"/>
<path d="M-1000 880Q-500 930 0 900 300 850 640 900T1440 880Q1950 905 2440 870V961H-1000z" fill="${snih2}"/>${odlesk}
<path d="M972 806h64l248 155H770z" fill="${draha}"/><path d="M1002.5 816h3l.3 8h-3.6zM1001.5 834h5l.4 14h-5.8zM1000 862h8l.7 22h-9.4zM998 902h12l1 34h-14z" fill="#5C7482"/>
${svetla}${SMRKY}${RUKAV}`;
}

/* ---------- Zásoby na oslavu. Počátek každé kresby je na zemi. ---------- */

const hvezda = (r: number) => `M${dokola(10, (u, i) => { const q = i % 2 ? r * 0.45 : r; return `${r1(Math.cos(u) * q)} ${r1(Math.sin(u) * q)}`; }, -Math.PI / 2).join('L')}z`;
type Krabice = [w: number, h: number, a: string, b: string, n: number];
const krabice = (w: number, h: number, a: string, b: string, n: number) => {
  const p = w / 2, k = (w - 8) / n, s = r1(k - 4), x = (i: number) => r1(-p + 6 + i * k), i = Array.from({ length: n }, (_, j) => j);
  return `<path d="${i.map((j) => `M${x(j)} ${2 - h}v-15h${s}v15z`).join('')}" fill="${PAPIR}"/><path d="${i.map((j) => `M${x(j)} ${-h - 13}h${s}v5h-${s}z`).join('')}" fill="${TMAVA}"/>
<path d="M${-p} 0V${-h}H${p}V0z" fill="${a}"/><path d="M${p - 11} 0V${-h}H${p}V0z" fill="${TMAVA}" opacity=".18"/><path d="M${-p} ${-h}H${p}v8H${-p}zM${-p} 0H${p}v-6H${-p}z" fill="${b}"/><path transform="translate(-5 ${-h / 2 - 1})" d="${hvezda(h * 0.3)}" fill="${b}"/>`;
};
const vyhorela = (w: number, h: number, a: string, b: string, n: number) => {
  const p = w / 2, k = (w - 8) / n, s = (k - 4) / 2;
  return `<path d="${Array.from({ length: n }, (_, i) => `M${r1(-p + 6 + i * k)} ${4 - h}v${-[13, 5, 16, 9, 3, 12][i % 6]}l${r1(s)} ${i % 2 ? 5 : -4}l${r1(s)} ${i % 2 ? -3 : 6}V${4 - h}z`).join('')}" fill="#5A515B"/>
<path d="M${-p} 0V${-h}H${p}V0z" fill="${a}"/><path d="M${p - 11} 0V${-h}H${p}V0z" fill="${TMAVA}" opacity=".18"/><path d="M${-p} 0H${p}v-6H${-p}z" fill="${b}"/><path transform="translate(-5 ${4 - h / 2})" d="${hvezda(h * 0.26)}" fill="${b}"/>
<path d="M${-p} ${-h - 1}H${p}v${r1(h * 0.3)}l-9-7-8 13-10-9-9 12-11-15-10 8-9-10-8 11z" fill="#2B262E"/><path d="M${p} ${-h}l17 9-5 17-12-7z" fill="${a}"/><path d="M${p} ${-h}l17 9-3 6-14-6z" fill="#2B262E"/>`;
};
const malaRaketa = (a: string) => `<path d="M0 0V-84" stroke="#8A5A2E" stroke-width="7" stroke-linecap="round"/><path d="M-22-66h44v-110h-44z" fill="${PAPIR}"/><path d="M-22-66h44v-24h-44zM-22-114h44v-24h-44zM-22-162h44v-14h-44z" fill="${a}"/><path d="M-30-176Q-14-200 0-228 14-200 30-176z" fill="${ZLUTA}"/>`;
const ohorek = (a: string) => `<path d="M0 0V-70" stroke="#8A5A2E" stroke-width="7" stroke-linecap="round"/><path d="M-20-58h40v-44l-9 8-11-12-10 11-10-8z" fill="${PAPIR}"/><path d="M-20-58h40v-20h-40z" fill="${a}"/><path d="M-20-103l10 8 10-11 11 12 9-8v12l-9 8-11-11-10 10-10-8z" fill="#3A323B"/>`;
const STOJAN = '<path d="M-7 3V-24H7V3z" fill="#5C7482"/><path d="M-13 3h26" stroke="#5C7482" stroke-width="5" stroke-linecap="round"/>';
const lahev = (plna = false) => `<path d="M-15 0V-46Q-15-60-6-69V-92H6V-69Q15-60 15-46V0z" fill="#1F6B3A"/><path d="M-10-4V-45Q-10-55-5-61" stroke="#5FAE7C" stroke-width="3" stroke-linecap="round"/><path d="M-6-93H6v24l4 6H-10l4-6z" fill="${ZLUTA}"/><path d="M-15-39h30v23h-30z" fill="#FFF8D6"/><path d="M-9-31H9M-9-24H4" stroke="#B3241B" stroke-width="3"/>${plna ? '' : `<ellipse cy="-93" rx="6" ry="2.5" fill="${TMAVA}"/>`}`;
const SPUNT = '<path d="M-4 0V-6H-7Q-8-14 0-14T7-6H4V0z" fill="#C89A62"/>';
const sklenka = (plna: number) => `<path d="M0-22V-2M-9-1H9" stroke="#4E6675" stroke-width="2.5" stroke-linecap="round"/>${plna ? `<path d="M-7.3-${plna}H7.3L5.5-27Q0-19-5.5-27z" fill="#FFC93C"/>` : ''}<path d="M-9-58L-6-28Q0-17 6-28L9-58z" fill="#FFF" opacity=".45"/><path d="M-9-58L-6-28Q0-17 6-28L9-58z" stroke="#4E6675" stroke-width="2.2" stroke-linejoin="round"/>`;
const BEDNA = '<path d="M-56 0V-32H56V0z" fill="#A06A38"/><path d="M-56-21H56M-56-10H56" stroke="#6E4522" stroke-width="2.5"/><path d="M-48 0V-32M48 0V-32" stroke="#6E4522" stroke-width="5"/>';
const KYBLIK = `<path d="M-27-40H27L20 0H-20z" fill="#9FB4C0"/><path d="M12-40H27L20 0H9z" fill="${TMAVA}" opacity=".15"/><path d="M-30-40H30" stroke="#C9D8E0" stroke-width="6" stroke-linecap="round"/><path d="M-20-43l8-9 9 6 7-8 10 8 7-5 2 8z" fill="#E6F1F6"/>`;

const KRABICE: { x: number; y: number; k: Krabice }[] = [
  { x: 760, y: 872, k: [88, 54, ZELENA, ZLUTA, 5] }, { x: 850, y: 864, k: [62, 42, ZLUTA, '#B3241B', 4] }, { x: 1094, y: 920, k: [88, 60, '#B3241B', ZLUTA, 5] },
];
/** Menší rakety: odkud (x, y), měřítko m a kde vybuchnou (X, Y). */
export const RAKETY = [
  { x: 905, y: 876, m: 0.52, barva: ZELENA, X: 965, Y: 440, r: 92, typ: 'pivonka', a: ZELENA }, { x: 800, y: 854, m: 0.46, barva: CERVENA, X: 700, Y: 545, r: 78, typ: 'vrba', a: CERVENA },
  { x: 1134, y: 868, m: 0.5, barva: CERVENA, X: 1130, Y: 575, r: 98, typ: 'vrba', a: ZLUTA }, { x: 1214, y: 860, m: 0.46, barva: ZELENA, X: 1300, Y: 570, r: 84, typ: 'kruh', a: CERVENA },
] as const;
const stojany = RAKETY.map(({ x, y, m }) => umisti(x, y + 8, STOJAN, 0, r1(m * 1.4))).join('');

const SALVY = KRABICE.map(({ x, y, k }, j) => umisti(x, y - k[1] - 12, [-70, -36, 0, 36, 70].map((d, i) =>
  `<path class="sil-salva" pathLength="1" d="M${d / 4} 0Q${r1(d * 0.7)} -120 ${d * 1.5} ${-190 + Math.abs(d) * 0.5}" stroke="${[ZLUTA, '#FFF8D6', CERVENA, ZLUTA, ZELENA][(i + j) % 5]}" stroke-width="7" stroke-linecap="round" stroke-dasharray=".14 1" style="animation-delay:${r1(-((i * 3 + j * 2) % 7) * 0.2)}s"/>`).join(''))).join('');

/* ---------- Letopočet z ohňostroje: každá číslice jedním tahem v poli 140 × 240 ---------- */

const CISLICE = [
  'M70 0C118 0 140 50 140 120C140 190 118 240 70 240C22 240 0 190 0 120C0 50 22 0 70 0z',
  'M24 44L80 0V240',
  'M0 66C0 22 30 0 70 0C112 0 140 24 140 64C140 128 44 176 2 240H142',
  'M4 30C20 8 44 0 68 0C108 0 134 22 134 58C134 94 106 114 64 114C110 114 140 136 140 176C140 216 110 240 68 240C38 240 14 228 0 204',
  'M104 240V0L0 168H142',
  'M128 0H22L12 104C30 90 48 86 68 86C112 86 140 116 140 160C140 208 110 240 66 240C36 240 14 228 0 206',
  'M118 8C60 20 4 80 4 160C4 212 32 240 72 240C112 240 140 212 140 168C140 126 112 100 74 100C38 100 12 122 4 156',
  'M0 0H140C102 70 66 150 52 240',
  'M70 112C32 112 10 90 10 56C10 22 34 0 70 0C106 0 130 22 130 56C130 90 108 112 70 112C28 112 0 136 0 176C0 216 28 240 70 240C112 240 140 216 140 176C140 136 112 112 70 112z',
  'M22 232C80 220 136 160 136 80C136 28 108 0 68 0C28 0 0 28 0 72C0 114 28 140 66 140C102 140 128 118 136 84',
];
function letopocet(rok: number): string {
  const tahy = (w: number, barva: string, dalsi: string) => [...String(rok)].map((c, i) => `<path transform="translate(${i * 174} 0)" d="${CISLICE[+c]}" stroke="${barva}" stroke-width="${w}" ${dalsi}/>`).join('');
  const okoli = dokola(26, (u, i) => {
    const X = Math.cos(u) * 330, Y = Math.sin(u) * 250, k = ((Math.abs(X) / 372) ** 5 + (Math.abs(Y) / 158) ** 5) ** -0.2, l = Math.hypot(X, Y), d = i % 2 ? 40 : 22;
    return `M${r1(X * k)} ${r1(Y * k)}L${r1(X * k + (X / l) * d)} ${r1(Y * k + (Y / l) * d)}`;
  }, Math.PI / 26).join('');
  return `<g transform="translate(1030 310)"><g data-k="rok" transform="scale(.02)" opacity="0" stroke-linecap="round"><g transform="translate(-331 -120)">
${tahy(34, ZLUTA, 'opacity=".16"')}${tahy(17, ZLUTA, 'stroke-dasharray=".01 23.5"')}${tahy(7, '#FFF8D6', 'stroke-dasharray=".01 23.5"')}</g><path d="${okoli}" stroke="${CERVENA}" stroke-width="6"/></g></g>`;
}

const svg = (obsah: string) => `<svg viewBox="0 0 1440 960" fill="none" aria-hidden="true">${obsah}</svg>`;

/* ---------- Noc: 31. 12. odpočet, o půlnoci odpal, 1. 1. do 8:00 ohňostroj ---------- */

export function nocniScena(rok: number, stary: string): string {
  const mesic = '<g data-k="mesic" transform="translate(1075 290)"><circle r="150" fill="#FFF1A8"/><circle cx="-65" cy="90" r="20" fill="#EFDD86"/><circle cx="75" cy="-75" r="13" fill="#EFDD86"/><circle cx="90" cy="60" r="26" fill="#EFDD86"/><circle cx="-40" cy="-50" r="16" fill="#EFDD86"/></g>';
  const doutnak = `<path d="${DOUTNAK_D}" stroke="#8FA1AD" stroke-width="4" stroke-dasharray="2 9" stroke-linecap="round"/><path data-k="snura" pathLength="1" d="${DOUTNAK_D}" stroke="#B3241B" stroke-width="7"/><path data-k="snura2" pathLength="1" d="${DOUTNAK_D}" stroke="${ZLUTA}" stroke-width="2.5"/>
<g data-k="jiskra"><circle r="26" fill="${ZLUTA}" opacity=".3"/><g class="sil-chvej"><path d="M0-30V30M-30 0H30M-19-19L19 19M19-19L-19 19" stroke="#FFB800" stroke-width="5" stroke-linecap="round"/></g><circle r="8" fill="#FFF8D6"/></g>`;
  const velka = `<path d="M985 944l18-52 18 52M978 944h50" stroke="#5B3A1E" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
<g data-k="raketa" transform="translate(1003 940)"><g data-k="ohen" opacity="0"><path class="sil-plamen" d="M-17-66Q-24-30 0 26 24-30 17-66z" fill="#FFB800"/><path class="sil-plamen" d="M-8-66Q-12-42 0-10 12-42 8-66z" fill="#FFF8D6"/></g>
<path d="M0 0V-80" stroke="#8A5A2E" stroke-width="7" stroke-linecap="round"/><path d="M-26-100l-20 34v18l20-16zM26-100l20 34v18L26-64z" fill="#B3241B"/><path d="M-26-66h52v-128h-52z" fill="${PAPIR}"/><path d="M-26-66h52v-26h-52zM-26-118h52v-26h-52zM-26-170h52v-24h-52z" fill="${CERVENA}"/><path d="M12-66h14v-128H12z" fill="${TMAVA}" opacity=".14"/>
<path d="M-34-194Q-16-222 0-256 16-222 34-194z" fill="${ZLUTA}"/><path d="M12-194h22Q16-222 0-256 8-222 12-194z" fill="#E0A800"/></g>`;
  const [zelena, zluta, cervena] = KRABICE;
  const bar = `${umisti(cervena.x, cervena.y, krabice(...cervena.k))}${umisti(1194, 950, BEDNA)}${umisti(1170, 912, lahev(true), 9)}<g data-k="spunt" transform="translate(1184.5 820.5) rotate(9)">${SPUNT}</g>
<g transform="translate(1185 818) rotate(9)"><g data-k="pena" opacity="0"><path class="sil-chvej" d="M-5 0Q-22-34-34-30M0 0Q-4-44-10-56M5 0Q12-40 26-46M3 0Q24-22 38-16" stroke="#FFF8D6" stroke-width="6" stroke-linecap="round"/><path d="M-40-20h.01M-18-60h.01M14-62h.01M40-34h.01" stroke="#FFC93C" stroke-width="7" stroke-linecap="round"/></g></g>
${umisti(1166, 918, KYBLIK)}<g data-k="sklo0" transform="translate(1213 918)">${sklenka(50)}</g><g data-k="sklo1" transform="translate(1238 918)">${sklenka(50)}</g>`;
  return svg(`${hvezdy(0.7)}${mrak(900, 190, 0.9, '#13283A', 95, 30)}${mrak(1330, 560, 1.1, '#13283A', 80, 12)}${mrak(500, 500, 0.8, '#0F2030', 120, 70)}
<g data-k="nedockavi" stroke-linecap="round">${ohnostroj(NEDOCKAVI)}</g>${mesic}<g data-k="ohnostroj" class="sil-show" stroke-linecap="round" style="display:none">${ohnostroj(OBRI, VZADU, VPREDU)}</g>
${RAKETY.map((k, i) => `<g transform="translate(${k.X} ${k.Y})" stroke-linecap="round"><g data-k="bum${i}" opacity="0">${paprsky(k.typ, k.r, k.a)}</g></g>`).join('')}${letopocet(rok)}
${krajina('#123040', PAPIR, '#D6E2E8', '#BCCDD6', `<g data-k="zare" style="display:none">${zare(VPREDU.slice(0, 3))}</g>`, SVETLA)}
<g data-k="salvy" style="display:none">${SALVY}</g>${stojany}${RAKETY.map((k, i) => `<g data-k="mala${i}" transform="translate(${k.x} ${k.y}) scale(${k.m})">${malaRaketa(k.barva)}</g>`).join('')}
${umisti(zelena.x, zelena.y, krabice(...zelena.k))}${umisti(zluta.x, zluta.y, krabice(...zluta.k))}${doutnak}
<path data-k="stopa" d="M1003 880Q1006 600 1030 310" pathLength="1" stroke="${PAPIR}" stroke-width="12" stroke-linecap="round" stroke-dasharray="0 2" opacity="0"/>${velka}${bar}
${vlek({ x: 1282, y: 410, m: 0.78, H: 78, F: 64, text: `${stary} ${rok - 1}` })}`);
}

/* ---------- Ráno: 1. 1. od 8:00, vyhořelé zbytky a ohňostroj po celý den ---------- */

export function ranniScena(rok: number, novy: string): string {
  const los = nahodne(41);
  const konfety = Array.from({ length: 46 }, (_, i) => {
    const x = 655 + los() * 610, y = 868 + los() * 84, u = los() * 3;
    return { b: i % 4, d: `M${r1(x)} ${r1(y)}l${r1(Math.cos(u) * 7)} ${r1(Math.sin(u) * 4)}` };
  });
  const [zelena, zluta, cervena] = KRABICE;
  const slunce = [[500, '#22334F'], [345, '#3E4966'], [235, '#79607A'], [172, '#C9806F'], [120, '#FFD27A']].map(([r, f]) => `<circle cx="1075" cy="775" r="${r}" fill="${f}"/>`).join('');
  const zbytky = `${['#E5372B', '#E0A800', '#1F8A50', '#3F6FA8'].map((f, i) => `<path d="${konfety.filter((k) => k.b === i).map((k) => k.d).join('')}" stroke="${f}" stroke-width="4" stroke-linecap="round"/>`).join('')}
<path d="M1010 938q9-13 17 0t17 0 17 0M690 890q8-11 15 0t15 0 15 0" stroke="${CERVENA}" stroke-width="3.5" stroke-linecap="round"/>${stojany}
${umisti(zelena.x, zelena.y, vyhorela(...zelena.k))}${umisti(zluta.x + 6, zluta.y + 4, vyhorela(...zluta.k), 13)}<ellipse cx="940" cy="893" rx="34" ry="7" fill="#EEDDD6"/>${umisti(938, 893, ohorek(CERVENA), 19, 0.95)}
${umisti(1288, 884, ohorek(ZELENA), 22, 0.74)}${umisti(1040, 893, ohorek(ZELENA), -82, 0.62)}${umisti(596, 902, ohorek(CERVENA), 66, 0.7)}${umisti(cervena.x, cervena.y, vyhorela(...cervena.k))}
<g class="sil-kour" stroke="#A79AA8" stroke-width="6" stroke-linecap="round"><path d="M1088 838c-12-12 10-21 0-35s9-21 2-33M752 798c-10-10 9-18 0-30s8-18 2-28"/></g>
${umisti(1194, 950, BEDNA)}${umisti(1152, 918, sklenka(32))}${umisti(1168, 911, sklenka(0), 86)}${umisti(1234, 918, lahev())}${umisti(1040, 944, lahev(), 82)}${umisti(838, 932, lahev(), -74)}${umisti(652, 941, lahev(), 84, 0.95)}
${umisti(908, 946, sklenka(0), -80)}${umisti(968, 940, sklenka(0), 76)}${umisti(1012, 915, SPUNT, 70)}${umisti(905, 916, SPUNT, -60)}`;
  return svg(`${hvezdy(0.45)}${slunce}${mrak(760, 600, 0.9, '#33405F', 90, 20)}${mrak(1330, 560, 0.8, '#33405F', 110, 66)}${mrak(560, 210, 0.8, '#22365A', 120, 44)}
<g class="sil-show" stroke-linecap="round">${ohnostroj(VZADU, RANNI)}</g>
${krajina('#2A3F5C', '#FCF1E8', '#EEDDD6', '#BDC0CC', zare(RANNI.slice(0, 2)), '')}
<path d="${DOUTNAK_D}" stroke="#8C8490" stroke-width="4" stroke-dasharray="2 9" stroke-linecap="round"/>${zbytky}
${vlek({ x: 1272, y: 290, m: 0.95, ...(novy.length > 2 ? { H: 100, F: 82 } : { H: 124, F: 112 }), text: `${novy} ${rok}` })}`);
}

/** Letadlo s transparentem do hlavičky podstránek. */
export const vlecka = (rok: number, novy: string) => `<svg viewBox="-466 -52 540 118" fill="none" aria-hidden="true">${vlek({ x: 0, y: 0, m: 0.7, H: 78, F: novy.length > 2 ? 52 : 70, text: `${novy} ${rok}` })}</svg>`;
