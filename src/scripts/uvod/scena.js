// Jeden snímek úvodní animace. Nemá paměť: ze stejného času vyjde vždy stejný obraz.
import { cl, hash, lerp, sm, SLUNCE, toP } from './mat.js';
import { lety, osa, poloha, stav, TERMIKA, VITR } from './lety.js';
import { modely, promitni } from './modely.js';
import { casOkruhu, casy, promitani, TEMPO } from './kamera.js';
import { cesta, letiste, mnohouhelniky, stozar, zem, znaky } from './letiste.js';

const ZLUTA = '255,214,10', PAPIR = '242,244,238', TMA = '4,23,12';

/** Který model právě letí a jak je velký. Každý let má vlastní model, přechod mezi nimi zakryje pohyb kamery. */
function leti(t) {
  const C = casy(), L = lety(), M = modely(), out = [];
  if (t > C.thLet && t < C.th1 + 2.2) out.push({ let: L.termika, tau: (t - C.thLet) * TEMPO.termika, model: M.vetron, m: 56 * sm((t - C.thLet) / 0.6), druh: 'termika' });
  if (t > C.akLet && t < C.ak1 + 2.4) out.push({ let: L.akrobacie, tau: (t - C.akLet) * TEMPO.akrobacie, model: M.akrobat, m: 38 * sm((t - C.akLet) / 0.6), druh: 'akrobacie' });
  if (t > C.ok0 - 0.3 && t < C.ok1 + 2.2) out.push({ let: L.okruh, tau: casOkruhu(t - C.okLet), motor: t - C.ok0, model: M.porter, m: 34 * sm((t - C.ok0 + 0.3) / 0.5) * (1 - sm((t - C.ok1 - 0.7) / 1.2)), druh: 'okruh' });
  return out;
}

function vrtule(g, P, T, v, otacky, zdvih) {
  const bod = (a, r) => { const y = Math.cos(a) * r, z = v.z + Math.sin(a) * r; return P(...[0, 1, 2].map((i) => T.p[i] + (i === 2 ? zdvih : 0) + T.m * (v.x * T.F[i] + y * T.R[i] + z * T.U[i]))); };
  const kruh = (r) => { g.beginPath(); for (let i = 0; i < 20; i++) { const s = bod(i * 0.3142, r); if (i) g.lineTo(s[0], s[1]); else g.moveTo(s[0], s[1]); } g.closePath(); };
  const plne = cl(otacky);
  kruh(v.r); g.fillStyle = `rgba(${PAPIR},${0.2 * plne})`; g.fill(); g.strokeStyle = `rgba(${ZLUTA},${0.55 * plne})`; g.lineWidth = 0.8; g.stroke();
  const uhel = T.uhel;
  g.lineCap = 'round'; g.strokeStyle = `rgba(${PAPIR},${lerp(0.95, 0.5, plne)})`; g.lineWidth = Math.max(0.9, T.m * 0.018 * P(...T.p)[2]);
  const n = v.listy || 2, o = bod(0, 0);
  g.beginPath(); for (let i = 0; i < n; i++) { const a = bod(uhel + i * 2 * Math.PI / n, v.r); g.moveTo(o[0], o[1]); g.lineTo(a[0], a[1]); } g.stroke(); g.lineCap = 'butt';
}

function letadlo(q) {
  const s = stav(q.let, q.tau), w = [cl(s.w[0] * 0.55, -0.45, 0.45), cl(s.w[1] * 0.32, -0.4, 0.4), cl(s.w[2] * 0.4, -0.5, 0.5)];
  const T = { ...s, m: q.m, w: [w[0], w[1], w[2]], uhel: q.motor === undefined ? q.tau * 23 : q.motor * 30 }, kolo = q.model.kolo;
  // model stojí na kolech, ne na svém středu
  const zdvih = kolo ? q.m * (kolo[2] - kolo[0] * s.F[2] - kolo[1] * s.U[2]) * cl(1 - s.p[2] / 40) : 0;
  return {
    T, zdvih, x: s.p[0], y: s.p[1], z: s.p[2],
    stin(g, P) {
      const sila = 0.42 * cl(1 - s.p[2] / 330) * cl(q.m / 10);
      if (sila < 0.02) return;
      g.beginPath();
      for (const pg of q.model.stin) cesta(g, P, pg.map(([x, y]) => { const X = T.p[0] + T.m * (x * T.F[0] + y * T.R[0]), Y = T.p[1] + T.m * (x * T.F[1] + y * T.R[1]), Z = T.p[2] + zdvih + T.m * (x * T.F[2] + y * T.R[2]); return [X - SLUNCE[0] / SLUNCE[2] * Z, Y - SLUNCE[1] / SLUNCE[2] * Z]; }));
      g.fillStyle = `rgba(${TMA},${sila})`; g.fill();
    },
    kresli(g, P) {
      if (q.m < 0.5) return;
      const v = q.model.vrtule, vpredu = v && (T.F[0] * (P.C[0] - T.p[0]) + T.F[1] * (P.C[1] - T.p[1]) + T.F[2] * (P.C[2] - T.p[2])) > 0;
      const ot = q.druh === 'okruh' ? sm((q.motor + 0.3) / 1.6) * (1 - 0.8 * sm((q.tau - q.let.delka + 2) / 2)) : 1;
      if (v && !vpredu) vrtule(g, P, T, v, ot, zdvih);
      mnohouhelniky(g, promitni(q.model.plosky, T, P, SLUNCE, zdvih), 2.4);
      if (v && vpredu) vrtule(g, P, T, v, ot, zdvih);
    },
  };
}

/** Kóta výšky: stejná kótovací čára jako u rozměrů dráhy, jen postavená od země k modelu. */
function kota(g, P, x, y, z, sila, strana = 1) {
  if (sila < 0.02 || z < 6) return;
  const a = P(x, y, 0), b = P(x, y, z - 5), d = a[1] - b[1];
  g.save(); g.globalAlpha = sila; g.strokeStyle = '#BFD3C4'; g.lineWidth = 1.7; g.beginPath();
  g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]);
  for (const s of [a, b]) { g.moveTo(s[0] - 7, s[1]); g.lineTo(s[0] + 7, s[1]); }
  g.stroke();
  const p = P.pismo;
  g.globalAlpha = sila * sm((d - 60) / 40);
  g.translate((a[0] + b[0]) / 2 + strana * p * 1.05, (a[1] + b[1]) / 2); g.rotate(Math.PI / 2);
  g.font = `500 ${p}px 'JetBrains Mono', ui-monospace, monospace`; g.textAlign = 'left'; g.textBaseline = 'middle';
  const text = Math.round(z / 2) + ' m';
  g.strokeStyle = 'rgba(15,61,36,.85)'; g.lineWidth = p * 0.24; g.lineJoin = 'round';
  for (let i = 0; i < text.length; i++) g.strokeText(text[i], (i - text.length / 2) * p * 0.7, 0);
  g.fillStyle = '#F2F4EE'; znaky(g, text, 0, 0, p * 0.7); g.restore();
}

/** Slábnoucí čára za modelem. */
function stopa(g, P, rady, tau, delka, barva, sila, w, zdvih = 0) {
  const n = Math.ceil(delka * 3), body = [];
  for (let i = 0; i <= n; i++) { const tt = tau - delka * (1 - i / n); if (tt >= 0) { const p = poloha(rady, tt); body.push([P(p[0], p[1], p[2] + zdvih), i / n]); } }
  g.lineJoin = 'round';
  for (let i = 1; i < body.length; i++) {
    const [a, u] = body[i - 1], [b] = body[i];
    g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]);
    g.strokeStyle = `rgba(${barva},${(sila * u * u).toFixed(3)})`; g.lineWidth = w * (0.4 + 0.6 * u); g.stroke();
  }
}

// ---------- Termika ----------
const CHOMACE = [[0, 0, 0, 19], [-20, 6, 0, 15], [20, -5, 0, 16], [-36, 1, -1, 10], [37, 3, -1, 11], [-9, -16, 1, 13], [11, 15, 1, 14], [-14, 1, 12, 16], [12, -2, 13, 17], [-1, 4, 21, 14], [-28, -3, 7, 11], [30, 2, 7, 12], [-9, -5, 25, 9]];
function mrak(g, P, t) {
  const C = casy(), od = C.th0 - 0.6, pryc = sm((t - (C.th1 - 1.5)) / 1.9);
  if (t < od || pryc >= 1) return;
  const ax = osa(TERMIKA.zakladna), roste = sm((t - od) / (C.th1 - od));
  const kousky = CHOMACE.map((q, i) => {
    const r = q[3] * sm((t - od - i * 0.42) / 2.6) * (0.9 + 0.14 * roste) * (1 - 0.25 * pryc) * (1 + 0.025 * Math.sin(t * 0.9 + i * 2));
    const p = toP([ax[0] + q[0] * 0.9, ax[1] + q[1] * 0.9, TERMIKA.zakladna + 8 + q[2] * (0.75 + 0.25 * roste)]), s = P(...p);
    return [s[0], s[1], 2 * r * s[2]];
  }).filter((q) => q[2] > 0.4);
  if (!kousky.length) return;
  g.globalAlpha = 1 - pryc;
  // čtyři vrstvy přes celý mrak (od stínu po světlo), takže drží pohromadě jako jeden tvar
  for (const [barva, dx, dy, k] of [['#8FAA9A', 0.02, 0.1, 1.02], ['#C6D6CB', 0, 0, 0.98], ['#E2EAE2', -0.07, -0.12, 0.84], ['#F8FAF5', -0.17, -0.27, 0.56]]) {
    g.beginPath(); for (const [x, y, r] of kousky) { const R = r * k; g.moveTo(x + dx * r + R, y + dy * r); g.arc(x + dx * r, y + dy * r, R, 0, 7); }
    g.fillStyle = barva; g.fill();
  }
  g.globalAlpha = 1;
}
function stinMraku(g, P, sila) {
  const ax = osa(TERMIKA.zakladna), c = toP([ax[0] - SLUNCE[0] / SLUNCE[2] * 45, ax[1] + SLUNCE[1] / SLUNCE[2] * 45, 0]);
  g.beginPath(); cesta(g, P, [...Array(60).keys()].map((i) => { const a = i * Math.PI / 30, r = 1 + 0.1 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 5); return [c[0] + Math.cos(a) * 78 * r, c[1] + Math.sin(a) * 58 * r]; }));
  g.fillStyle = `rgba(${TMA},${0.17 * sila})`; g.fill();
}
const polomer = (z) => 15 + 0.06 * z; // kresba proudu: větroň krouží kolem něj
const silaTermiky = (t) => { const C = casy(); return sm((t - C.th0 + 1) / 1.8) * (1 - sm((t - (C.th1 - 1.6)) / 1.6)); };

/**
 * Stoupavý proud: šroubovice, po kterých ubíhají světlé vlny vzhůru. Vrátí úsečky ve dvou skupinách
 * [za osou proudu, před ní], aby větroň kroužil mezi nimi.
 */
const PRAMENY = [0.92, 0.62, 0.78, 0.5, 0.95, 0.7];
function proud(P, t) {
  const C = casy(), S = silaTermiky(t), tt = Math.max(0, t - C.thLet), H = TERMIKA.zakladna, N = 44, out = [[], []];
  if (S < 0.01) return out;
  const stred = []; for (let i = 0; i <= N; i++) { const z = H * i / N, c = toP([...osa(z), z]); stred.push([c, P.hloubka(c[0], c[1], c[2])]); }
  PRAMENY.forEach((rf, v) => {
    let pred = null;
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      // vlna: krátká světlá část, která stoupá a za sebou nechává slábnoucí ocas
      const f = (((u - tt * 0.2 * (1.25 - 0.5 * rf) + hash(v + 60)) % 0.5) + 0.5) % 0.5 / 0.5, sila = S * Math.pow(f, 2.2) * sm((1 - f) * 12) * sm(u * 9) * sm((1 - u) * 5);
      if (sila < 0.02) { pred = null; continue; }
      const [c, h] = stred[i], a = v * 2.4 + u * 7.5 + tt * 0.8, R = 2 * polomer(u * H) * rf, q = P(c[0] + R * Math.cos(a), c[1] - R * Math.sin(a), c[2]), vpredu = q[3] < h ? 1 : 0;
      if (pred) out[vpredu].push([pred, q, u, sila * (vpredu ? 1 : 0.45)]);
      pred = q;
    }
  });
  return out;
}
function prameny(g, usecky) {
  for (const [a, b, u, sila] of usecky) {
    g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]);
    g.strokeStyle = `rgba(${lerp(255, 246, u) | 0},${lerp(214, 240, u) | 0},${lerp(10, 170, u) | 0},${sila.toFixed(2)})`; g.lineWidth = lerp(2.6, 1.5, u); g.stroke();
  }
}
function sloupec(g, P, t) {
  const S = silaTermiky(t);
  if (S < 0.01) return;
  const H = TERMIKA.zakladna, body = [];
  for (let i = 0; i <= 12; i++) {
    const z = H * i / 12, a = P(...toP([...osa(z), z])), b = P(...toP([...osa(z + 1), z + 1])), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, r = 2 * polomer(z) * a[2];
    body.push([a[0], a[1], -(b[1] - a[1]) / d * r, (b[0] - a[0]) / d * r]);
  }
  const dole = body[0], nah = body[12], gr = g.createLinearGradient(dole[0], dole[1], nah[0], nah[1]);
  for (const [k, sila] of [[0, 0], [0.12, 0.05], [0.7, 0.025], [1, 0]]) gr.addColorStop(k, `rgba(${ZLUTA},${sila * S})`);
  g.fillStyle = gr;
  // čtyři vnořené vrstvy, ať má sloupec měkký okraj
  for (const k of [1, 0.84, 0.66, 0.44]) { g.beginPath(); body.forEach((q, i) => (i ? g.lineTo(q[0] + q[2] * k, q[1] + q[3] * k) : g.moveTo(q[0] + q[2] * k, q[1] + q[3] * k))); for (let i = 12; i >= 0; i--) g.lineTo(body[i][0] - body[i][2] * k, body[i][1] - body[i][3] * k); g.closePath(); g.fill(); }
  // prohřátá zem: soustředné kruhy, které se stahují pod proud
  for (let i = 0; i < 2; i++) {
    const u = (t * 0.3 + i / 2) % 1, c = toP([...osa(0), 0]), r = 2 * polomer(0) * lerp(2, 0.5, u);
    g.beginPath(); cesta(g, P, [...Array(32).keys()].map((j) => [c[0] + r * Math.cos(j * 0.19635), c[1] + r * Math.sin(j * 0.19635)]));
    g.strokeStyle = `rgba(${ZLUTA},${(0.36 * S * Math.sin(Math.PI * u)).toFixed(2)})`; g.lineWidth = 1.4; g.stroke();
  }
}
/** Káně krouží nad větroněm stejným směrem: podle něj modeláři termiku poznají. */
function kane(t, vyska) {
  const C = casy(), tt = (t - C.thLet) * TEMPO.termika, z = Math.min(vyska + 13, TERMIKA.zakladna - 9), a = tt * 0.72 + 2.2, c = osa(z), R = 12;
  const p = toP([c[0] + R * Math.cos(a), c[1] + R * Math.sin(a), z]), m = 20 * silaTermiky(t), f = [-Math.sin(a), -Math.cos(a)], s = [f[1], -f[0]];
  const mava = 0.12 + 0.02 * Math.sin(t * 2.3);
  return {
    x: p[0], y: p[1], z: p[2], kresli(g, P) {
      const b = (x, y, zz) => { const zi = zz + y * 0.45; return P(p[0] + m * (x * f[0] + y * s[0]), p[1] + m * (x * f[1] + y * s[1]), p[2] + m * zi); };
      for (const [barva, body] of [['#8A5E3A', [[0.12, 0, 0], [0.13, 0.26, mava * 0.7], [0.02, 0.52, mava], [-0.1, 0.26, mava * 0.7], [-0.1, 0, 0]]], ['#A8764A', [[0.12, 0, 0], [0.13, -0.26, mava * 0.7], [0.02, -0.52, mava], [-0.1, -0.26, mava * 0.7], [-0.1, 0, 0]]], ['#5E3E26', [[0.24, 0, 0], [0.06, 0.05, 0], [-0.12, 0.03, 0], [-0.3, 0.09, 0], [-0.3, -0.09, 0], [-0.12, -0.03, 0], [0.06, -0.05, 0]]]]) {
        g.beginPath(); body.forEach((q, j) => { const o = b(...q); if (j) g.lineTo(o[0], o[1]); else g.moveTo(o[0], o[1]); }); g.closePath();
        g.fillStyle = barva; g.fill(); g.strokeStyle = `rgba(${TMA},.5)`; g.lineWidth = 0.6; g.stroke();
      }
    },
  };
}

// ---------- Dým ----------
let obacek = null;
function kour() {
  if (obacek) return obacek;
  obacek = document.createElement('canvas'); obacek.width = obacek.height = 64;
  const g = obacek.getContext('2d'), r = g.createRadialGradient(30, 28, 2, 32, 32, 32);
  r.addColorStop(0, `rgba(${PAPIR},1)`); r.addColorStop(0.55, `rgba(${PAPIR},.62)`); r.addColorStop(1, `rgba(${PAPIR},0)`);
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return obacek;
}
/** Dým z akrobata: obláčky zůstávají ve vzduchu, rozpínají se a unáší je vítr. */
function dym(g, P, L, tau, sila) {
  const s = kour(), ZIJE = 9, HUST = 28;
  for (let i = Math.floor(tau * HUST); i > 0 && tau - i / HUST < ZIJE; i--) {
    const vznik = i / HUST, stari = tau - vznik;
    const usek = L.kour.find((q) => vznik > q[0] && vznik < q[1]);
    if (!usek) continue;
    const p = poloha(L, vznik), p2 = poloha(L, vznik + 0.1), rychlost = Math.hypot(p2[0] - p[0], p2[1] - p[1], p2[2] - p[2]) / 6.2, u = stari / ZIJE, r = 2.1 + 9.5 * Math.pow(u, 0.7), k = stari * 0.55;
    const q = P(p[0] + VITR[0] * k + (hash(i) - 0.5) * r * 0.9, p[1] - VITR[1] * k + (hash(i + 500) - 0.5) * r * 0.9, p[2] + (hash(i + 900) - 0.5) * r * 0.9), R = r * q[2];
    g.globalAlpha = 0.46 * sila * Math.min(1, 0.12 + 0.88 * rychlost) * sm((vznik - usek[0]) / 0.5) * sm((usek[1] - vznik) / 0.5) * Math.pow(1 - u, 1.4) * sm(stari * 9);
    g.drawImage(s, q[0] - R, q[1] - R, 2 * R, 2 * R);
  }
  g.globalAlpha = 1;
}

/** Záclona pod okruhem: svislé čáry od dráhy letu k zemi ukazují, jak model stoupá a klesá. */
function zaclona(g, P, L, tau, sila) {
  if (sila < 0.02) return;
  g.lineWidth = 0.9;
  for (let i = Math.floor(tau / 1.1); i > 0 && tau - i * 1.1 < 24; i--) {
    const p = poloha(L, i * 1.1);
    if (p[2] < 3) continue;
    const a = P(p[0], p[1], 0), b = P(...p);
    g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]);
    g.strokeStyle = `rgba(${ZLUTA},${(0.3 * sila * (1 - (tau - i * 1.1) / 24)).toFixed(3)})`; g.stroke();
  }
}

/** Obláčky prachu, když se kola dotknou trávy. */
function prach(g, P, L, tau) {
  const u = (tau - L.dosednuti) / 1.5;
  if (u <= 0 || u >= 1) return;
  const p = poloha(L, L.dosednuti), s = kour();
  for (let i = 0; i < 6; i++) { const q = P(p[0] + (i % 2 ? 4 : -4) + (hash(i) - 0.5) * 4, p[1] + (hash(i + 9) - 0.2) * 9 * u, 1.5 + 4 * u * hash(i + 4)), R = (2 + 6 * u) * q[2]; g.globalAlpha = 0.4 * (1 - u); g.drawImage(s, q[0] - R, q[1] - R, 2 * R, 2 * R); }
  g.globalAlpha = 1;
}

/**
 * Nakreslí celou scénu v čase t kamerou `kam`; m = míra 3D, tv = čas pro vítr (rukáv, stromy, síť; běží plynule i přes skoky),
 * platno = { x0, x1: kraje plátna, pismo: velikost popisku výšky, jemnost: bodů obrazovky na jednotku plánku }.
 */
export function kresliScenu(g, t, kam, m, tv, platno) {
  const P = promitani(kam), C = casy(), ez1 = sm((m - 0.1) / 0.75), vzduch = m > 0.5 ? leti(t).map((q) => ({ ...q, ...letadlo(q) })) : [];
  P.okraje = [platno.x0, platno.x1]; P.pismo = platno.pismo; P.jemnost = platno.jemnost;
  g.globalAlpha = 1; g.setLineDash([]);
  zem(g, P, m);
  const T = silaTermiky(t);
  if (T > 0.01) { stinMraku(g, P, T); sloupec(g, P, t); }
  for (const q of vzduch) q.stin(g, P);

  const ak = vzduch.find((q) => q.druh === 'akrobacie'), th = vzduch.find((q) => q.druh === 'termika'), ok = vzduch.find((q) => q.druh === 'okruh');
  if (ok) { const pryc = 1 - sm((t - C.ok1 + 1.5) / 1.6); zaclona(g, P, ok.let, ok.tau, pryc); stopa(g, P, ok.let, ok.tau, 44, ZLUTA, 0.9 * pryc, 2); }
  const [vzadu, vpredu] = proud(P, t);
  prameny(g, vzadu);
  if (m > 0.2) { const s = { x: 125.5, y: 181, kresli: (gg, PP) => stozar(gg, PP, ez1, tv) }; letiste(g, P, m, tv, [s, ...(ok ? [ok] : [])]); } else stozar(g, P, ez1, tv);
  // výška se ukazuje tam, kde o ni jde: ve stoupavém proudu a v souvratu
  if (th) kota(g, P, th.x, th.y, th.z, 0.9 * sm((t - C.th0 - 0.6) / 1) * (1 - sm((t - C.th1 + 1.6) / 0.8)));
  if (ak) { const [a, b] = ak.let.souvrat; kota(g, P, ak.x, ak.y, ak.z, 0.9 * sm((ak.tau - a - 0.6) / 0.9) * (1 - sm((ak.tau - b + 1.6) / 0.9)), -1); } // vlevo, ať popisek neleží v dýmu
  if (ok) prach(g, P, ok.let, ok.tau);
  mrak(g, P, t);
  if (th) stopa(g, P, th.let, th.tau, 10, PAPIR, 0.7, 1.8);
  const nebe = [...(th ? [th] : []), ...(T > 0.01 ? [kane(t, th ? th.z / 2 : 80)] : [])].sort((a, b) => P.hloubka(b.x, b.y, b.z) - P.hloubka(a.x, a.y, a.z));
  for (const q of nebe) q.kresli(g, P);
  prameny(g, vpredu);
  if (ak) { dym(g, P, ak.let, ak.tau, 1 - sm((t - C.ak1 - 0.2) / 2.2)); if (ak.tau < ak.let.delka - 0.1) ak.kresli(g, P); }
}
