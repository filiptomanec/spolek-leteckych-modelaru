// Letiště v úvodní animaci: plánek na zemi a věci, které z něj při naklopení vyrostou
// (síť, stožár s rukávem, auta, diváci, piloti, modely na stojánce, stromy).
import { add, cl, hash, lerp, mul, nrm, skok, sm, sub, SLUNCE } from './mat.js';
import { BARVY, maly, stinuj } from './modely.js';

const NEAR = 40;
const STIN = [-SLUNCE[0] / SLUNCE[2], -SLUNCE[1] / SLUNCE[2]]; // posun stínu na jednotku výšky

/** Cesta po zemi (nebo v dané výšce) s ořezem za kamerou. */
export function cesta(g, P, body, zavrit = true) {
  const n = body.length;
  let prvni = true;
  const bod = (q) => { const s = P(q[0], q[1], q[2] || 0); if (prvni) g.moveTo(s[0], s[1]); else g.lineTo(s[0], s[1]); prvni = false; };
  const h = body.map((q) => P.hloubka(q[0], q[1], q[2] || 0));
  for (let i = 0; i < n; i++) {
    if (h[i] >= NEAR) bod(body[i]);
    const j = i + 1;
    if (j === n && !zavrit) break;
    const a = body[i], b = body[j % n], ha = h[i], hb = h[j % n];
    if ((ha >= NEAR) !== (hb >= NEAR)) { const u = (NEAR - ha) / (hb - ha); bod([lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2] || 0, b[2] || 0, u)]); }
  }
  if (zavrit && !prvni) g.closePath();
}
const obd = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** Plánek na zemi. m = míra 3D (0 = přesně jako statický HTML plánek). */
export function zem(g, P, m) {
  const mer = (x, y) => P(x, y, 0)[2];
  const vypln = (body, barva) => { g.beginPath(); cesta(g, P, body); g.fillStyle = barva; g.fill(); };
  const cara = (body, barva, w, zavrit = true, car = null) => { g.beginPath(); cesta(g, P, body, zavrit); g.strokeStyle = barva; g.lineWidth = w; g.setLineDash(car || []); g.stroke(); if (car) g.setLineDash([]); };
  g.lineJoin = 'miter'; g.lineCap = 'butt';

  // okolí se objeví až v prostoru: pole s řádky, potok a polní cesta na severu
  const okoli = sm((m - 0.3) / 0.5);
  if (okoli > 0.01) {
    g.globalAlpha = okoli;
    vypln([[268, 30], [560, 81], [560, 640], [300, 640]], 'rgba(255,214,10,.045)');
    g.beginPath();
    for (let i = 0; i <= 24; i++) cesta(g, P, [[268 + i * 12, 30 + i * 2.1], [300 + i * 10.8, 640]], false);
    g.strokeStyle = 'rgba(255,214,10,.11)'; g.lineWidth = 1; g.stroke();
    g.beginPath();
    for (let i = 0; i <= 16; i++) cesta(g, P, [[90 - i * 12, -10], [84 - i * 12, 800]], false);
    g.strokeStyle = 'rgba(242,244,238,.05)'; g.stroke();
    cara([[-260, -86], [146, -16], [600, 64]], 'rgba(157,195,214,.4)', 1.6, false);
    cara([[-260, -74], [146, -4], [600, 76]], 'rgba(191,211,196,.28)', 1.2, false, [9, 6]);
    g.globalAlpha = 1;
  }

  const dal = 420 * okoli;
  for (const x of [142.5, 145.5]) cara([[x, -4 * okoli], [x, 800 + dal]], 'rgba(242,244,238,.55)', Math.max(0.6, mer(x, 400)), false);
  g.globalAlpha = 0.8; g.beginPath();
  for (let y = 415; y > 190; y -= 10) cesta(g, P, obd(134, Math.max(190, y - 6), 139, y));
  g.fillStyle = '#BFD3C4'; g.fill(); g.globalAlpha = 1;
  // parkoviště se šrafou
  for (const [x0, y0, x1, y1] of [[103, 208, 130, 400], [103, 535, 133, 795]]) {
    g.beginPath();
    for (let c = x0 + 1 - (y1 - 1); c < x1 - y0; c += 12.73) {
      const a = Math.max(x0, y0 + c), b = Math.min(x1, y1 + c), s = 4.24, A = Math.max(x0, y0 + c + s), B = Math.min(x1, y1 + c + s);
      if (b > a && B > A) cesta(g, P, [[a, a - c], [b, b - c], [B, B - c - s], [A, A - c - s]]);
    }
    g.fillStyle = 'rgba(242,244,238,.1)'; g.fill();
    cara(obd(x0, y0, x1, y1), '#F2F4EE', lerp(2, 1.2, okoli) * mer((x0 + x1) / 2, (y0 + y1) / 2));
  }
  // dráha s pokosenými pruhy
  vypln(obd(151.5, 21.5, 254.5, 520.5), '#17512F');
  g.beginPath(); for (let y = 519; y > 23; y -= 56) cesta(g, P, obd(153, Math.max(23, y - 28), 253, y));
  g.fillStyle = 'rgba(255,255,255,.05)'; g.fill();
  cara(obd(151.5, 21.5, 254.5, 520.5), '#F2F4EE', lerp(3, 2.2, okoli) * mer(203, 271));
  const kn = mer(167, 233);
  cara(obd(153.75, 33.75, 180.25, 432.25), '#E5372B', lerp(1.5, 0.8, okoli) * kn, true, [1.5 * kn, 2.5 * kn]);
  vypln(obd(157, 38, 174, 422), 'rgba(255,214,10,.16)');
  cara(obd(157, 38, 174, 422), '#FFD60A', lerp(2, 1.2, okoli) * kn, true, [6 * kn, 5 * kn]);
  g.beginPath();
  for (const y of [31, 483]) for (let x = 189; x < 245; x += 14) cesta(g, P, obd(x, y, x + 7, y + 28));
  for (let y = 465; y > 77; y -= 60) cesta(g, P, obd(216, Math.max(77, y - 30), 219, y));
  cesta(g, P, obd(121, 179, 130, 183));
  g.fillStyle = '#F2F4EE'; g.fill();

  // kóty zmizí hned na začátku naklápění
  const kota = 1 - sm(m * 2.6);
  if (kota > 0.01) {
    g.globalAlpha = kota;
    for (const [a, b] of [[[274, 21], [288, 21]], [[274, 521], [288, 521]], [[281, 20], [281, 522]], [[151, 534], [151, 546]], [[255, 534], [255, 546]], [[150, 540], [256, 540]]]) cara([a, b], '#BFD3C4', 2 * mer(a[0], a[1]), false);
    popisek(g, P, 307.6, 271, '252 m', '', KOTA, kota, true);
    popisek(g, P, 203, 562, '50 m', '', KOTA, kota);
    g.globalAlpha = 1;
  }
  popisek(g, P, 115.5, 304, 'P', '1', TABULE, 1 - 0.55 * okoli);
  popisek(g, P, 117, 665, 'P', '2', TABULE, 1 - 0.55 * okoli);
}

const KOTA = ["400 15px 'JetBrains Mono', ui-monospace, monospace", 10.5];
const TABULE = ["800 20px 'Barlow Condensed', 'Arial Narrow', sans-serif", 0];
/** Text po znacích s pevnou roztečí (prostrkání písma na plátně neumí všechny prohlížeče). */
export const znaky = (g, text, x, y, roztec) => { for (let i = 0; i < text.length; i++) g.fillText(text[i], x + (i - text.length / 2) * roztec, y); };
/** Text ležící na zemi: afinní obraz místních os. */
function popisek(g, P, x, y, text, dolni, [font, mezery], sila, svisle) {
  const a = P(x, y, 0), e = P(x + 1, y, 0), s = P(x, y + 1, 0);
  let ex = [e[0] - a[0], e[1] - a[1]], sy = [s[0] - a[0], s[1] - a[1]];
  if (svisle) [ex, sy] = [sy, [-ex[0], -ex[1]]];
  g.save(); g.transform(ex[0], ex[1], sy[0], sy[1], a[0], a[1]);
  g.font = font; g.fillStyle = '#F2F4EE'; g.globalAlpha = sila; g.textBaseline = 'middle'; g.textAlign = 'left';
  const w = g.measureText(text).width;
  if (mezery) znaky(g, text, 0, 1, mezery);
  else if (dolni) {
    const f2 = font.replace('20px', '11px'); g.font = f2; const w2 = g.measureText(dolni).width;
    g.fillText(dolni, -(w + w2) / 2 + w, 5); g.font = font; g.fillText(text, -(w + w2) / 2, 1);
  } else g.fillText(text, -w / 2, 1);
  g.restore();
}

// ---------- Věci na letišti ----------
const { zluta, papir, cervena, tmava, sklo, modra, tyrkys, fialova, seda, drevo, guma } = BARVY;
const kvadr = (x0, x1, y0, y1, z0, z1, barva, zuz = 0) => {
  const a = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], b = [[x0 + zuz, y0 + zuz * 0.35, z1], [x1 - zuz, y0 + zuz * 0.35, z1], [x1 - zuz, y1 - zuz * 0.35, z1], [x0 + zuz, y1 - zuz * 0.35, z1]];
  const st = [[0, 1, [0, -1, 0]], [1, 2, [1, 0, 0]], [2, 3, [0, 1, 0]], [3, 0, [-1, 0, 0]]];
  return [...st.map(([i, j, n]) => ({ v: [a[i], a[j], b[j], b[i]], n, barva })), { v: b, n: [0, 0, 1], barva: zuz ? papir : barva }];
};
const auto = (barva, dodavka) => {
  const d = kvadr(-4.6, 4.6, -2, 2, 0.5, dodavka ? 4.4 : 2, barva), k = dodavka ? [] : kvadr(-3.4, 2.2, -1.75, 1.75, 2, 3.4, sklo, 1.1);
  if (!dodavka) k[k.length - 1].barva = barva;
  const kolo = (x, s) => ({ v: [...Array(8).keys()].map((i) => [x + 0.95 * Math.cos(i * Math.PI / 4), s * 2.05, 0.95 + 0.95 * Math.sin(i * Math.PI / 4)]), n: [0, s, 0], barva: guma });
  return [...d, ...k, kolo(-2.9, 1), kolo(2.9, 1), kolo(-2.9, -1), kolo(2.9, -1)];
};
const stan = () => {
  const s = kvadr(-8, 8, -6, 6, 0, 5, papir).slice(0, 4), p = (x, y, z) => [x, y, z];
  return [...s,
    { v: [p(-8.6, -6.6, 5), p(8.6, -6.6, 5), p(8.6, 0, 8.6), p(-8.6, 0, 8.6)], n: nrm([0, -3.6, 6.6]), barva: papir },
    { v: [p(-8.6, 6.6, 5), p(8.6, 6.6, 5), p(8.6, 0, 8.6), p(-8.6, 0, 8.6)], n: nrm([0, 3.6, 6.6]), barva: papir },
    { v: [p(8, -6, 5), p(8, 6, 5), p(8, 0, 8.6)], n: [1, 0, 0], barva: papir }, { v: [p(-8, -6, 5), p(-8, 6, 5), p(-8, 0, 8.6)], n: [-1, 0, 0], barva: papir },
    { v: [p(8.05, -2, 0), p(8.05, 2, 0), p(8.05, 2, 4), p(8.05, -2, 4)], n: [1, 0, 0], barva: seda }];
};
const slunecnik = () => [...Array(8).keys()].map((i) => {
  const a = i * Math.PI / 4, b = a + Math.PI / 4;
  return { v: [[4.6 * Math.cos(a), 4.6 * Math.sin(a), 4.6], [4.6 * Math.cos(b), 4.6 * Math.sin(b), 4.6], [0, 0, 6.4]], n: nrm([Math.cos(a + 0.39) * 0.4, Math.sin(a + 0.39) * 0.4, 1]), barva: i % 2 ? papir : cervena, obe: true };
});

function mnohouhelniky(g, seznam, obrys = 0, spary = true) {
  if (obrys) {
    g.beginPath();
    for (const q of seznam) { q.b.forEach((s, i) => (i ? g.lineTo(s[0], s[1]) : g.moveTo(s[0], s[1]))); g.closePath(); }
    g.strokeStyle = 'rgba(4,23,12,.62)'; g.lineWidth = obrys; g.lineJoin = 'round'; g.stroke();
  }
  // sousední plošky stejné barvy jdou do jedné cesty; tenký obrys ve stejné barvě zakryje spáry
  g.lineWidth = 0.5; g.lineJoin = 'round';
  for (let i = 0; i < seznam.length;) {
    const barva = seznam[i].barva;
    g.beginPath();
    for (; i < seznam.length && seznam[i].barva === barva; i++) {
      // všechny plošky v cestě musí mít stejný smysl oběhu, jinak se překryté plochy navzájem vymažou
      const b = seznam[i].b, n = b.length;
      let o = 0; for (let j = 0; j < n; j++) { const p = b[j], q = b[(j + 1) % n]; o += p[0] * q[1] - q[0] * p[1]; }
      g.moveTo(b[0][0], b[0][1]);
      for (let j = 1; j < n; j++) { const q = b[o < 0 ? n - j : j]; g.lineTo(q[0], q[1]); }
      g.closePath();
    }
    g.fillStyle = barva; g.fill();
    if (spary) { g.strokeStyle = barva; g.stroke(); }
  }
}
export { mnohouhelniky };

/** Přidá obrys stínu do cesty; všechny stíny na zemi se pak vyplní najednou. */
function stinNaZemi(g, P, x, y, body) { cesta(g, P, body.map((q) => [x + q[0] + STIN[0] * (q[2] || 0), y + q[1] + STIN[1] * (q[2] || 0)])); }

/**
 * Nehybná věc (auto, stan, model na stojánce). Natočení, normály a barvy se spočítají jednou, v každém snímku
 * se už jen promítají body. r = jak moc už z plánku vyrostla.
 */
function vec(mesh, x, y, uhel, m, stin, obrys = 1.6) {
  const c = Math.cos(uhel), s = Math.sin(uhel), otoc = (q) => [q[0] * c - q[1] * s, q[0] * s + q[1] * c, q[2] || 0];
  const plosky = mesh.map((p) => { const n = otoc(p.n); return { v: p.v.map((q) => mul(otoc(q), m)), n, obe: p.obe, barva: stinuj(p.barva, n[0] * SLUNCE[0] + n[1] * SLUNCE[1] + n[2] * SLUNCE[2]) }; });
  const stinP = stin && stin.map((q) => mul(otoc(q), m));
  return {
    x, y,
    stin(g, P, r) { if (stinP) stinNaZemi(g, P, x, y, r === 1 ? stinP : stinP.map((q) => mul(q, r))); },
    kresli(g, P, r) {
      const C = P.C, videt = [], velka = P(x, y, 0)[2] * P.jemnost > 1.2; // zdálky stačí plochy bez obrysu
      for (const p of plosky) {
        const a = p.v[0];
        if (!p.obe && (C[0] - x - a[0] * r) * p.n[0] + (C[1] - y - a[1] * r) * p.n[1] + (C[2] - a[2] * r) * p.n[2] <= 0) continue;
        let z = 0; const b = p.v.map((q) => { const o = P(x + q[0] * r, y + q[1] * r, q[2] * r); z += o[3]; return o; });
        videt.push({ b, z: z / b.length, barva: p.barva });
      }
      mnohouhelniky(g, videt.sort((p, q) => q.z - p.z), velka ? obrys : 0, velka);
    },
  };
}

const clovek = (x, y, triko, i, pilot) => ({
  x, y,
  stin(g, P, r) { const v = 5.4 * r, w = 0.75 * r; stinNaZemi(g, P, x, y, [[-w, w], [w, -w], [w * 0.7, -w * 0.7, v], [-w * 0.7, w * 0.7, v]]); },
  kresli(g, P, r, t) {
    const v = (pilot ? 6.2 : 5.1 + hash(i) * 1.1) * r; // výška postavy
    if (v < 0.3) return;
    const a = P(x, y, 0), pas = P(x, y, v * 0.46), ram = P(x, y, v * 0.8), hl = P(x, y, v), k = a[2] * r;
    const c = (p, q, barva, w) => { g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.strokeStyle = barva; g.lineWidth = w; g.stroke(); };
    g.lineCap = 'round';
    c(a, pas, i % 3 ? '#0A2417' : '#33465E', 1.6 * k);
    c(pas, ram, stinuj(triko, 0.5), 2.4 * k);
    if (pilot) { const q = P(x + 1.6, y, v * 0.6); g.fillStyle = '#F2F4EE'; g.fillRect(q[0] - 0.9 * k, q[1] - 0.5 * k, 1.8 * k, 1.1 * k); } else if (hash(i * 7) > 0.72) {
      // někdo občas zamává
      const w = Math.sin(t * 5 + i) * sm((Math.sin(t * 0.7 + i * 1.7) - 0.3) * 3), ruka = P(x, y + 1.5 + w * 0.7, v * (0.8 + 0.36 * sm((Math.sin(t * 0.7 + i * 1.7) - 0.1) * 3)));
      c(ram, ruka, stinuj(triko, 0.3), 0.9 * k);
    }
    g.beginPath(); g.arc(hl[0], hl[1], 1.05 * k, 0, 7); g.fillStyle = '#F0C9A4'; g.fill();
    if (k * P.jemnost > 1.3 && (pilot || hash(i * 3) > 0.5)) { g.beginPath(); g.arc(hl[0], hl[1] - 0.15 * k, 1.12 * k, Math.PI, 2 * Math.PI); g.fillStyle = pilot ? '#FFD60A' : stinuj([papir, modra, cervena][i % 3], 0.4); g.fill(); }
    g.lineCap = 'butt';
  },
});

const strom = (x, y, v, i) => ({
  x, y,
  stin(g, P, r) { const h = v * r; stinNaZemi(g, P, x, y, [...Array(12).keys()].map((j) => [Math.cos(j * 0.524) * h * 0.36 + STIN[0] * h * 0.5, Math.sin(j * 0.524) * h * 0.36 + STIN[1] * h * 0.5])); },
  kresli(g, P, r, t) {
    const h = v * r, a = P(x, y, 0), k = a[2], kyv = Math.sin(t * 1.3 + i) * 0.012 * h;
    if (h < 0.3) return;
    const kmen = P(x, y, h * 0.4);
    g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(kmen[0], kmen[1]); g.strokeStyle = '#3B2F22'; g.lineWidth = Math.max(0.8, 0.09 * h * k); g.stroke();
    const kul = [[0, 0.58, 0.3], [-0.2, 0.46, 0.22], [0.2, 0.48, 0.23], [0.04, 0.8, 0.2], [-0.12, 0.68, 0.2]];
    for (const [barva, dx, dy, z] of [['#0C3A21', 0.03, 0.04, 1.06], ['#1C6238', 0, 0, 1], ['#2C7F4A', -0.07, -0.08, 0.66]]) {
      g.beginPath();
      for (const q of kul) { const s = P(x, y, h * q[1]); const X = s[0] + (q[0] * h + kyv + dx * h) * k, Y = s[1] + dy * h * k, R = q[2] * h * k * z; g.moveTo(X + R, Y); g.arc(X, Y, R, 0, 7); }
      g.fillStyle = barva; g.fill();
    }
  },
});

// Ochranná síť mezi stojánkou a dráhou: sloupky a bílá plachta jako na fotkách z akcí.
const SIT = [[153.75, 33.75], [180.25, 33.75], ...Array.from({ length: 11 }, (_, i) => [180.25, 33.75 + (i + 1) * 36.2]), [180.25, 432.25], [153.75, 432.25]];
const dilSite = (a, b, i) => ({
  x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, kresli(g, P, r, t) {
    const v = 5 * r, pr = 0.3 * Math.sin(t * 1.9 + i * 0.8) * r, s = [(a[0] + b[0]) / 2 + pr, (a[1] + b[1]) / 2 + pr];
    g.beginPath(); cesta(g, P, [[...a, 0.4 * r], [...s, 0.4 * r], [...b, 0.4 * r], [...b, v], [...s, v - 0.25], [...a, v]]);
    g.fillStyle = 'rgba(242,244,238,.3)'; g.fill(); g.strokeStyle = 'rgba(242,244,238,.55)'; g.lineWidth = 0.7; g.stroke();
    const p = P(a[0], a[1], 0), q = P(a[0], a[1], v + 1);
    g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.strokeStyle = '#E5372B'; g.lineWidth = 0.7 * p[2]; g.stroke();
  },
});

/** Stožár s rukávem: z plánku se zvedne do svislé polohy a rukáv se stočí po větru. m1 = 0 až 1. */
export function stozar(g, P, m1, t) {
  const al = m1 * Math.PI / 2, pata = [125.5, 181, 0], vys = lerp(52, 36, m1), vrch = [125.5, 181 - vys * Math.cos(al), vys * Math.sin(al)];
  const a = P(...pata), b = P(...vrch);
  if (m1 > 0.2) { const s = P(125.5 + STIN[0] * vrch[2], 181 + STIN[1] * vrch[2], 0); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(s[0], s[1]); g.strokeStyle = `rgba(4,23,12,${0.3 * m1})`; g.lineWidth = 2 * a[2]; g.stroke(); }
  g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.strokeStyle = '#F2F4EE'; g.lineWidth = lerp(3, 2.1, m1) * a[2]; g.lineCap = 'butt'; g.stroke();
  // kamery pod vrcholem
  if (m1 > 0.6) for (const s of [-1, 1]) { const q = P(125.5 + s * 2.4, 181, 25 * m1); g.beginPath(); g.arc(q[0], q[1], 1.5 * q[2], 0, 7); g.fillStyle = '#F2F4EE'; g.fill(); g.beginPath(); g.arc(q[0], q[1], 0.7 * q[2], 0, 7); g.fillStyle = '#0B2E1B'; g.fill(); }

  const ph = Math.sin(t * 2 * Math.PI / 3.6) * (1 - 0.3 * m1) + Math.sin(t * 2.9) * 0.3 * m1;
  const beta = Math.PI - m1 * 2.36 + (0.0087 + 0.131 * ph) * (1 - 0.35 * m1), L = lerp(48, 30, m1) * (0.99 + 0.05 * ph);
  const o = sub(vrch, mul([0, -Math.cos(al), Math.sin(al)], lerp(7, 5, m1)));
  // rukáv jako kužel: osmihranné prstence, volný konec se vlní
  const osa = (u) => add(o, [Math.cos(beta) * L * u, Math.sin(beta) * L * u, m1 * (-13 * u * u + 1.3 * Math.sin(t * 5.2 - u * 4) * u)]);
  const bok = [-Math.sin(beta), Math.cos(beta), 0], sv = [0, 0, 1];
  const bod = (u, i) => { const f = i * Math.PI / 4, r = lerp(9, 5.2, m1) * (1 - 0.56 * u), c = osa(u); return [c[0] + bok[0] * Math.cos(f) * r, c[1] + bok[1] * Math.cos(f) * r, c[2] + sv[2] * Math.sin(f) * r * m1]; };
  const pl = [];
  for (let j = 0; j < 5; j++) for (let i = 0; i < 8; i++) {
    const f = (i + 0.5) * Math.PI / 4, n = nrm(add(mul(bok, Math.cos(f)), mul(sv, Math.sin(f)))), v = [bod(j / 5, i), bod((j + 1) / 5, i), bod((j + 1) / 5, i + 1), bod(j / 5, i + 1)].map((q) => P(...q));
    const celni = n[0] * (P.C[0] - o[0]) + n[1] * (P.C[1] - o[1]) + n[2] * (P.C[2] - o[2]);
    if (m1 > 0.05 && celni < 0 && j) continue;
    const sv2 = lerp(1, cl(n[0] * SLUNCE[0] + n[1] * SLUNCE[1] + n[2] * SLUNCE[2] + 0.35, -1, 1), sm(m1 * 2)) * (celni < 0 && m1 > 0.05 ? 0.2 : 1);
    pl.push({ b: v, z: (v[0][3] + v[2][3]) / 2, barva: m1 < 0.02 ? (j % 2 ? '#F2F4EE' : '#E5372B') : stinuj(j % 2 ? papir : cervena, sv2) });
  }
  mnohouhelniky(g, pl.sort((p, q) => q.z - p.z));
}

let seznam = null;
/** Seznam věcí s polohou a zpožděním: vyrůstají ve vlně od jihu k severu. */
function veci() {
  if (seznam) return seznam;
  const v = [], barvy = [papir, cervena, seda, modra, tmava, papir, tyrkys, seda, zluta, papir];
  const STIN_AUTO = [[-4.8, -2.1], [4.8, -2.1], [4.8, 2.1], [4.8, 2.1, 3], [-4.8, 2.1, 3], [-4.8, -2.1, 1.5]];
  for (let i = 0; i < 17; i++) if (hash(i + 5) > 0.2) v.push(vec(auto(barvy[(i * 7) % 10], i % 6 === 2), 116 + hash(i) * 3, 216 + i * 10.9, i % 5 ? 0 : Math.PI, 1.4, STIN_AUTO, 1));
  for (let i = 0; i < 22; i++) if (hash(i + 90) > 0.34) v.push(vec(auto(barvy[(i * 3 + 1) % 10], i % 9 === 4), 117 + hash(i + 40) * 3, 545 + i * 11.2, i % 4 ? 0 : Math.PI, 1.4, STIN_AUTO, 1));
  v.push(vec(stan(), 115, 455, 0, 1.25, [[-8, -6], [8, -6], [8, 6], [8, 6, 5], [-8, 6, 5], [-8, 0, 8.6]], 1));
  for (const y of [430, 484, 500]) { v.push({ x: 122, y, stin(g, P, r) { stinNaZemi(g, P, 122, y, [...Array(8).keys()].map((i) => [4.6 * r * Math.cos(i * 0.785), 4.6 * r * Math.sin(i * 0.785), 4.6 * r])); }, kresli(g, P, r) { const a = P(122, y, 0), b = P(122, y, 5.4 * r); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.strokeStyle = '#F2F4EE'; g.lineWidth = 0.6 * a[2]; g.stroke(); } }, vec(slunecnik(), 122, y + 0.01, 0, 1, null, 1)); }
  // diváci za cestou, piloti u sítě
  const trika = [modra, papir, drevo, cervena, zluta, modra, tyrkys, papir, modra];
  for (let i = 0; i < 26; i++) v.push(clovek(134 + hash(i + 11) * 5, 194 + i * 8.6 + hash(i) * 5, trika[(i * 5) % 9], i));
  for (let i = 0; i < 4; i++) v.push(clovek(126 + hash(i + 50) * 6, 424 + i * 17, trika[(i * 2 + 1) % 9], i + 60));
  for (const [i, y] of [[0, 262], [1, 270], [2, 279]]) v.push(clovek(184.5, y, i === 1 ? modra : [235, 120, 40], i + 100, true));
  // modely na stojánce, přídí k dráze
  const S = (a, b, o, m) => [maly(a, b, o).plosky, m];
  const parky = [S(papir, modra, {}, 17), S(cervena, papir, {}, 14), S(papir, cervena, { stihly: true }, 21), S(zluta, tmava, { dvoj: true }, 14), S(modra, papir, { dvoj: true }, 14), S(tyrkys, papir, {}, 14), S(fialova, zluta, {}, 14), S(zluta, cervena, { stihly: true }, 21), S(papir, tyrkys, {}, 15), S(cervena, zluta, { dvoj: true }, 13)];
  const STIN_M = [[0.2, 0], [0.18, 0.5], [0.04, 0.5], [0, 0.05], [-0.42, 0.15], [-0.42, -0.15], [0, -0.05], [0.04, -0.5], [0.18, -0.5]];
  for (let i = 0; i < 12; i++) { const [p, m] = parky[i % 10]; v.push(vec(p, 165 + hash(i + 20) * 2 - 1, 54 + i * 32, (hash(i + 70) - 0.5) * 0.5, m * 1.15, STIN_M, 1.2)); }
  SIT.slice(0, -1).forEach((a, i) => v.push(dilSite(a, SIT[i + 1], i)));
  // stromy u konce cesty a podél potoka; v ose dráhy jen nízké keře
  [[118, 92, 26], [104, 74, 32], [90, 100, 28], [112, 50, 24], [76, 66, 30], [60, 92, 24], [96, 28, 27], [40, 20, 30], [10, 0, 26], [-30, -18, 30], [330, 14, 24], [352, 22, 30], [378, 20, 22], [430, 34, 32], [456, 44, 26], [510, 48, 30]].forEach(([x, y, h], i) => v.push(strom(x, y, h * 1.15, i)));
  for (let i = 0; i < 11; i++) v.push(strom(156 + i * 15 + hash(i) * 6, -26 + (10 + i * 15) * 0.176, 7 + hash(i + 3) * 4, i + 30));
  v.forEach((o) => { o.zp = 0.34 + 0.34 * cl(1 - (o.y + 20) / 820) + 0.04 * hash(o.x * 3 + o.y); });
  seznam = v;
  return v;
}

/** Nakreslí věci na letišti odzadu dopředu; `navic` jsou další objekty scény se stejným řazením. */
export function letiste(g, P, m, t, navic) {
  const s = [], [x0, x1] = P.okraje;
  for (const o of veci()) {
    if (m <= o.zp) continue;
    const q = P(o.x, o.y, 0);
    if (q[3] > NEAR && q[0] > x0 - 40 && q[0] < x1 + 40 && q[1] > -60 && q[1] < 880) s.push([o, q[3], m >= o.zp + 0.26 ? 1 : skok((m - o.zp) / 0.26)]);
  }
  g.beginPath(); for (const [o, , r] of s) if (o.stin) o.stin(g, P, r);
  g.fillStyle = 'rgba(4,23,12,.3)'; g.fill();
  for (const o of navic) s.push([o, P.hloubka(o.x, o.y, o.z || 0), 1]);
  s.sort((a, b) => b[1] - a[1]);
  for (const [o, , r] of s) o.kresli(g, P, r, t);
}
