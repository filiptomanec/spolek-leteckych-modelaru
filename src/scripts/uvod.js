// Úvodní animace plánku letiště (Hero.astro): 2D plánek se natočí do 3D a ve smyčce ukáže
// Termika → Akrobacie (přemet) → Okruh, pak se vrátí do 2D.
// Svět: jednotky plánku (u = 0,5 m), x na východ, y na jih (jako v plánku), z nahoru.
// Lety se počítají v metrech v reálném čase (x východ, n sever, z výška) a přehrávají se zrychleně.
// Statický HTML plánek v Hero.astro zůstává pro verzi bez JS a pro prefers-reduced-motion.

const G = 9.81, WIND = 4, WV = [2.83, -2.83, 0]; // vítr od SZ 4 m/s (vektor, kam fouká)
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const sm = (u) => { u = cl(u); return u * u * (3 - 2 * u); };
const ez = (u) => { u = cl(u); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const lerp = (a, b, u) => a + (b - a) * u;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const nrm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const f1 = (v) => Math.round(v * 10) / 10;
const f2 = (v) => Math.round(v * 100) / 100;
// metry (x, n, z) → plánek
const toP = (p) => [203 + 2 * p[0], 271 - 2 * p[1], 2 * p[2]];
const toD = (d) => [d[0], -d[1], d[2]];
// Termika: osa proudu se s výškou naklání po větru, proud se rozšiřuje; kolem něj prstenec klesání.
const TH = { bx: 46, bn: 66, lean: 0.24, R0: 20, Rk: 0.07, w0: 3.2, zcb: 178 };
const thAx = (z) => [TH.bx + 0.707 * TH.lean * z, TH.bn - 0.707 * TH.lean * z];
const thR = (z) => TH.R0 + TH.Rk * z;
const thW = (r, z) => { const R = thR(z); if (r < R) return TH.w0 * (1 - (r / R) * (r / R)); if (r < 1.7 * R) return -1.3 * Math.sin(Math.PI * (r - R) / (0.7 * R)); return 0; };
// Slunce vlevo nahoře (SZ), jako stín v původním plánku.
const SUN = nrm([-0.45, -0.35, 0.82]);
const JB = 1.4; // délka prolnutí kamery po kliknutí na fázi (s)
const mixCam = (a, b, u) => { const o = {}; for (const k in a) o[k] = k === 'sc' || k === 'D' ? a[k] * Math.pow(b[k] / a[k], u) : lerp(a[k], b[k], u); return o; };
const hash = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// ---------- Lety (spočítané jednou, krok 0,02 s) ----------
let flc = null;
function FL() {
  if (flc) return flc;
  const DT = 0.02;
  // Orientace: dopředu = rychlost vůči vzduchu, nahoru = směr vztlaku (a + g) kolmo k ní. Náklon i let na zádech vyjdou sami.
  const orient = (rows) => {
    const N = rows.length;
    const vg = rows.map((r, i) => { const i0 = Math.max(0, i - 1), i1 = Math.min(N - 1, i + 1); return mul(sub(rows[i1].p, rows[i0].p), 1 / ((i1 - i0) * DT)); });
    const K = 8;
    const ac = vg.map((v, i) => { const i0 = Math.max(0, i - K), i1 = Math.min(N - 1, i + K); return mul(sub(vg[i1], vg[i0]), 1 / ((i1 - i0) * DT)); });
    let pf = [0, 1, 0];
    rows.forEach((r, i) => {
      const g = r.p[2] < 0.05;
      let f = g ? [vg[i][0], vg[i][1], 0] : sub(vg[i], r.air);
      f = len(f) < 0.4 ? pf : nrm(f); pf = f;
      let u = [0, 0, 1];
      if (!g) { const L = add(ac[i], [0, 0, G]); u = sub(L, mul(f, dot(L, f))); u = len(u) < 1e-3 ? [0, 0, 1] : nrm(u); }
      r.f = f; r.u0 = u;
    });
    const S = 14;
    rows.forEach((r, i) => {
      let s = [0, 0, 0];
      for (let j = i - S; j <= i + S; j++) s = add(s, rows[Math.max(0, Math.min(N - 1, j))].u0);
      r.u = nrm(sub(s, mul(r.f, dot(s, r.f))));
    });
    return rows;
  };
  const resample = (pts, air) => {
    const out = [], T = pts[pts.length - 1][0];
    let j = 0;
    for (let t = 0; t <= T; t += DT) {
      while (j < pts.length - 2 && pts[j + 1][0] < t) j++;
      const a = pts[j], b = pts[j + 1], u = b[0] > a[0] ? (t - a[0]) / (b[0] - a[0]) : 0;
      const p = [lerp(a[1], b[1], u), lerp(a[2], b[2], u), lerp(a[3], b[3], u)];
      out.push({ t, p, air: air(p, t) });
    }
    return out;
  };

  // Termika: větroň 11 m/s, vlastní klesání 0,7 m/s; v prstenci klesá rychleji, v proudu se pozvolna
  // stočí do kruhů (0,55 R) a pilot kruhy postupně vystřeďuje.
  const th = [];
  {
    const v = 11; let z = 96; const a0 = thAx(z), dir = 0.62;
    let x = a0[0] + 112 * Math.cos(dir), n = a0[1] + 112 * Math.sin(dir), hd = dir + Math.PI, mode = 0, tt = 0;
    for (let i = 0; i <= 3300; i++) {
      const c = thAx(z), r = Math.hypot(x - c[0], n - c[1]), R = thR(z);
      const wz = thW(r, z);
      th.push({ t: i * DT, p: [x, n, z], air: [0, 0, wz] });
      let om = 0, dx = 0, dn = 0;
      if (mode === 0) {
        // míří tečně ke kruhu kolem osy (osa po levé ruce), aby levá zatáčka vyšla kolem jádra
        const ux = (c[0] - x) / r, un = (c[1] - n) / r, Rc0 = 0.55 * R;
        let d = Math.atan2(c[1] - Rc0 * ux - n, c[0] + Rc0 * un - x) - hd;
        while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
        hd += cl(d, -0.2 * DT, 0.2 * DT);
        const along = (c[0] - x) * Math.cos(hd) + (c[1] - n) * Math.sin(hd);
        if (along < 0.5 * v * 8) { mode = 1; tt = 0; }
      } else {
        // náklon přidává pozvolna (≈ 8 s), vystřeďovat začne až v ustáleném kruhu a jen pomalu
        tt += DT; const Rc = 0.55 * R; om = sm(tt / 8) * v / Rc; hd += om * DT;
        if (om > 0.05) {
          const g = 0.5 * sm((tt - 3) / 6), ccx = x - Math.sin(hd) * v / om, ccn = n + Math.cos(hd) * v / om;
          let ex = g * (c[0] - ccx), en = g * (c[1] - ccn); const ev = Math.hypot(ex, en); if (ev > 1.2) { ex *= 1.2 / ev; en *= 1.2 / ev; }
          dx = ex * DT; dn = en * DT;
        }
      }
      const bank = Math.atan(v * om / G);
      z += (-0.7 / Math.pow(Math.cos(bank), 1.5) + wz) * DT;
      x += v * Math.cos(hd) * DT + dx; n += v * Math.sin(hd) * DT + dn;
    }
    orient(th);
  }

  // Přemet: motorový model, nálet 34 m/s, poloměr 30 m; rychlost z energie (motor kryje 30 % ztráty).
  // Smyčka je kruh vůči vzduchu; vítr ji vůči zemi protáhne po větru.
  let loop;
  {
    const v0 = 34, R = 30, k = 0.7, zb = 46, L1 = 100, L3 = 95, ds = 0.2, C = 2 * Math.PI * R;
    const vz = (z) => Math.sqrt(Math.max(60, v0 * v0 - 2 * G * k * (z - zb)));
    const pts = []; let t = 0;
    for (let s = 0; s <= L1 + C + L3; s += ds) {
      let n, z;
      if (s < L1) { n = s; z = zb; } else if (s < L1 + C) { const a = (s - L1) / R; n = L1 + R * Math.sin(a); z = zb + R * (1 - Math.cos(a)); } else { n = L1 + s - L1 - C; z = zb; }
      pts.push([t, 70 + WV[0] * t, n + WV[1] * t, z]); t += ds / vz(z);
    }
    let sN = 0, c = 0; pts.forEach((q, i) => { const s = i * ds; if (s > L1 && s < L1 + C) { sN += q[2]; c++; } });
    const off = 8 - sN / c; pts.forEach((q) => { q[2] += off; });
    loop = orient(resample(pts, () => WV));
  }

  // Okruh: vzlet proti větru (k severu), pravotočivý okruh 85 m východně od osy (strana od diváků),
  // přistání proti větru. Rychlost vůči zemi = vzdušná ± vítr; v bočních úsecích model nabírá snos.
  let circ;
  {
    const xc = 7.25, segs = [];
    const line = (a, b) => segs.push({ k: 'l', a, b, L: Math.hypot(b[0] - a[0], b[1] - a[1]) });
    const arc = (c, r, a0, a1) => segs.push({ k: 'a', c, r, a0, a1, L: Math.abs(a1 - a0) * r });
    line([xc, -100], [xc, 110]);
    arc([xc + 30, 110], 30, Math.PI, Math.PI / 2);
    line([xc + 30, 140], [xc + 55, 140]);
    arc([xc + 55, 110], 30, Math.PI / 2, 0);
    line([xc + 85, 110], [xc + 85, -170]);
    arc([xc + 55, -170], 30, 0, -Math.PI / 2);
    line([xc + 55, -200], [xc + 30, -200]);
    arc([xc + 30, -170], 30, -Math.PI / 2, -Math.PI);
    line([xc, -170], [xc, -38]);
    const acc = []; let tot = 0; segs.forEach((s) => { acc.push(tot); tot += s.L; });
    const at = (s) => {
      let i = segs.length - 1; while (i > 0 && acc[i] > s) i--;
      const g = segs[i], u = cl((s - acc[i]) / g.L);
      if (g.k === 'l') return { p: [lerp(g.a[0], g.b[0], u), lerp(g.a[1], g.b[1], u)], d: nrm([g.b[0] - g.a[0], g.b[1] - g.a[1], 0]) };
      const a = lerp(g.a0, g.a1, u), sg = Math.sign(g.a1 - g.a0);
      return { p: [g.c[0] + g.r * Math.cos(a), g.c[1] + g.r * Math.sin(a)], d: [-Math.sin(a) * sg, Math.cos(a) * sg, 0] };
    };
    const sLift = 50, sTd = tot - 50, sClimbEnd = 225, sBase = acc[5], sFinal = acc[7];
    const zAt = (s) => {
      if (s <= sLift || s >= sTd) return 0;
      if (s < sClimbEnd) return 30 * sm((s - sLift) / (sClimbEnd - sLift));
      if (s < sBase) return 30;
      if (s < sFinal) return lerp(30, 19, sm((s - sBase) / (sFinal - sBase)));
      return 19 * (1 - sm((s - sFinal) / (sTd - sFinal)));
    };
    const vaAt = (s) => {
      if (s < sClimbEnd) return lerp(18, 20, cl((s - sLift) / 120));
      if (s < sBase) return 20;
      if (s < sFinal) return lerp(20, 16.5, (s - sBase) / (sFinal - sBase));
      return lerp(16.5, 14, cl((s - sFinal) / (sTd - sFinal)));
    };
    const gsTd = 14 + WV[1], brake = gsTd * gsTd / (2 * (tot - sTd));
    const pts = []; let t = 0;
    for (let s = 0; s <= tot; s += 0.25) {
      const q = at(s), z = zAt(s);
      let gs;
      if (s < sLift) gs = Math.max(0.6, Math.sqrt(2 * 1.96 * s));
      else if (s > sTd) gs = Math.max(0.6, Math.sqrt(Math.max(0, gsTd * gsTd - 2 * brake * (s - sTd))));
      else { const va = vaAt(s), dw = WV[0] * q.d[0] + WV[1] * q.d[1]; gs = dw + Math.sqrt(va * va - WIND * WIND + dw * dw); }
      pts.push([t, q.p[0], q.p[1], z]); t += 0.25 / gs;
    }
    circ = orient(resample(pts, (p) => (p[2] < 0.05 ? [0, 0, 0] : WV)));
  }
  const dur = (r) => r[r.length - 1].t;
  flc = { th, loop, circ, loopDur: dur(loop), circDur: dur(circ) };
  return flc;
}

// Poloha a orientace v čase tau (reálné sekundy) z tabulky.
function pose(rows, tau) {
  const N = rows.length, x = cl(tau / 0.02, 0, N - 1.001), i = Math.floor(x), u = x - i, a = rows[i], b = rows[i + 1];
  const p = [lerp(a.p[0], b.p[0], u), lerp(a.p[1], b.p[1], u), lerp(a.p[2], b.p[2], u)];
  const f = nrm([lerp(a.f[0], b.f[0], u), lerp(a.f[1], b.f[1], u), lerp(a.f[2], b.f[2], u)]);
  let up = [lerp(a.u[0], b.u[0], u), lerp(a.u[1], b.u[1], u), lerp(a.u[2], b.u[2], u)];
  up = nrm(sub(up, mul(f, dot(up, f))));
  return { p: toP(p), F: toD(f), U: toD(up), R: toD(crs(f, up)) };
}

// ---------- Časová osa (s) ----------
let tlc = null;
function TL() {
  if (tlc) return tlc;
  const F = FL();
  const H = 2.2, TI = 3.4, th0 = H + TI, gl0 = th0 + 0.5, th1 = th0 + 17.6;
  const ak0 = th1, ak1 = ak0 + F.loopDur;
  const ok0 = ak1 + 0.2, okRun = ok0 + 1.3, ok1 = okRun + F.circDur / 2.6 + 1.4;
  const bk0 = ok1, bk1 = bk0 + 3.2, end = bk1 + 0.4;
  tlc = { H, TI, th0, gl0, th1, ak0, ak1, ok0, okRun, ok1, bk0, bk1, end };
  return tlc;
}
function m3d(t) {
  const L = TL();
  if (t < L.H) return 0;
  if (t < L.th0) return (t - L.H) / L.TI;
  if (t < L.bk0) return 1;
  if (t < L.bk1) return 1 - (t - L.bk0) / (L.bk1 - L.bk0);
  return 0;
}

// ---------- Kamera ----------
const CAMS = {
  D2: { tx: 170, ty: 400, tz: 0, psi: 0, phi: Math.PI / 2, sc: 1, D: 1700, cx: 170, cy: 400 },
  T: { tx: 256, ty: 320, tz: 170, psi: -0.22, phi: 0.55, sc: 0.95, D: 1700, cx: 170, cy: 400 },
  A: { tx: 343, ty: 260, tz: 130, psi: -1.25, phi: 0.3, sc: 1.1, D: 1700, cx: 170, cy: 380 },
  O: { tx: 284, ty: 330, tz: 10, psi: -0.2, phi: 0.85, sc: 0.88, D: 1700, cx: 170, cy: 400 },
};
// Rám scény podle místa na stránce (nastavuje fit v uvod): posun středu 3D pohledu a mírné přiblížení.
const VIEW = { dx: 0, s: 1 };
function camAt(t) {
  const L = TL();
  const c3 = mixCam(mixCam(CAMS.T, CAMS.A, ez((t - (L.ak0 - 1.4)) / 2.4)), CAMS.O, ez((t - (L.ok0 - 1.0)) / 2.2));
  c3.cx += VIEW.dx; c3.sc *= VIEW.s;
  return mixCam(CAMS.D2, c3, ez(m3d(t)));
}
// Perspektiva; při φ = 90° je obraz přesně plánek 1 : 1.
function proj(c) {
  const sp = Math.sin(c.psi), cp = Math.cos(c.psi), sf = Math.sin(c.phi), cf = Math.cos(c.phi);
  const b = [sp, cp, 0], r = [cp, -sp, 0], u = [-sf * b[0], -sf * b[1], cf], f = [-cf * b[0], -cf * b[1], -sf];
  const C = [c.tx + c.D * cf * b[0], c.ty + c.D * cf * b[1], c.tz + c.D * sf], Fo = c.D * c.sc;
  const P = (X, Y, Z) => {
    const dx = X - C[0], dy = Y - C[1], dz = Z - C[2], zc = dx * f[0] + dy * f[1] + dz * f[2], k = Fo / zc;
    return [c.cx + k * (dx * r[0] + dy * r[1] + dz * r[2]), c.cy - k * (dx * u[0] + dy * u[1] + dz * u[2]), k, zc];
  };
  P.C = C;
  return P;
}

// ---------- Plánek na zemi (z = 0) ----------
function ground(P, m) {
  const pth = (pts) => 'M' + pts.map((q) => { const s = P(q[0], q[1], 0); return f1(s[0]) + ' ' + f1(s[1]); }).join('L') + 'Z';
  const R = (x0, y0, x1, y1) => pth([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  const kk = (x, y) => P(x, y, 0)[2];
  const out = [], txt = [];
  const it = (d, o) => out.push(Object.assign({ d, f: 'none' }, o));
  const kota = 1 - sm(m * 2.2);
  [142.5, 145.5].forEach((x) => it(pth([[x, 0], [x, 800]]).slice(0, -1), { s: 'rgba(242,244,238,.55)', w: f1(Math.max(0.6, kk(x, 400))) }));
  for (let y = 415; y > 190; y -= 10) it(R(134, Math.max(190, y - 6), 139, y), { f: '#BFD3C4', o: 0.8 });
  it(R(103, 208, 130, 400), { f: 'url(#uv-hatch)', s: '#F2F4EE', w: f1(2 * kk(116, 304)) });
  it(R(103, 535, 133, 795), { f: 'url(#uv-hatch)', s: '#F2F4EE', w: f1(2 * kk(118, 665)) });
  it(R(151.5, 21.5, 254.5, 520.5), { f: '#17512F', s: '#F2F4EE', w: f1(3 * kk(203, 271)) });
  for (let y = 519; y > 23; y -= 56) it(R(153, Math.max(23, y - 28), 253, y), { f: '#FFFFFF', o: 0.05 });
  const kn = kk(167, 233), ks = kk(165, 230);
  it(R(153.75, 33.75, 180.25, 432.25), { s: '#E5372B', w: f1(1.5 * kn), da: f1(1.5 * kn) + ' ' + f1(2.5 * kn) });
  it(R(157, 38, 174, 422), { f: 'rgba(255,214,10,.16)', s: '#FFD60A', w: f1(2 * ks), da: f1(6 * ks) + ' ' + f1(5 * ks) });
  [31, 483].forEach((y) => { for (let x = 189; x < 245; x += 14) it(R(x, y, x + 7, y + 28), { f: '#F2F4EE' }); });
  for (let y = 465; y > 77; y -= 60) it(R(216, Math.max(77, y - 30), 219, y), { f: '#F2F4EE' });
  it(R(121, 179, 130, 183), { f: '#F2F4EE' });
  if (kota > 0.01) {
    const ln = (a, b) => it(pth([a, b]).slice(0, -1), { s: '#BFD3C4', w: f1(2 * kk(a[0], a[1])), o: f2(kota) });
    ln([274, 21], [288, 21]); ln([274, 521], [288, 521]); ln([281, 20], [281, 522]);
    ln([151, 534], [151, 546]); ln([255, 534], [255, 546]); ln([150, 540], [256, 540]);
  }
  // popisky ležící na zemi: afinní obraz lokálních os
  const lab = (x, y, t, sb, st, o, rot) => {
    const a = P(x, y, 0), e = P(x + 1, y, 0), s = P(x, y + 1, 0);
    let ex = [e[0] - a[0], e[1] - a[1]], sy = [s[0] - a[0], s[1] - a[1]];
    if (rot) { const tmp = ex; ex = sy; sy = [-tmp[0], -tmp[1]]; }
    txt.push({ m: 'matrix(' + [ex[0], ex[1], sy[0], sy[1], a[0], a[1]].map((v) => Math.round(v * 1000) / 1000).join(' ') + ')', t, sb, st, o: f2(o) });
  };
  const pst = ["'Barlow Condensed', 'Arial Narrow', sans-serif", 20, 800, 0];
  lab(115.5, 304, 'P', '1', pst, 1);
  lab(117, 665, 'P', '2', pst, 1);
  if (kota > 0.01) {
    const mst = ["'JetBrains Mono', ui-monospace, monospace", 15, 400, 1.5];
    lab(307.6, 271, '252 m', '', mst, kota, true);
    lab(203, 562, '50 m', '', mst, kota);
  }
  return { gnd: out, txt };
}

// Tvary modelů v jednotkách rozpětí (x dopředu, y doprava, z nahoru).
const GLIDER = {
  K: 38, prop: false,
  w: [[[0.1, 0.03, 0], [0.07, 1.1, 0.08], [0.04, 1.2, 0.09], [-0.02, 1.2, 0.09], [-0.08, 0.03, 0]], [[0.1, -0.03, 0], [0.07, -1.1, 0.08], [0.04, -1.2, 0.09], [-0.02, -1.2, 0.09], [-0.08, -0.03, 0]]],
  b: [[0.4, 0, 0], [0.26, 0.04, 0], [-0.1, 0.028, 0], [-0.62, 0.01, 0], [-0.62, -0.01, 0], [-0.1, -0.028, 0], [0.26, -0.04, 0]],
  s: [[0.4, 0, 0], [0.22, 0, 0.055], [-0.1, 0, 0.04], [-0.6, 0, 0.012], [-0.6, 0, -0.012], [-0.05, 0, -0.035], [0.26, 0, -0.035]],
  h: [[-0.5, 0, 0.17], [-0.54, 0.2, 0.17], [-0.61, 0.2, 0.17], [-0.63, 0, 0.17], [-0.61, -0.2, 0.17], [-0.54, -0.2, 0.17]],
  v: [[-0.48, 0, 0.02], [-0.55, 0, 0.18], [-0.63, 0, 0.18], [-0.62, 0, 0.0]],
};
const MOTOR = {
  K: 40, prop: true,
  w: [[[0.16, 0.05, 0], [0.12, 0.52, 0.025], [-0.07, 0.52, 0.025], [-0.1, 0.05, 0]], [[0.16, -0.05, 0], [0.12, -0.52, 0.025], [-0.07, -0.52, 0.025], [-0.1, -0.05, 0]]],
  b: [[0.5, 0, 0], [0.42, 0.07, 0], [0.05, 0.075, 0], [-0.46, 0.02, 0], [-0.46, -0.02, 0], [0.05, -0.075, 0], [0.42, -0.07, 0]],
  s: [[0.5, 0, 0], [0.38, 0, 0.07], [0.1, 0, 0.09], [-0.1, 0, 0.05], [-0.46, 0, 0.02], [-0.46, 0, -0.02], [0.05, 0, -0.07], [0.42, 0, -0.06]],
  h: [[-0.3, 0.02, 0.01], [-0.34, 0.22, 0.01], [-0.45, 0.22, 0.01], [-0.46, 0.02, 0.01], [-0.46, -0.02, 0.01], [-0.45, -0.22, 0.01], [-0.34, -0.22, 0.01], [-0.3, -0.02, 0.01]],
  v: [[-0.3, 0, 0.03], [-0.42, 0, 0.2], [-0.48, 0, 0.2], [-0.47, 0, 0.0]],
};
const PUFFS = [[0, 0, 12, 17], [-17, 5, 9, 13], [16, -4, 9, 14], [-6, -14, 8, 11], [9, 13, 10, 12], [-2, 2, 25, 14], [-14, -3, 20, 11], [12, 4, 21, 12], [3, -7, 33, 10], [24, 6, 6, 9], [-25, -6, 6, 9]];

// ---------- Jeden snímek: z času, kamery a míry 3D spočítá, co se kreslí ----------
let gk = '', gc = null;
function frame(t, cam, m) {
  const L = TL(), F = FL(), P = proj(cam);
  const key = Object.keys(cam).map((k) => Math.round(cam[k] * 1e4)).join(',') + '|' + Math.round(m * 1e4);
  const newGround = key !== gk;
  if (newGround) { gk = key; gc = ground(P, m); }
  const pt = (q) => { const s = P(q[0], q[1], q[2]); return f1(s[0]) + ' ' + f1(s[1]); };

  // stožár se zvedne z plánku do svislé polohy, rukáv se stočí po větru a vlaje
  const al = ez(m) * Math.PI / 2, base = [125.5, 181, 0], top = [125.5, 181 - 52 * Math.cos(al), 52 * Math.sin(al)];
  const obj = [{ d: 'M' + pt(base) + 'L' + pt(top), f: 'none', s: '#F2F4EE', w: f1(3 * P(base[0], base[1], 0)[2]) }];
  {
    const ph = Math.sin(t * 2 * Math.PI / 3.6), mm = ez(m);
    const beta = Math.PI - mm * 2.36 + (7.5 * Math.PI / 180) * ph * (1 - 0.4 * mm), Ls = 48 * (0.99 + 0.05 * ph);
    const d = [Math.cos(beta), Math.sin(beta), -0.12 * mm], pr = [-Math.sin(beta), Math.cos(beta), 0];
    const wv = nrm([pr[0] * (1 - mm), pr[1] * (1 - mm), mm]);
    const o = sub(top, mul([0, -Math.cos(al), Math.sin(al)], 7));
    const at = (u, h) => add(add(o, mul(d, Ls * u)), mul(wv, h * 9 * (1 - 0.56 * u)));
    for (let j = 0; j < 5; j++) {
      const u0 = j / 5, u1 = (j + 1) / 5;
      obj.push({ d: 'M' + [at(u0, 1), at(u1, 1), at(u1, -1), at(u0, -1)].map(pt).join('L') + 'Z', f: j % 2 ? '#F2F4EE' : '#E5372B', s: 'none' });
    }
  }

  // termika: tmavší pole, záře u země, sloupec, stoupající ^ a klesající v vzduch
  const thOp = sm((t - L.th0 + 0.2) / 1.8) * (1 - sm((t - (L.th1 - 3.2)) / 2.4));
  const th = { op: f2(thOp), field: '', heat: '', col: '', rise: '', sink: '' };
  const thT = Math.max(0, t - L.th0);
  if (thOp > 0.005) {
    const axP = (z) => { const a = thAx(z); return toP([a[0], a[1], z]); };
    const b0 = axP(0);
    const ring = (c, r, n) => { const q = []; for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI; q.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a), 0]); } return 'M' + q.map(pt).join('L') + 'Z'; };
    const fr = 0.21, fw = 64, fh = 46;
    th.field = 'M' + [[-1, -1], [1, -1], [1, 1], [-1, 1]].map((q) => { const x = q[0] * fw, y = q[1] * fh; return pt([b0[0] + x * Math.cos(fr) - y * Math.sin(fr), b0[1] + x * Math.sin(fr) + y * Math.cos(fr), 0]); }).join('L') + 'Z';
    th.heat = ring(b0, 2 * thR(0) * (1.05 + 0.06 * Math.sin(t * 2.2)), 18);
    const N = 12, cs = [];
    for (let i = 0; i <= N; i++) { const z = TH.zcb * i / N, a = axP(z); cs.push(P(a[0], a[1], a[2]).concat([2 * thR(z)])); }
    const Lp = [], Rp = [];
    cs.forEach((c, i) => {
      const a = cs[Math.max(0, i - 1)], b = cs[Math.min(N, i + 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const rr = c[4] * c[2] * 0.72;
      Lp.push(f1(c[0] - dy * rr) + ' ' + f1(c[1] + dx * rr)); Rp.push(f1(c[0] + dy * rr) + ' ' + f1(c[1] - dx * rr));
    });
    th.col = 'M' + Lp.join('L') + 'L' + Rp.reverse().join('L') + 'Z';
    // stoupání podle místní rychlosti proudu × 3 (stejné zrychlení jako let)
    for (let i = 0; i < 13; i++) {
      const rf = 0.68 * Math.sqrt(hash(i)), w = TH.w0 * (1 - rf * rf), fr2 = (thT * 3 * w / TH.zcb + hash(i + 40)) % 1;
      const z = fr2 * TH.zcb * 0.94, a = hash(i + 80) * 6.283 + thT * 0.25, ax = thAx(z), R0 = thR(z) * rf;
      const pp = toP([ax[0] + R0 * Math.cos(a), ax[1] + R0 * Math.sin(a), z]), s = P(pp[0], pp[1], pp[2]);
      const g = Math.pow(Math.sin(Math.PI * fr2), 0.8), hw = 5.2 * s[2] * g, hh = 3.4 * s[2] * g;
      if (g > 0.05) th.rise += 'M' + f1(s[0] - hw) + ' ' + f1(s[1] + hh) + 'L' + f1(s[0]) + ' ' + f1(s[1] - hh) + 'L' + f1(s[0] + hw) + ' ' + f1(s[1] + hh);
    }
    for (let i = 0; i < 6; i++) {
      const fr2 = 1 - ((thT * 3 * 1.1 / TH.zcb + i / 6 + 0.05) % 1), z = 20 + fr2 * (TH.zcb - 40), a = i / 6 * 6.283 + 0.5, ax = thAx(z), R0 = thR(z) * 1.35;
      const pp = toP([ax[0] + R0 * Math.cos(a), ax[1] + R0 * Math.sin(a), z]), s = P(pp[0], pp[1], pp[2]);
      const g = Math.pow(Math.sin(Math.PI * fr2), 0.8), hw = 4.2 * s[2] * g, hh = 2.8 * s[2] * g;
      if (g > 0.05) th.sink += 'M' + f1(s[0] - hw) + ' ' + f1(s[1] - hh) + 'L' + f1(s[0]) + ' ' + f1(s[1] + hh) + 'L' + f1(s[0] + hw) + ' ' + f1(s[1] - hh);
    }
  }

  // kupovitý mrak: vyroste nad proudem, po vystoupání se rozplyne
  const cl0 = L.th0 + 0.6, cd0 = L.th1 - 3.4;
  const cOp = sm((t - cl0) / 0.8) * (1 - sm((t - cd0) / 2.6));
  const cld = { op: f2(cOp), puffs: [] };
  if (cOp > 0.005) {
    const ax = thAx(TH.zcb + 6), dis = sm((t - cd0) / 2.6);
    cld.puffs = PUFFS.map((q, i) => {
      const g = sm((t - cl0 - i * 0.22) / 1.5) * (1 - 0.35 * dis) * (1 - dis * sm((dis * 1.6) - i / PUFFS.length * 0.6));
      const p = toP([ax[0] + q[0], ax[1] + q[1], TH.zcb + 6 + q[2] + dis * 6]), s = P(p[0], p[1], p[2]);
      return { s, r: 2 * q[3] * s[2] * g };
    }).filter((q) => q.r > 0.3).sort((a, b) => b.s[3] - a.s[3])
      .map((q) => ({ x: f1(q.s[0]), y: f1(q.s[1]), r: f1(q.r), lx: f1(q.s[0] - q.r * 0.1), ly: f1(q.s[1] - q.r * 0.16), lr: f1(q.r * 0.86) }));
  }

  // model: větroň v termice, motorový model v akrobacii a okruhu
  let rows = null, tau = 0, op = 0, M = GLIDER, trailS = 0;
  if (t >= L.gl0 && t < L.th1) { rows = F.th; tau = (t - L.gl0) * 3; op = sm((t - L.gl0) / 0.9) * (1 - sm((t - (L.th1 - 1.5)) / 1.2)); trailS = 7; }
  else if (t >= L.ak0 && t < L.ak1) { rows = F.loop; tau = t - L.ak0; op = sm(tau / 0.7) * (1 - sm((tau - (F.loopDur - 0.9)) / 0.7)); M = MOTOR; trailS = 4.2; }
  else if (t >= L.ok0 && t < L.ok1) { rows = F.circ; tau = Math.max(0, (t - L.okRun) * 2.6); op = sm((t - L.ok0) / 0.6) * (1 - sm((t - (L.ok1 - 0.9)) / 0.6)); M = MOTOR; trailS = 14; }
  const pl = { op: 0, parts: [] }, sh = { d: '', o: 0 }, trail = [];
  if (rows && op > 0.005) {
    const ps = pose(rows, tau), Kg = M.K, lift = rows === F.circ ? 2.2 : 0;
    const W3 = (q) => [ps.p[0] + Kg * (q[0] * ps.F[0] + q[1] * ps.R[0] + q[2] * ps.U[0]), ps.p[1] + Kg * (q[0] * ps.F[1] + q[1] * ps.R[1] + q[2] * ps.U[1]), ps.p[2] + lift + Kg * (q[0] * ps.F[2] + q[1] * ps.R[2] + q[2] * ps.U[2])];
    const C = P.C, polys = [M.w[0], M.w[1], M.b, M.s, M.h, M.v];
    const parts = polys.map((pg, j) => {
      const w = pg.map(W3), sc = w.map((q) => P(q[0], q[1], q[2]));
      let nn = nrm(crs(sub(w[1], w[0]), sub(w[2], w[0])));
      if (dot(nn, sub(C, w[0])) < 0) nn = mul(nn, -1);
      const k = 0.5 + 0.5 * cl(dot(nn, SUN));
      const col = 'rgb(' + Math.round(lerp(150, 255, k)) + ',' + Math.round(lerp(118, 226, k)) + ',' + Math.round(lerp(0, 60, k)) + ')';
      return { d: 'M' + sc.map((s) => f1(s[0]) + ' ' + f1(s[1])).join('L') + 'Z', f: col, fo: 1, s: 'rgba(4,23,12,.45)', z: sc.reduce((a, s) => a + s[3], 0) / sc.length - (j === 3 ? 0.4 : 0) };
    });
    if (M.prop) {
      const q = []; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; q.push([0.53, 0.13 * Math.cos(a), 0.13 * Math.sin(a)]); }
      const sc = q.map(W3).map((w) => P(w[0], w[1], w[2]));
      parts.push({ d: 'M' + sc.map((s) => f1(s[0]) + ' ' + f1(s[1])).join('L') + 'Z', f: '#F2F4EE', fo: 0.42, s: 'none', z: sc.reduce((a, s) => a + s[3], 0) / sc.length });
    }
    parts.sort((a, b) => b.z - a.z);
    pl.parts = parts; pl.op = f2(op);
    // stín na zemi ve směru od slunce, s výškou slábne
    const shd = (q) => { const w = W3(q); return pt([w[0] - SUN[0] / SUN[2] * w[2], w[1] - SUN[1] / SUN[2] * w[2], 0]); };
    sh.d = [M.w[0], M.w[1], M.b, M.h].map((pg) => 'M' + pg.map(shd).join('L') + 'Z').join('');
    sh.o = f2(op * 0.5 * cl(1 - (ps.p[2] + lift) / 150));
    // slábnoucí stopa za modelem (vzorek každých 0,1 s skutečného letu)
    const n = 6, pts = [];
    const fac = rows === F.th ? 3 : rows === F.circ ? 2.6 : 1, cnt = Math.min(320, Math.round(trailS * fac / 0.1));
    for (let i = cnt; i >= 1; i--) { const tt = tau - i * 0.1; if (tt >= 0) pts.push(toP(rows[Math.min(rows.length - 1, Math.round(tt / 0.02))].p)); }
    pts.push(ps.p);
    for (let s = 0; s < n; s++) {
      const a = Math.floor(s * pts.length / n), b = Math.min(pts.length - 1, Math.floor((s + 1) * pts.length / n));
      if (b > a) trail.push({ d: 'M' + pts.slice(a, b + 1).map((q) => pt([q[0], q[1], q[2] + lift])).join(' '), o: f2(op * 0.5 * (s + 1) / n) });
    }
  }

  // vítr: krátké čárky unášené po větru (akrobacie a okruh)
  const wOp = sm((t - L.ak0 + 0.4) / 1.2) * (1 - sm((t - (L.ok1 - 1.0)) / 1.0));
  const wind = { d: '', o: f2(wOp) };
  if (wOp > 0.005) {
    const ok = sm((t - (L.ok0 - 1.0)) / 2.2), dir = nrm(toD(WV)), sp = 26, Lw = 26;
    const box = (u) => [lerp(260, 170, ok) + u[0] * lerp(170, 250, ok), lerp(150, 20, ok) + u[1] * lerp(260, 640, ok), lerp(70, 40, ok) + u[2] * lerp(150, 50, ok)];
    for (let i = 0; i < 9; i++) {
      const per = 3.2 + hash(i + 7) * 1.6, ph = ((t + hash(i + 3) * per) % per) / per;
      const b = box([hash(i + 11), hash(i + 21), hash(i + 31)]), g = Math.sin(Math.PI * ph);
      const a = add(b, mul(dir, (ph - 0.5) * sp * per)), e = add(a, mul(dir, Lw * (0.4 + 0.6 * g)));
      wind.d += 'M' + pt(a) + 'L' + pt(e);
    }
  }

  const fe = 0.07 * sm(m * 1.5);
  return {
    ground: newGround ? gc : null, obj, th, cld, pl, sh, trail, wind,
    fe: { o: f2(1 - sm(m * 3)), a: f2(fe), b: f2(1 - fe), c: f2(fe * 0.6), d: f2(1 - fe * 0.6) },
  };
}

// ---------- Kreslení do SVG v Hero.astro ----------
const NS = 'http://www.w3.org/2000/svg';
const setA = (el, o) => { for (const k in o) { const v = o[k]; if (v === undefined || v === null || v === '') el.removeAttribute(k); else el.setAttribute(k, String(v)); } };
// Udrží ve skupině tolik prvků, kolik je položek, a nastaví jim atributy.
const sync = (g, list, tag, set) => {
  const ch = g.children;
  while (ch.length < list.length) g.appendChild(document.createElementNS(NS, tag));
  while (ch.length > list.length) g.lastChild.remove();
  list.forEach((it, i) => set(ch[i], it));
};

export function uvod(area) {
  const svg = area.querySelector('[data-scene]');
  const faze = area.parentElement.querySelector('[data-faze]');
  if (!svg) return;
  const $ = (k) => svg.querySelector('[data-k="' + k + '"]');
  const el = {
    gnd: $('gnd'), txt: $('txt'), th1: $('th1'), field: $('field'), heat: $('heat'), sh: $('sh'), th2: $('th2'), col: $('col'), sink: $('sink'),
    obj: $('obj'), cl: $('cl'), rise: $('rise'), wind: $('wind'), trail: $('trail'), pl: $('pl'), slogan: $('slogan'),
    fv: [$('fv0'), $('fva'), $('fvb'), $('fv1')], fh: [$('fh0'), $('fhc'), $('fhd'), $('fh1')],
  };
  const btns = faze ? [...faze.querySelectorAll('button')] : [];
  const sl = el.slogan ? [...el.slogan.querySelectorAll('tspan')] : [];
  const bars = btns.map((b) => b.querySelector('b'));
  const html = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let t = 0, jf = null, je = 0, last = 0, raf = 0, live = false, on = -1;
  let go = window.innerWidth > 700, vis = true, lastCam = CAMS.D2, lastM = 0;

  const draw = () => {
    const L = TL();
    let m = m3d(t), cam = camAt(t);
    // po kliknutí na fázi kamera plynule přejede z místa, kde právě byla
    if (jf && je < JB) { const e = ez(je / JB); cam = mixCam(jf.cam, cam, e); m = lerp(jf.m, m, e); }
    lastCam = cam; lastM = m;
    const v = frame(t, cam, m);
    if (v.ground) {
      sync(el.gnd, v.ground.gnd, 'path', (p, q) => setA(p, { d: q.d, fill: q.f, stroke: q.s, 'stroke-width': q.w, 'stroke-dasharray': q.da, opacity: q.o }));
      sync(el.txt, v.ground.txt, 'text', (x, q) => {
        if (!x.firstChild) { x.append('', document.createElementNS(NS, 'tspan')); setA(x, { 'text-anchor': 'middle', 'dominant-baseline': 'central', fill: '#F2F4EE' }); setA(x.lastChild, { dy: 4, 'font-size': 11 }); }
        x.firstChild.nodeValue = q.t; x.lastChild.textContent = q.sb;
        setA(x, { transform: q.m, opacity: q.o, 'font-family': q.st[0], 'font-size': q.st[1], 'font-weight': q.st[2], 'letter-spacing': q.st[3] });
      });
    }
    setA(el.th1, { opacity: v.th.op }); setA(el.th2, { opacity: v.th.op });
    setA(el.field, { d: v.th.field }); setA(el.heat, { d: v.th.heat }); setA(el.col, { d: v.th.col }); setA(el.sink, { d: v.th.sink });
    setA(el.rise, { d: v.th.rise, opacity: v.th.op });
    setA(el.sh, { d: v.sh.d, opacity: v.sh.o });
    sync(el.obj, v.obj, 'path', (p, q) => setA(p, { d: q.d, fill: q.f, stroke: q.s, 'stroke-width': q.w, 'stroke-linecap': 'round' }));
    setA(el.cl, { opacity: v.cld.op });
    sync(el.cl, v.cld.puffs, 'g', (g, q) => {
      if (!g.firstChild) { g.append(document.createElementNS(NS, 'circle'), document.createElementNS(NS, 'circle')); setA(g.firstChild, { fill: '#B6C9BC' }); setA(g.lastChild, { fill: '#F2F4EE' }); }
      setA(g.firstChild, { cx: q.x, cy: q.y, r: q.r }); setA(g.lastChild, { cx: q.lx, cy: q.ly, r: q.lr });
    });
    setA(el.wind, { d: v.wind.d, opacity: v.wind.o });
    sync(el.trail, v.trail, 'path', (p, q) => setA(p, { d: q.d, opacity: q.o }));
    setA(el.pl, { opacity: v.pl.op });
    sync(el.pl, v.pl.parts, 'path', (p, q) => setA(p, { d: q.d, fill: q.f, 'fill-opacity': q.fo, stroke: q.s }));
    // měkké okraje plánku: ve 2D žádné, ve 3D se kraje rozplynou
    [v.fe.o, v.fe.a, v.fe.b, v.fe.o].forEach((x, i) => setA(el.fv[i], i === 0 || i === 3 ? { 'stop-opacity': x } : { offset: x }));
    [v.fe.o, v.fe.c, v.fe.d, v.fe.o].forEach((x, i) => setA(el.fh[i], i === 0 || i === 3 ? { 'stop-opacity': x } : { offset: x }));
    // Slogan na obloze: při naklápění do 3D se písmeno po písmenu „dopíše“, při návratu do 2D zmizí.
    if (el.slogan) {
      const u = t < L.H ? 0 : cl((t - L.H) / 1.9), op = t < L.bk0 ? 1 : 1 - sm((t - L.bk0) / (L.bk1 - L.bk0 - 0.6));
      setA(el.slogan, { opacity: f2(u > 0 ? op : 0) });
      const n = sl.length, p = u * (n + 4);
      sl.forEach((x, i) => { const o = f2(cl((p - i) / 4)); if (x._o !== o) { x._o = o; x.setAttribute('opacity', String(o)); } });
    }
    // ukazatel fáze
    const ph = [[L.th0, L.th1], [L.ak0, L.ak1], [L.ok0, L.ok1]];
    const cur = ph.findIndex((q) => t >= q[0] && t < q[1]);
    if (cur !== on) {
      on = cur;
      btns.forEach((b, i) => { b.classList.toggle('on', i === cur); if (i === cur) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    }
    bars.forEach((b, i) => { if (b) b.style.transform = 'scaleX(' + (i === cur ? f2(cl((t - ph[i][0]) / (ph[i][1] - ph[i][0]))) : 0) + ')'; });
  };

  // Scéna se ve 3D roztáhne do volného místa: na PC doleva až ke kraji textu, doprava k okraji obsahu,
  // na mobilu a tabletu na šířku sloupce. Plánek 340 × 800 zůstává na svém místě (ve 2D beze změny),
  // 3D pohled se posune do středu volného místa a mírně přiblíží. Text se nikdy nepřekryje.
  const wrap = area.closest('.wrap') || area.parentElement, copy = wrap.querySelector('.copy');
  const textRight = (root) => {
    let r = -Infinity;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), rg = document.createRange();
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (!n.nodeValue.trim()) continue;
      rg.selectNodeContents(n);
      for (const b of rg.getClientRects()) r = Math.max(r, b.right);
    }
    root.querySelectorAll('.btn').forEach((b) => { r = Math.max(r, b.getBoundingClientRect().right); });
    return r;
  };
  let fl = -1, fr = -1;
  const fit = () => {
    // skutečné zvětšení plánku (jeho zoom i zoom celé stránky na počítači): plánek má v CSS šířku 340 px
    const z = area.getBoundingClientRect().width / 340 || 1;
    const ar = area.getBoundingClientRect(), wr = wrap.getBoundingClientRect(), ws = getComputedStyle(wrap);
    let lb = wr.left + parseFloat(ws.paddingLeft);
    const rb = wr.right - parseFloat(ws.paddingRight);
    if (copy) { const cr = copy.getBoundingClientRect(); if (cr.bottom > ar.top + 40 && cr.right <= ar.left + 1) lb = Math.max(lb, textRight(copy) + 40); }
    const nl = Math.round(cl((ar.left - lb) / z, 0, 760)), nr = Math.round(cl((rb - ar.right) / z, 0, 760));
    if (nl === fl && nr === fr) return;
    fl = nl; fr = nr;
    const W = 340 + nl + nr;
    svg.setAttribute('viewBox', -nl + ' 0 ' + W + ' 800');
    svg.style.left = -nl + 'px'; svg.style.width = W + 'px';
    svg.querySelectorAll('mask, mask rect').forEach((e) => { e.setAttribute('x', String(-nl)); e.setAttribute('width', String(W)); });
    VIEW.dx = (nr - nl) / 2; VIEW.s = 1 + 0.15 * cl((W - 340) / 400);
    // slogan v levém horním rohu scény, šířka asi 38 % scény (vpravo nahoře bývá mrak a okruh)
    if (el.slogan) {
      el.slogan.removeAttribute('transform');
      const w = el.slogan.getBBox().width || 600;
      const k = cl((W * 0.38 - 16) / w, 0.24, 0.5);
      el.slogan.setAttribute('transform', 'translate(' + (-nl + 16) + ' 14) scale(' + f2(k) + ')');
    }
    if (live) draw();
  };
  fit();
  if ('ResizeObserver' in window) new ResizeObserver(fit).observe(wrap);
  if (document.fonts) document.fonts.ready.then(fit);

  // Zapne SVG scénu místo statického HTML plánku (vypadá v čase 0 stejně).
  const activate = () => { if (live) return; live = true; area.classList.add('is-3d'); fl = -1; fit(); draw(); };
  const running = () => live && go && vis && !reduce && !document.hidden && !html.classList.contains('pauza');
  const tick = (now) => {
    if (!running()) { raf = 0; return; }
    raf = requestAnimationFrame(tick);
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
    t = (t + dt) % TL().end;
    if (jf && je < JB) je += dt;
    draw();
  };
  const wake = () => { if (!raf && running()) { last = 0; raf = requestAnimationFrame(tick); } };

  // Klik na fázi: skok na její začátek, kamera přejede plynule. Bez pohybu se ukáže statický snímek fáze.
  btns.forEach((b, i) => b.addEventListener('click', () => {
    const L = TL();
    go = true;
    if (reduce) { t = [L.th0 + 10, L.ak0 + 6.6, L.ok0 + 14][i]; jf = null; activate(); draw(); return; }
    jf = live && !html.classList.contains('pauza') ? { cam: lastCam, m: lastM } : null; je = 0;
    t = [L.th0, L.ak0, L.ok0][i];
    activate(); draw(); wake();
  }));
  if (faze) faze.hidden = false;
  if (reduce) return;

  // Desktop: start hned. Mobil: až když plánek vjede do obrazovky. Mimo obrazovku stojí.
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => {
      const e = es[es.length - 1];
      vis = e.isIntersecting;
      if (!go && e.intersectionRatio >= 0.25) {
        go = true;
        // Spuštěno až po doscrollování (mobil): bez úvodní pauzy ve 2D, plánek se rovnou začne naklápět.
        if (t < 2) { t = 2; jf = null; }
      }
      wake();
    }, { threshold: [0, 0.25] }).observe(area);
  } else go = true;
  document.addEventListener('visibilitychange', wake);
  new MutationObserver(wake).observe(html, { attributes: true, attributeFilter: ['class'] });
  // Lety se spočítají, až má prohlížeč volno, ať nezdržují načtení stránky.
  const start = () => { FL(); activate(); wake(); };
  if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 1200 }); else setTimeout(start, 200);
}
