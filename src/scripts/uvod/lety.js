// Lety v úvodní animaci. Spočítají se jednou (krok 0,02 s) a přehrávají se zrychleně.
// Všechny respektují situační mapu letiště: strop 120 m, jižní hranici prostoru DO1 u dálnice
// (n = -168 + 0,636 x; jen akrobat ji přeletí, když už mizí z obrazu) a nikdy nevedou nad diváky, stojánku ani parkoviště.
import { add, cl, crs, dot, len, lerp, mix3, mul, nrm, rot, sm, sub, toD, toP } from './mat.js';

const G = 9.81, DT = 0.02;
export const VITR = [2.83, -2.83, 0]; // od SZ 4 m/s (vektor, kam fouká)
const VITR_V = 4;

// Termika: osa proudu se s výškou naklání po větru, proud se rozšiřuje; kolem něj prstenec klesání.
export const TERMIKA = { x: 62, n: 34, naklon: 0.2, R0: 34, Rk: 0.04, w0: 4.6, zakladna: 128 };
export const osa = (z) => [TERMIKA.x + 0.707 * TERMIKA.naklon * z, TERMIKA.n - 0.707 * TERMIKA.naklon * z];
const polomer = (z) => TERMIKA.R0 + TERMIKA.Rk * z;
const proud = (r, z) => { const R = polomer(z); if (r < R) return TERMIKA.w0 * (1 - (r / R) * (r / R)); if (r < 1.7 * R) return -1.3 * Math.sin(Math.PI * (r - R) / (0.7 * R)); return 0; };

/** Doplní orientaci: dopředu = rychlost vůči vzduchu, nahoru = směr vztlaku kolmo k ní. Náklon v zatáčkách vyjde sám. */
function orientace(rady) {
  const N = rady.length, K = 8, S = 14;
  const v = rady.map((r, i) => { const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1); return mul(sub(rady[b].p, rady[a].p), 1 / ((b - a) * DT)); });
  const okoli = (pole, i) => { let s = [0, 0, 0]; for (let j = i - S; j <= i + S; j++) s = add(s, pole[cl(j, 0, N - 1)]); return s; };
  let pf = [0, 1, 0];
  const vpred = rady.map((r, i) => {
    let f = r.p[2] < 0.05 ? [v[i][0], v[i][1], 0] : sub(v[i], r.vzduch);
    f = len(f) < 0.4 ? pf : nrm(f); pf = f;
    return f;
  });
  const nahoru = rady.map((r, i) => {
    const f = r.f = nrm(okoli(vpred, i)), zem = r.p[2] < 0.05;
    if (zem) return [0, 0, 1];
    const a = Math.max(0, i - K), b = Math.min(N - 1, i + K), L = add(mul(sub(v[b], v[a]), 1 / ((b - a) * DT)), [0, 0, G]);
    const u = sub(L, mul(f, dot(L, f)));
    return len(u) < 1e-3 ? [0, 0, 1] : nrm(u);
  });
  rady.forEach((r, i) => {
    const s = okoli(nahoru, i);
    r.u = nrm(sub(s, mul(r.f, dot(s, r.f))));
  });
  return rady;
}

/** Přidá výchylky kormidel (z úhlových rychlostí) a vyhlazenou dráhu, kterou sleduje kamera. */
function hotovo(rady, okno) {
  const N = rady.length, K = 6;
  const syrove = rady.map((r, i) => {
    const a = rady[Math.max(0, i - K)], b = rady[Math.min(N - 1, i + K)], k = 1 / (2 * K * DT), vpravo = crs(r.f, r.u);
    const df = mul(sub(b.f, a.f), k), du = mul(sub(b.u, a.u), k);
    return [dot(df, r.u), dot(du, vpravo), dot(df, vpravo)]; // klopení, klonění, zatáčení
  });
  const M = 10;
  rady.forEach((r, i) => { let s = [0, 0, 0]; for (let j = i - M; j <= i + M; j++) s = add(s, syrove[cl(j, 0, N - 1)]); r.w = mul(s, 1 / (2 * M + 1)); });
  // dvojitý klouzavý průměr přes součtovou řadu; díky pohledu dopředu i dozadu se kamera nezpožďuje
  let q = rady.map((r) => r.p);
  const w = Math.round(okno / DT);
  for (let k = 0; k < 2; k++) {
    const s = [[0, 0, 0]]; q.forEach((p, i) => s.push(add(s[i], p)));
    q = q.map((_, i) => { const h = Math.min(w, i, N - 1 - i); return mul(sub(s[i + h + 1], s[i - h]), 1 / (2 * h + 1)); }); // na krajích se okno zúží souměrně, jinak by kamera škubla
  }
  rady.forEach((r, i) => { r.k = q[i]; });
  return rady;
}

function prevzorkuj(body, vzduch) {
  const out = [], T = body[body.length - 1][0];
  let j = 0;
  for (let t = 0; t <= T; t += DT) {
    while (j < body.length - 2 && body[j + 1][0] < t) j++;
    const a = body[j], b = body[j + 1], p = mix3(a.slice(1), b.slice(1), b[0] > a[0] ? (t - a[0]) / (b[0] - a[0]) : 0);
    out.push({ p, vzduch: vzduch(p) });
  }
  return out;
}

/**
 * Větroň 13 m/s, vlastní klesání 0,6 m/s. V prstenci klesá rychleji, v proudu se pozvolna stočí do kruhů
 * a pilot je vystřeďuje. Ve výšce `strop` kruh otevře a odletí.
 */
function termika() {
  const rady = [], v = 13, strop = 74, smer = 0.5;
  let z = 50;
  const a0 = osa(z);
  let x = a0[0] + 118 * Math.cos(smer), n = a0[1] + 118 * Math.sin(smer), h = smer + Math.PI, rezim = 0, tt = 0, konec = 0;
  for (let i = 0; i < 3600; i++) {
    const c = osa(z), r = Math.hypot(x - c[0], n - c[1]), R = polomer(z), w = proud(r, z), Rc = 0.7 * R;
    rady.push({ p: [x, n, z], vzduch: [0, 0, w] });
    let om = 0, dx = 0, dn = 0;
    if (rezim === 0) {
      // míří tečně ke kruhu kolem osy (osa po levé ruce), aby levá zatáčka vyšla kolem jádra
      const ux = (c[0] - x) / r, un = (c[1] - n) / r;
      let d = Math.atan2(c[1] - Rc * ux - n, c[0] + Rc * un - x) - h;
      while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      h += cl(d, -0.2 * DT, 0.2 * DT);
      if ((c[0] - x) * Math.cos(h) + (c[1] - n) * Math.sin(h) < 0.5 * v * 7) { rezim = 1; tt = 0; }
    } else {
      // náklon přidává pozvolna, vystřeďovat začne až v ustáleném kruhu
      tt += DT;
      // odlet na sever, ne nad stojánku: kruh otevře, až když příď míří tam, kam má
      if (rezim === 1 && z > strop && Math.cos(h - 0.9) > 0.99) { rezim = 2; konec = tt; }
      om = sm(tt / 7) * v / Rc * (rezim === 2 ? 1 - sm((tt - konec) / 4) : 1);
      h += om * DT;
      if (om > 0.05 && rezim === 1) {
        const g = 0.5 * sm((tt - 3) / 6), cx = x - Math.sin(h) * v / om, cn = n + Math.cos(h) * v / om;
        let ex = g * (c[0] - cx), en = g * (c[1] - cn); const e = Math.hypot(ex, en);
        if (e > 1.2) { ex *= 1.2 / e; en *= 1.2 / e; }
        dx = ex * DT; dn = en * DT;
      }
      if (rezim === 2 && tt - konec > 14) break;
    }
    z += (-0.6 / Math.pow(Math.cos(Math.atan(v * om / G)), 1.5) + w) * DT;
    x += v * Math.cos(h) * DT + dx; n += v * Math.sin(h) * DT + dn;
  }
  return hotovo(orientace(rady), 4.5);
}

/**
 * Akrobacie: přemet, souvrat a výkrut. Pilot letí sestavu před sebou, asi 45 m za osou dráhy.
 * Poloha i natočení se integrují z povelů, rychlost z energie (stoupání ubírá, motor dorovnává).
 */
function akrobacie() {
  const rady = [], useky = [], h = 0.005, V0 = 31;
  let p = [45, -88, 30], f = [0, 1, 0], u = [0, 0, 1], v = V0, t = 0, dalsi = 0;
  const krok = (klopeni, kloneni, zatoceni, tah) => {
    const r = crs(f, u);
    if (klopeni) { f = rot(f, r, klopeni * h); u = rot(u, r, klopeni * h); }
    if (kloneni) u = rot(u, f, kloneni * h);
    if (zatoceni) f = rot(f, u, -zatoceni * h);
    f = nrm(f); u = nrm(sub(u, mul(f, dot(u, f))));
    v = Math.max(3.2, v + (cl((V0 - v) * 0.6, -5, tah) - G * f[2]) * h);
    p = add(p, mul(f, v * h)); t += h;
    if (t >= dalsi) { rady.push({ p, f, u }); dalsi += DT; }
  };
  const usek = (jmeno, fn) => { const a = t; fn(); if (jmeno) useky.push({ jmeno, a, b: t }); };
  const rovne = (s, tah = 6) => { for (let d = 0; d < s; d += v * h) krok(0, 0, 0, tah); };
  // oblouk o daném úhlu; náběh a doběh jsou měkké, celkový úhel ale vyjde přesně
  const oblouk = (uhel, R, tah = 4) => {
    const s = Math.sign(uhel), cil = Math.abs(uhel);
    for (let a = 0; a < cil - 1e-6;) { const w = Math.min(v / R * (0.12 + 0.88 * Math.min(sm(a / 0.3), sm((cil - a) / 0.3))), (cil - a) / h); krok(s * w, 0, 0, tah); a += w * h; }
  };
  const vykrut = (uhel, w0) => { for (let a = 0; a < uhel - 1e-6;) { const w = Math.min(w0 * (0.08 + 0.92 * Math.min(sm(a / 0.7), sm((uhel - a) / 0.7))), (uhel - a) / h); krok(0, w, 0, 6); a += w * h; } };

  rovne(88);
  usek('premet', () => oblouk(2 * Math.PI, 25));
  rovne(26);
  usek('souvrat', () => {
    oblouk(Math.PI / 2, 15);
    while (v > 5.5) krok(0, 0, 0, 1.4);
    for (let a = 0; a < Math.PI - 1e-6;) { const w = Math.min(3.1 * (0.15 + 0.85 * Math.min(sm(a / 0.6), sm((Math.PI - a) / 0.6))), (Math.PI - a) / h); krok(0, 0, w, 2); v = Math.min(v, 5); a += w * h; }
    while (p[2] > 47) krok(0, 0, 0, 0);
    oblouk(Math.PI / 2, 17);
  });
  rovne(14);
  usek('vykrut', () => vykrut(2 * Math.PI, 4));
  // odlet stoupavou zatáčkou na východ, pryč od diváků
  rovne(4);
  for (let a = 0; a < 0.95;) { const w = 2.6 * (0.15 + 0.85 * sm(a / 0.3)); krok(0, -w, 0, 6); a += w * h; }
  oblouk(1.5, 28, 6); rovne(60);
  const out = hotovo(rady, 1.5);
  out.useky = useky;
  // dým jen tam, kde kreslí figuru: přemet, stoupání do souvratu a závěrečný průlet s výkrutem
  const [, souvrat, roll] = useky;
  let vrchol = Math.round(souvrat.a / DT); while (vrchol < rady.length - 1 && rady[vrchol + 1].p[2] > rady[vrchol].p[2]) vrchol++;
  out.kour = [[1.4, vrchol * DT - 0.5], [souvrat.b - 0.5, roll.b + 1.4]];
  out.souvrat = [souvrat.a, souvrat.b];
  return out;
}

/**
 * Okruh: vzlet proti větru (k severu), pravý okruh nad polem na východě (strana od diváků) a přistání proti větru.
 * Je krátký, aby na jihu zůstal v prostoru DO1. Rychlost vůči zemi = vzdušná ± vítr; v bočních úsecích model sám nabírá snos.
 */
function okruh() {
  const xc = 7.25, R = 38, useky = [];
  const primka = (a, b) => useky.push({ a, b, L: Math.hypot(b[0] - a[0], b[1] - a[1]) });
  const zatacka = (c, r, a0, a1) => useky.push({ c, r, a0, a1, L: Math.abs(a1 - a0) * r });
  primka([xc, -104], [xc, 30]);
  zatacka([xc + R, 30], R, Math.PI, 0);
  primka([xc + 2 * R, 30], [xc + 2 * R, -80]);
  zatacka([xc + R, -80], R, 0, -Math.PI);
  primka([xc, -80], [xc, 2]);
  const od = []; let S = 0; useky.forEach((q) => { od.push(S); S += q.L; });
  const kde = (s) => {
    let i = useky.length - 1; while (i > 0 && od[i] > s) i--;
    const q = useky[i], k = cl((s - od[i]) / q.L);
    if (q.a) return { p: [lerp(q.a[0], q.b[0], k), lerp(q.a[1], q.b[1], k)], d: nrm([q.b[0] - q.a[0], q.b[1] - q.a[1], 0]) };
    const a = lerp(q.a0, q.a1, k), sg = Math.sign(q.a1 - q.a0);
    return { p: [q.c[0] + q.r * Math.cos(a), q.c[1] + q.r * Math.sin(a)], d: [-Math.sin(a) * sg, Math.cos(a) * sg, 0] };
  };
  const vzlet = 46, dosed = S - 37, nahore = 200, sestup = od[3], finale = od[4];
  const vyska = (s) => {
    if (s <= vzlet || s >= dosed) return 0;
    if (s < nahore) return 30 * sm((s - vzlet) / (nahore - vzlet));
    if (s < sestup) return lerp(30, 26, sm((s - nahore) / (sestup - nahore)));
    if (s < finale) return lerp(26, 9, sm((s - sestup) / (finale - sestup)) * 0.6 + 0.4 * (s - sestup) / (finale - sestup));
    // rovné klesání a těsně nad zemí podrovnání
    const k = (s - finale) / (dosed - finale);
    return 9 * (k < 0.72 ? 1 - 1.24 * k : 0.1072 * Math.pow((1 - k) / 0.28, 2.2));
  };
  const rychlost = (s) => {
    if (s < nahore) return lerp(15.5, 17, cl((s - vzlet) / 120));
    if (s < sestup) return 17;
    if (s < finale) return lerp(17, 15, (s - sestup) / (finale - sestup));
    return lerp(15, 13.4, cl((s - finale) / (dosed - finale)));
  };
  const vDos = 13.4 + VITR[1], brzda = vDos * vDos / (2 * (S - dosed)), body = [];
  let t = 0, tDos = 0;
  for (let s = 0; s <= S; s += 0.25) {
    const q = kde(s), z = vyska(s);
    let gs;
    if (s < vzlet) gs = Math.max(0.6, Math.sqrt(2 * 1.85 * s));
    else if (s > dosed) { gs = Math.max(0.6, Math.sqrt(Math.max(0, vDos * vDos - 2 * brzda * (s - dosed)))); if (!tDos) tDos = t; } else { const va = rychlost(s), dw = VITR[0] * q.d[0] + VITR[1] * q.d[1]; gs = dw + Math.sqrt(va * va - VITR_V * VITR_V + dw * dw); }
    body.push([t, q.p[0], q.p[1], z]); t += 0.25 / gs;
  }
  const rady = orientace(prevzorkuj(body, (p) => mul(VITR, sm((p[2] - 0.05) / 3))));
  // Ostruhový podvozek: stojí na ostruze, při rozjezdu zvedne ocas, před dosednutím podrovná a po dojezdu ocas zase klesne.
  rady.forEach((r, i) => {
    const tt = i * DT, T = rady.length * DT;
    const pitch = tt < T / 2 ? 0.2 * (1 - sm((tt - 1.2) / 2.2)) + 0.05 * sm((tt - 5) / 1.5) * (1 - sm((tt - 8) / 3)) : 0.13 * sm((tt - tDos + 2.6) / 2.4) + 0.07 * sm((tt - tDos - 1.5) / 3);
    const vpravo = crs(r.f, r.u);
    r.f = rot(r.f, vpravo, pitch); r.u = rot(r.u, vpravo, pitch);
  });
  const out = hotovo(rady, 2.6);
  out.dosednuti = tDos;
  return out;
}

let hotove = null;
export function lety() {
  if (hotove) return hotove;
  hotove = { termika: termika(), akrobacie: akrobacie(), okruh: okruh() };
  for (const k in hotove) hotove[k].delka = (hotove[k].length - 1) * DT;
  return hotove;
}

const vzorek = (rady, tau, klic) => { const x = cl(tau / DT, 0, rady.length - 1.001), i = Math.floor(x); return mix3(rady[i][klic], rady[i + 1][klic], x - i); };
/** Poloha (plánek) v čase tau. */
export const poloha = (rady, tau) => toP(vzorek(rady, tau, 'p'));
/** Bod, na který se dívá kamera (vyhlazená dráha, plánek). */
export const cilKamery = (rady, tau) => toP(vzorek(rady, tau, 'k'));
/** Poloha, natočení a výchylky kormidel v čase tau. */
export function stav(rady, tau) {
  const f = nrm(vzorek(rady, tau, 'f')), u0 = vzorek(rady, tau, 'u'), u = nrm(sub(u0, mul(f, dot(u0, f))));
  return { p: poloha(rady, tau), F: toD(f), U: toD(u), R: toD(crs(f, u)), w: vzorek(rady, tau, 'w') };
}
