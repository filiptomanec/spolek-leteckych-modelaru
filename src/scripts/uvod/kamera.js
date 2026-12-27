// Časová osa a kamera úvodní animace. Všechno je funkce času, takže jde skočit na libovolný okamžik.
import { cl, ez, lerp, sm } from './mat.js';
import { cilKamery, lety } from './lety.js';

/** Zrychlení přehrávání letů. */
export const TEMPO = { termika: 2.5, akrobacie: 1.22 };
// Okruh běží u země skoro ve skutečném čase, nahoře rychleji. Tabulka: čas na obrazovce → čas letu.
let tabOkruhu = null;
export function casOkruhu(s) {
  if (!tabOkruhu) {
    const T = lety().okruh.delka; tabOkruhu = [];
    for (let tau = 0; tau < T && tabOkruhu.length < 4000;) { tabOkruhu.push(tau); tau += 0.02 * (1.65 + 1.75 * sm((tau - 8) / 3) - 1.6 * sm((tau - 26) / 5)); }
  }
  const x = cl(s / 0.02, 0, tabOkruhu.length - 1.001), i = Math.floor(x);
  return lerp(tabOkruhu[i], tabOkruhu[i + 1], x - i);
}
/** Kdy na obrazovce nastane daný čas letu. */
const kdyOkruh = (tau) => { casOkruhu(0); return tabOkruhu.findIndex((q) => q >= tau) * 0.02; };

/** Jak dlouho na začátku stojí plánek (s). */
export const KLID = 1.6;

let osaCasu = null;
/** Začátky a konce ukázek v sekundách. */
export function casy() {
  if (osaCasu) return osaCasu;
  const L = lety(), klid = KLID, naklon = 3.4, zpet = 3.4;
  const th0 = klid + naklon, thLet = th0 - 1.4, th1 = th0 + 13.8;
  const ak0 = th1, akLet = ak0 - 0.2, ak1 = akLet + (L.akrobacie.useky[2].b + 1.4) / TEMPO.akrobacie;
  // skládání do plánku začne, když model po dosednutí ještě dojíždí
  const ok0 = ak1, okLet = ok0 + 1.6, ok1 = okLet + kdyOkruh(L.okruh.dosednuti + 4.2);
  osaCasu = { klid, naklon, th0, thLet, th1, ak0, akLet, ak1, ok0, okLet, ok1, zpet, konec: ok1 + zpet + 0.6 };
  return osaCasu;
}
/** Míra 3D: 0 = plánek shora, 1 = prostor. */
export function mira(t) {
  const C = casy();
  if (t < C.klid) return 0;
  if (t < C.th0) return (t - C.klid) / C.naklon;
  if (t < C.ok1) return 1;
  return cl(1 - (t - C.ok1) / C.zpet);
}

export const PLAN = { tx: 170, ty: 400, tz: 0, psi: 0, phi: Math.PI / 2, sc: 1, D: 1700, cx: 170, cy: 400 };
export const mixKam = (a, b, u) => { const o = {}; for (const k in a) o[k] = k === 'sc' || k === 'D' ? a[k] * Math.pow(b[k] / a[k], u) : lerp(a[k], b[k], u); return o; };

// Termika: kamera pomalu obchází stoupavý proud, větroň v obraze stoupá a letiště zůstává pod ním.
function kTermika(t) {
  const C = casy(), G = cilKamery(lety().termika, (t - C.thLet) * TEMPO.termika), u = sm((t - C.th0) / (C.th1 - C.th0));
  return { tx: lerp(250, G[0], 0.3), ty: lerp(290, G[1], 0.35), tz: lerp(70, G[2], 0.2 + 0.4 * u), psi: lerp(-0.3, -0.95, u), phi: lerp(0.5, 0.3, u), sc: lerp(1.15, 1.42, u), D: 1100, cx: 170, cy: lerp(430, 425, u) };
}
// Akrobacie: pohled od diváků, kamera se otáčí za modelem.
function kAkro(t) {
  const C = casy(), G = cilKamery(lety().akrobacie, (t - C.akLet) * TEMPO.akrobacie);
  return { tx: lerp(230, G[0], 0.4), ty: lerp(270, G[1], 0.62), tz: lerp(70, G[2], 0.55), psi: -1.42 + 0.15 * Math.tanh((G[1] - 230) / 214), phi: 0.17, sc: 2.1, D: 700, cx: 170, cy: 425 };
}
// Okruh: za modelem při vzletu, nadhled na celý okruh a zblízka na přistání.
function kOkruh(t) {
  const C = casy(), L = lety().okruh, tau = casOkruhu(t - C.okLet), G = cilKamery(L, tau);
  const start = { tx: G[0], ty: G[1] - 18, tz: G[2] * 0.8 + 14, psi: -0.42, phi: 0.27, sc: 2.9, D: 620, cx: 170, cy: 400 };
  const nadhled = { tx: lerp(275, G[0], 0.25), ty: lerp(310, G[1], 0.25), tz: 24, psi: -0.42, phi: 0.62, sc: 1.55, D: 1100, cx: 170, cy: 400 };
  const finale = { tx: G[0] - 6, ty: G[1] - 4, tz: G[2] * 0.8 + 12, psi: -0.74, phi: 0.25, sc: 3, D: 620, cx: 170, cy: 400 };
  return mixKam(mixKam(start, nadhled, ez((tau - 6) / 11)), finale, ez((tau - (L.dosednuti - 13)) / 11));
}

/** Kamera v čase t. `okno` je volné místo na stránce: { dx: posun středu, s: přiblížení }. */
export function kamera(t, okno) {
  const C = casy();
  let k = t < C.ak0 + 1.5 ? kTermika(t) : null;
  const a = ez((t - (C.ak0 - 1.5)) / 3), o = ez((t - (C.ok0 - 1.2)) / 3);
  if (a > 0) k = k && a < 1 ? mixKam(k, kAkro(t), a) : kAkro(t);
  if (o > 0) k = o < 1 ? mixKam(k, kOkruh(t), o) : kOkruh(t);
  k.cx += okno.dx; k.sc *= okno.s;
  return mixKam(PLAN, k, ez(mira(t)));
}

/** Perspektiva; při pohledu shora je obraz přesně plánek 1 : 1. P(x, y, z) → [x, y, měřítko, hloubka]. */
export function promitani(c) {
  const sp = Math.sin(c.psi), cp = Math.cos(c.psi), sf = Math.sin(c.phi), cf = Math.cos(c.phi);
  const b0 = sp, b1 = cp, u0 = -sf * b0, u1 = -sf * b1, f0 = -cf * b0, f1 = -cf * b1;
  const C = [c.tx + c.D * cf * b0, c.ty + c.D * cf * b1, c.tz + c.D * sf], F = c.D * c.sc;
  const P = (X, Y, Z) => {
    const dx = X - C[0], dy = Y - C[1], dz = Z - C[2], zc = dx * f0 + dy * f1 - dz * sf, k = F / Math.max(zc, 1);
    return [c.cx + k * (dx * cp - dy * sp), c.cy - k * (dx * u0 + dy * u1 + dz * cf), k, zc];
  };
  P.C = C;
  P.hloubka = (X, Y, Z) => (X - C[0]) * f0 + (Y - C[1]) * f1 - (Z - C[2]) * sf;
  return P;
}
