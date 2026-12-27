// Trojrozměrné modely pro úvodní animaci: větroň, motorový akrobat, klubový Pilatus Porter a jednoduché modely na stojánku.
// Souřadnice modelu: x dopředu, y doprava, z nahoru; jednotka = rozpětí. Každá ploška má barvu,
// normálu ven a případně závěs (kormidlo), kolem kterého se natáčí.
import { add, cl, crs, dot, lerp, mul, nrm, rot, sub } from './mat.js';

export const BARVY = {
  zluta: [255, 214, 10], papir: [242, 244, 238], cervena: [229, 55, 43], tmava: [11, 46, 27], sklo: [58, 96, 92],
  modra: [36, 104, 196], tyrkys: [44, 172, 190], fialova: [104, 74, 168], seda: [150, 168, 156], drevo: [205, 142, 78], guma: [28, 34, 30],
};

const ploska = (v, barva, ven, zaves = null) => {
  let n = nrm(crs(sub(v[1], v[0]), sub(v[v.length - 1], v[0])));
  if (ven && dot(n, ven) < 0) { v = v.slice().reverse(); n = mul(n, -1); }
  return { v, n, barva, zaves, obe: !ven };
};

// Trup z příčných řezů [x, poloviční šířka, poloviční výška, z středu]; barva podle úseku a strany.
function trup(rezy, barva, stran = 10) {
  const bod = (r, i) => {
    const a = (i / stran) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), e = 0.8; // mírně hranatý průřez
    return [r[0], r[1] * Math.sign(c) * Math.pow(Math.abs(c), e), r[3] + r[2] * Math.sign(s) * Math.pow(Math.abs(s), e)];
  };
  const out = [];
  for (let j = 0; j < rezy.length - 1; j++) for (let i = 0; i < stran; i++) {
    const a = rezy[j], b = rezy[j + 1], v = [bod(a, i), bod(b, i), bod(b, i + 1), bod(a, i + 1)], u = ((i + 0.5) / stran) * 2 * Math.PI;
    out.push(ploska(v, barva(j, Math.sin(u), (a[0] + b[0]) / 2), [0.0001, Math.cos(u), Math.sin(u)]));
  }
  const z = rezy[rezy.length - 1];
  out.push(ploska([...Array(stran).keys()].map((i) => bod(z, i)), barva(rezy.length - 2, 0, z[0]), [-1, 0, 0]));
  return out;
}

/**
 * Kladná výchylka: výškovka nahoru, pravé křidélko nahoru a levé dolů, směrovka doprava.
 * Nosná plocha z řezů [y, x náběžky, x odtokovky, z, tloušťka]. `kormidlo` = { od, do, osa (podíl hloubky), klic, smer }.
 * `tenka` = jen horní a spodní ploška bez profilu (malé modely na stojánce).
 * Horní a spodní strana mají jinou barvu: ve výkrutu je tak hned vidět, že se model převrací.
 */
function plocha(rezy, nahore, dole, kormidlo, svisla = false, tenka = false) {
  const out = [], b = (y, x, z) => (svisla ? [x, z, y] : [x, y, z]);
  const h = kormidlo ? kormidlo.osa : 0.72, venH = b(0, 0, 1), venD = b(0, 0, -1);
  for (let j = 0; j < rezy.length - 1; j++) {
    const [A, B] = [rezy[j], rezy[j + 1]], stred = (A[0] + B[0]) / 2;
    const ma = kormidlo && Math.abs(stred) > kormidlo.od && Math.abs(stred) < kormidlo.do;
    const p = (r, k, s) => b(r[0], lerp(r[1], r[2], k), r[3] + s * r[4] * (k === 0 || k === 1 ? 0 : k < 0.5 ? 1 : 0.62));
    const zaves = ma ? { o: p(A, h, 0), osa: nrm(sub(p(B, h, 0), p(A, h, 0))), klic: kormidlo.klic, smer: kormidlo.smer * (svisla ? -1 : kormidlo.klic === 1 ? 1 : Math.sign(B[0] - A[0])) } : null;
    for (const [k0, k1, z] of tenka ? [[0, 1, null]] : [[0, 0.3, null], [0.3, h, null], [h, 1, zaves]]) {
      out.push(ploska([p(A, k0, 1), p(A, k1, 1), p(B, k1, 1), p(B, k0, 1)], nahore(stred, k0), venH, z));
      out.push(ploska([p(A, k0, -1), p(A, k1, -1), p(B, k1, -1), p(B, k0, -1)], dole(stred, k0), venD, z));
    }
  }
  return out;
}
const obePulky = (rezy, ...arg) => [...plocha(rezy, ...arg), ...plocha(rezy.map((r) => [-r[0], ...r.slice(1)]), ...arg)];

const { zluta, papir, cervena, tmava, sklo, guma, seda } = BARVY;

/** Větroň: štíhlé bílé křídlo se vzepětím a červenými konci, ocasní plochy do T. */
function vetron() {
  const t = trup(
    [[0.2, 0.002, 0.002, -0.004], [0.185, 0.011, 0.011, -0.003], [0.14, 0.02, 0.023, 0], [0.07, 0.022, 0.028, 0.002], [0, 0.016, 0.021, 0.004], [-0.08, 0.008, 0.01, 0.006], [-0.3, 0.005, 0.006, 0.01]],
    (j, s, x) => (x > 0.165 ? cervena : (j === 2 || j === 1) && s > 0.55 ? sklo : papir), 8);
  const k = obePulky(
    [[0.012, 0.05, -0.034, 0.018, 0.005], [0.2, 0.046, -0.03, 0.026, 0.0045], [0.36, 0.036, -0.022, 0.044, 0.0035], [0.44, 0.026, -0.018, 0.058, 0.003], [0.5, 0.008, -0.014, 0.072, 0.001]],
    (y) => (Math.abs(y) > 0.36 ? cervena : papir), (y) => (Math.abs(y) > 0.36 ? cervena : papir), { od: 0.2, do: 0.44, osa: 0.76, klic: 1, smer: 1 });
  const vop = obePulky([[0, -0.262, -0.306, 0.088, 0.002], [0.08, -0.272, -0.304, 0.088, 0.001]], () => papir, () => papir, { od: 0, do: 1, osa: 0.6, klic: 0, smer: 1 });
  const sop = plocha([[0.008, -0.236, -0.302, 0, 0.003], [0.09, -0.262, -0.306, 0, 0.002]], () => zluta, () => zluta, { od: 0, do: 1, osa: 0.6, klic: 2, smer: 1 }, true);
  return { plosky: [...t, ...k, ...vop, ...sop], stin: [[[0.05, 0], [0.046, 0.2], [0.026, 0.44], [0.008, 0.5], [-0.014, 0.5], [-0.034, 0], [-0.014, -0.5], [0.008, -0.5], [0.026, -0.44], [0.046, -0.2]], [[0.2, 0], [0.1, 0.022], [-0.3, 0.006], [-0.3, -0.006], [0.1, -0.022]], [[-0.262, 0], [-0.272, 0.08], [-0.306, 0.08], [-0.306, -0.08], [-0.272, -0.08]]] };
}

/** Motorový akrobat: žlutý shora, zespodu bílý s červenými pruhy, ostruhový podvozek. */
function akrobat() {
  const t = trup(
    [[0.43, 0.03, 0.03, 0.005], [0.415, 0.052, 0.052, 0.005], [0.31, 0.058, 0.066, 0.004], [0.2, 0.058, 0.074, 0.01], [0.09, 0.056, 0.088, 0.022], [-0.05, 0.05, 0.084, 0.02], [-0.16, 0.04, 0.054, 0.008], [-0.36, 0.02, 0.03, 0.008], [-0.5, 0.007, 0.016, 0.01]],
    (j, s, x) => (j === 0 ? tmava : s > 0.5 && x < 0.16 && x > -0.12 ? sklo : s < 0 && s > -0.4 && x < 0.4 ? cervena : s < -0.4 ? papir : zluta), 12);
  const k = obePulky(
    [[0.05, 0.17, -0.09, -0.004, 0.02], [0.24, 0.15, -0.075, 0.0, 0.016], [0.4, 0.132, -0.063, 0.004, 0.012], [0.485, 0.122, -0.056, 0.006, 0.009], [0.5, 0.1, -0.045, 0.006, 0.002]],
    (y) => (Math.abs(y) > 0.4 ? cervena : zluta), (y, k0) => (Math.abs(y) > 0.4 ? cervena : Math.abs(y) > 0.24 ? papir : k0 < 0.3 ? cervena : papir), { od: 0.1, do: 0.486, osa: 0.72, klic: 1, smer: 1 });
  const vop = obePulky([[0.01, -0.345, -0.49, 0.014, 0.006], [0.18, -0.385, -0.48, 0.014, 0.003]], () => zluta, () => papir, { od: 0, do: 1, osa: 0.52, klic: 0, smer: 1 });
  const sop = plocha([[-0.01, -0.36, -0.53, 0, 0.005], [0.09, -0.38, -0.535, 0, 0.004], [0.19, -0.435, -0.525, 0, 0.002]], (z) => (z > 0.09 ? cervena : zluta), (z) => (z > 0.09 ? cervena : zluta), { od: -1, do: 1, osa: 0.5, klic: 2, smer: 1 }, true);
  const kuzel = trup([[0.5, 0.002, 0.002, 0.005], [0.475, 0.018, 0.018, 0.005], [0.43, 0.03, 0.03, 0.005]], () => cervena, 8);
  const noha = (s) => [
    ploska([[0.25, s * 0.04, -0.05], [0.2, s * 0.04, -0.05], [0.225, s * 0.125, -0.15], [0.25, s * 0.125, -0.15]], papir, null),
    ploska([...Array(8).keys()].map((i) => [0.235 + 0.036 * Math.cos(i * Math.PI / 4), s * 0.13, -0.155 + 0.036 * Math.sin(i * Math.PI / 4)]), guma, null),
    ploska([[0.275, s * 0.136, -0.142], [0.24, s * 0.136, -0.122], [0.175, s * 0.136, -0.142], [0.24, s * 0.136, -0.16]], zluta, null),
  ];
  return { plosky: [...t, ...kuzel, ...k, ...vop, ...sop, ...noha(1), ...noha(-1)], vrtule: { x: 0.455, z: 0.005, r: 0.15 }, stin: [[[0.17, 0], [0.122, 0.485], [-0.056, 0.485], [-0.09, 0], [-0.056, -0.485], [0.122, -0.485]], [[0.48, 0], [0.42, 0.055], [0.1, 0.058], [-0.5, 0.01], [-0.5, -0.01], [0.1, -0.058], [0.42, -0.055]], [[-0.345, 0], [-0.385, 0.18], [-0.48, 0.18], [-0.48, -0.18], [-0.385, -0.18]]] };
}

/** Pilatus Porter podle klubového modelu: hranatý trup, hornokřídlo se vzpěrami, vysoký podvozek, modrá příď. */
function porter() {
  const { modra } = BARVY;
  const t = trup(
    [[0.3, 0.022, 0.022, -0.004], [0.285, 0.032, 0.034, -0.006], [0.17, 0.037, 0.042, -0.004], [0.075, 0.042, 0.052, 0.006], [0.05, 0.043, 0.062, 0.012], [-0.13, 0.043, 0.06, 0.012], [-0.24, 0.026, 0.038, 0.018], [-0.37, 0.009, 0.022, 0.026]],
    (j, s, x) => (x > 0.09 ? (s < -0.6 ? papir : modra) : s > 0.2 && s < 0.9 && x < 0.1 && x > -0.1 ? sklo : j === 5 && s > -0.5 ? modra : papir), 8);
  const kuzel = trup([[0.345, 0.002, 0.002, -0.004], [0.325, 0.015, 0.015, -0.004], [0.3, 0.02, 0.02, -0.004]], () => papir, 8);
  const k = obePulky(
    [[0, 0.075, -0.05, 0.072, 0.013], [0.12, 0.075, -0.05, 0.074, 0.012], [0.3, 0.075, -0.05, 0.078, 0.011], [0.46, 0.075, -0.05, 0.081, 0.01], [0.5, 0.07, -0.046, 0.082, 0.006]],
    (y) => (Math.abs(y) > 0.46 ? zluta : Math.abs(y) < 0.12 ? modra : papir), (y) => (Math.abs(y) > 0.46 ? zluta : papir), { od: 0.3, do: 0.47, osa: 0.72, klic: 1, smer: 1 });
  const vop = obePulky([[0, -0.3, -0.39, 0.036, 0.004], [0.17, -0.305, -0.385, 0.036, 0.003]], () => papir, () => papir, { od: 0, do: 1, osa: 0.55, klic: 0, smer: 1 });
  const sop = plocha([[0.02, -0.27, -0.395, 0, 0.005], [0.1, -0.31, -0.405, 0, 0.004], [0.185, -0.33, -0.405, 0, 0.003]], (z) => (z > 0.1 ? modra : papir), (z) => (z > 0.1 ? modra : papir), { od: -1, do: 1, osa: 0.6, klic: 2, smer: 1 }, true);
  const strana = (s) => [
    // vzpěra křídla a noha podvozku s velkým kolem
    ploska([[0.03, s * 0.042, -0.035], [0.012, s * 0.042, -0.035], [0.012, s * 0.25, 0.066], [0.03, s * 0.25, 0.066]], papir, null),
    ploska([[0.135, s * 0.035, -0.035], [0.105, s * 0.035, -0.035], [0.1, s * 0.1, -0.125], [0.115, s * 0.1, -0.125]], papir, null),
    ploska([[0.04, s * 0.04, -0.04], [0.028, s * 0.04, -0.04], [0.1, s * 0.1, -0.12], [0.112, s * 0.1, -0.12]], papir, null),
    ploska([...Array(9).keys()].map((i) => [0.108 + 0.033 * Math.cos(i * 0.698), s * 0.106, -0.128 + 0.033 * Math.sin(i * 0.698)]), guma, null),
    ploska([...Array(6).keys()].map((i) => [0.108 + 0.013 * Math.cos(i * 1.047), s * 0.109, -0.128 + 0.013 * Math.sin(i * 1.047)]), papir, null),
  ];
  const ostruha = [ploska([[-0.3, 0, -0.004], [-0.32, 0, 0], [-0.336, 0, -0.058], [-0.326, 0, -0.058]], papir, null), ploska([...Array(8).keys()].map((i) => [-0.33 + 0.014 * Math.cos(i * Math.PI / 4), 0, -0.058 + 0.014 * Math.sin(i * Math.PI / 4)]), guma, null)];
  return { plosky: [...t, ...kuzel, ...k, ...vop, ...sop, ...ostruha, ...strana(1), ...strana(-1)], vrtule: { x: 0.325, z: -0.004, r: 0.095, listy: 3 }, kolo: [0.108, -0.128, 0.033], stin: [[[0.075, 0.5], [-0.05, 0.5], [-0.05, -0.5], [0.075, -0.5]], [[0.34, 0], [0.29, 0.03], [-0.13, 0.043], [-0.38, 0.01], [-0.38, -0.01], [-0.13, -0.043], [0.29, -0.03]], [[-0.3, 0.17], [-0.39, 0.17], [-0.39, -0.17], [-0.3, -0.17]]] };
}

/** Malý model na stojánku: pár plošek, zdálky stačí. `dvoj` = dvouplošník, `stihly` = větroň. */
export function maly(a, b, { dvoj = false, stihly = false } = {}) {
  const c = stihly ? 0.045 : 0.1, zk = stihly ? 0.05 : 0.075, l = stihly ? 0.42 : 0.4;
  const kridlo = (z, r) => obePulky([[0, 0.12 + c, 0.12 - c, z, 0], [r * 0.38, 0.12 + c * 0.9, 0.12 - c * 0.9, z + 0.012, 0], [r * 0.5, 0.12 + c * 0.6, 0.12 - c * 0.7, z + 0.018, 0]], (y) => (Math.abs(y) > r * 0.36 ? b : a), () => a, null, false, true);
  const r = stihly ? 0.026 : 0.05;
  return {
    plosky: [
      ...trup([[l, r * 0.5, r * 0.5, 0.06], [l * 0.8, r, r, 0.06], [0.05, r, r * 1.35, 0.075], [-0.1, r * 0.8, r, 0.07], [-0.42, r * 0.25, r * 0.4, 0.07]], (j, s, x) => (j === 0 ? b : s > 0.6 && x > 0 && x < 0.2 ? sklo : a), 5),
      ...kridlo(dvoj ? 0.04 : zk, 1), ...(dvoj ? kridlo(0.19, 1) : []),
      ...obePulky([[0, -0.32, -0.43, 0.075, 0], [0.15, -0.35, -0.43, 0.075, 0]], () => a, () => a, null, false, true),
      ...plocha([[0.07, -0.32, -0.44, 0, 0], [0.21, -0.38, -0.45, 0, 0]], () => b, () => b, null, true, true),
    ],
  };
}

let hotove = null;
export const modely = () => (hotove ??= { vetron: vetron(), akrobat: akrobat(), porter: porter() });

/**
 * Promítne plošky modelu: vrátí je seřazené odzadu dopředu, s barvou podle slunce.
 * T = { p: poloha, F, R, U: osy modelu v plánku, m: velikost (rozpětí v jednotkách plánku), w: výchylky [výškovka, křidélka, směrovka] }
 */
export function promitni(plosky, T, P, slunce, posunZ = 0) {
  const out = [], { p, F, R, U, m } = T, C = P.C, vych = T.w || [0, 0, 0];
  const svet = (q) => [p[0] + m * (q[0] * F[0] + q[1] * R[0] + q[2] * U[0]), p[1] + m * (q[0] * F[1] + q[1] * R[1] + q[2] * U[1]), p[2] + posunZ + m * (q[0] * F[2] + q[1] * R[2] + q[2] * U[2])];
  const smer = (n) => [n[0] * F[0] + n[1] * R[0] + n[2] * U[0], n[0] * F[1] + n[1] * R[1] + n[2] * U[1], n[0] * F[2] + n[1] * R[2] + n[2] * U[2]];
  for (const pl of plosky) {
    let v = pl.v, n = pl.n;
    const z = pl.zaves, a = z ? vych[z.klic] * z.smer : 0;
    if (a) { v = v.map((q) => add(z.o, rot(sub(q, z.o), z.osa, a))); n = rot(n, z.osa, a); }
    const w = v.map(svet), nn = smer(n), k = dot(nn, sub(C, w[0]));
    if (k <= 0 && !pl.obe) continue;
    let hloubka = 0;
    const b = w.map((q) => { const s = P(q[0], q[1], q[2]); hloubka += s[3]; return s; });
    out.push({ b, z: hloubka / b.length, barva: stinuj(pl.barva, cl(dot(nn, slunce) * (k < 0 ? -1 : 1), -1, 1)) });
  }
  return out.sort((x, y) => y.z - x.z);
}

// Osvětlená barva; hodnoty se zaokrouhlí na 24 stupňů a zapamatují, ať se řetězce netvoří v každém snímku.
const pamet = new Map();
export function stinuj(c, s) {
  const k = Math.round((0.5 + 0.5 * s) * 23), klic = (c[0] << 21) ^ (c[1] << 13) ^ (c[2] << 5) ^ k;
  let v = pamet.get(klic);
  if (!v) {
    const u = k / 23, j = u < 0.5 ? lerp(0.5, 0.72, u * 2) : lerp(0.72, 1.06, (u - 0.5) * 2);
    v = `rgb(${c.map((x, i) => Math.round(cl(x * j + (1 - j) * [4, 30, 18][i], 0, 255))).join(',')})`;
    pamet.set(klic, v);
  }
  return v;
}
