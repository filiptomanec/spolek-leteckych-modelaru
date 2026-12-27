// Vektory a prolínání pro úvodní animaci (viz uvod.js).
// Dvě soustavy: lety se počítají v metrech [x východ, n sever, z výška],
// kreslí se v jednotkách plánku (1 = 0,5 m) [x východ, y jih, z výška].

export const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const sm = (u) => { u = cl(u); return u * u * (3 - 2 * u); };
export const ez = (u) => { u = cl(u); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
/** Doběh s malým překmitem: takhle z plánku „vyskakují“ auta, lidé a stromy. */
export const skok = (u) => { u = cl(u); const w = u - 1; return 1 + 2.2 * w * w * w + 1.2 * w * w; };
export const lerp = (a, b, u) => a + (b - a) * u;
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const nrm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
/** Otočí vektor v kolem jednotkové osy k o úhel a. */
export const rot = (v, k, a) => {
  const c = Math.cos(a), s = Math.sin(a), d = dot(k, v) * (1 - c), x = crs(k, v);
  return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d];
};
/** Stálé „náhodné“ číslo 0–1: scéna je pokaždé stejná a jde vykreslit libovolný okamžik. */
export const hash = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
/** metry → plánek (střed dráhy leží v bodě 203, 271) */
export const toP = (p) => [203 + 2 * p[0], 271 - 2 * p[1], 2 * p[2]];
export const toD = (d) => [d[0], -d[1], d[2]];
/** Letní odpolední slunce na jihozápadě (v plánku vlevo dole): stíny padají doprava nahoru. */
export const SLUNCE = nrm([-0.5, 0.42, 0.76]);
