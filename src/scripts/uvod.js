// Úvodní animace plánku letiště (Hero.astro): 2D plánek se naklopí do prostoru, vyroste z něj letiště
// a ve smyčce ukáže Termika → Akrobacie → Okruh, pak se zase složí do plánku. Kreslí se do <canvas>.
//
//   uvod/mat.js      vektory a prolínání
//   uvod/lety.js     fyzika letů (dráhy, náklony, výchylky kormidel)
//   uvod/modely.js   3D modely letadel a jejich stínování
//   uvod/kamera.js   časová osa a kamera
//   uvod/letiste.js  plánek na zemi, auta, lidé, síť, stožár s rukávem
//   uvod/scena.js    jeden snímek v libovolném čase
//
// Statický HTML plánek v Hero.astro zůstává pro verzi bez JS a pro prefers-reduced-motion.
import { cl, ez, lerp } from './uvod/mat.js';
import { lety } from './uvod/lety.js';
import { casy, kamera, KLID, mira, mixKam, PLAN } from './uvod/kamera.js';
import { kresliScenu } from './uvod/scena.js';

const PRELET = 1.4; // jak dlouho kamera přejíždí po kliknutí na ukázku (s)

export function uvod(area) {
  const platno = area.querySelector('[data-scene]');
  const g = platno && platno.getContext('2d');
  if (!g) return;
  const faze = area.parentElement.querySelector('[data-faze]');
  const btns = faze ? [...faze.querySelectorAll('button')] : [];
  const bars = btns.map((b) => b.querySelector('b'));
  const html = document.documentElement;
  const klid = window.matchMedia('(prefers-reduced-motion: reduce)');
  // Hodnota se pamatuje: kdyby se klid.matches četlo v každém snímku, Chrome by událost change zahodil.
  let bezPohybu = klid.matches;
  const pauza = () => bezPohybu || html.classList.contains('pauza');

  let t = 0, tv = 0, skok = null, od = 0, last = 0, raf = 0, live = false, on = -1;
  let go = false, vis = true, lastKam = PLAN, lastM = 0;
  let vlevo = 0, W = 340, meritko = 1, zoom = 1, kvalita = 2, vedle = false; // rozměry plátna v jednotkách plánku
  const okno = { dx: 0, s: 1 };
  const mys = { x: 0, y: 0, cx: 0, cy: 0 };
  let otisk = null; // obraz před skokem na jinou ukázku, chvíli dožívá přes novou scénu

  const ukaz = (cur, podil = 0) => {
    if (cur !== on) {
      on = cur;
      btns.forEach((b, i) => { b.classList.toggle('on', i === cur); if (i === cur) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    }
    bars.forEach((b, i) => { if (b) b.style.transform = `scaleX(${i === cur ? podil.toFixed(3) : 0})`; });
  };
  const draw = () => {
    const C = casy();
    let m = mira(t), kam = kamera(t, okno);
    // po kliknutí na ukázku kamera plynule přejede z místa, kde právě byla
    if (skok && od < PRELET) { const e = ez(od / PRELET); kam = mixKam(skok.kam, kam, e); m = lerp(skok.m, m, e); }
    lastKam = kam; lastM = m;
    kam = { ...kam, psi: kam.psi + mys.x * 0.16 * m, phi: cl(kam.phi - mys.y * 0.07 * m, 0.1, Math.PI / 2) };

    g.setTransform(meritko, 0, 0, meritko, vlevo * meritko, 0);
    g.clearRect(-vlevo, 0, W, 800);
    kresliScenu(g, t, kam, m, tv, { x0: -vlevo, x1: W - vlevo, pismo: Math.max(15, 11 / zoom), jemnost: zoom });
    // měkké okraje: ve 2D žádné, ve 3D se kraje rozplynou
    const kraj = cl(m * 1.6);
    if (kraj > 0.01) {
      g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out';
      for (const [x0, y0, x1, y1] of [[-vlevo, 0, -vlevo + 70 * kraj, 0], [W - vlevo, 0, W - vlevo - 70 * kraj, 0], [0, 0, 0, 80 * kraj], [0, 800, 0, 800 - 90 * kraj]]) {
        const s = g.createLinearGradient(x0, y0, x1, y1); s.addColorStop(0, '#000'); s.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = s;
        if (x0 !== x1) g.fillRect(Math.min(x0, x1), 0, Math.abs(x1 - x0), 800); else g.fillRect(-vlevo, Math.min(y0, y1), W, Math.abs(y1 - y0));
      }
      g.globalCompositeOperation = 'source-over';
    }
    if (otisk) { const u = 1 - od / 0.4; if (u > 0) { g.globalAlpha = u; g.drawImage(otisk, -vlevo, 0, W, 800); g.globalAlpha = 1; } else otisk = null; }
    // ukazatel ukázky
    const useky = [[C.th0, C.th1], [C.ak0, C.ak1], [C.ok0, C.ok1]], cur = useky.findIndex((q) => t >= q[0] && t < q[1]);
    ukaz(cur, cur < 0 ? 0 : cl((t - useky[cur][0]) / (useky[cur][1] - useky[cur][0])));
  };

  // Plátno se roztáhne do volného místa: na PC doleva až ke kraji textu, jinak až k okrajům okna.
  // Plánek 340 × 800 zůstává na svém místě (ve 2D beze změny), 3D pohled se posune do středu volného místa.
  // Text se nikdy nepřekryje.
  const wrap = area.closest('.wrap') || area.parentElement, copy = wrap.querySelector('.copy');
  // Starší Safari a Chrome vrací rozměry prvku bez jeho CSS zoomu; tam se zoom dopočítá ze stylů.
  const zoomPrvku = (e) => { let z = 1; for (; e; e = e.parentElement) z *= parseFloat(getComputedStyle(e).zoom) || 1; return z; };
  let stare = false;
  const obrys = (e, b = e.getBoundingClientRect()) => { const k = stare ? zoomPrvku(e) : 1; return { left: b.left * k, right: b.right * k, top: b.top * k, bottom: b.bottom * k, width: b.width * k }; };
  const textRight = (root) => {
    let r = -Infinity;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), rg = document.createRange();
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (!n.nodeValue.trim()) continue;
      rg.selectNodeContents(n);
      for (const b of rg.getClientRects()) r = Math.max(r, obrys(n.parentElement, b).right);
    }
    root.querySelectorAll('.btn').forEach((b) => { r = Math.max(r, obrys(b).right); });
    return r;
  };
  const rozmery = () => {
    // jemnost podle displeje, nejvýš 2× a do 2,2 milionu bodů; na pomalém zařízení ji sníží hlídač v tick
    meritko = Math.min(zoom * Math.min(window.devicePixelRatio || 1, kvalita), Math.sqrt(2.2e6 / (W * 800)));
    platno.width = Math.round(W * meritko); platno.height = Math.round(800 * meritko); otisk = null;
  };
  let pred = '', start = null;
  const fit = () => {
    // skutečné zvětšení plánku (jeho zoom i zoom celé stránky na počítači): plánek má v CSS šířku 340 px
    const w0 = area.getBoundingClientRect().width;
    if (!w0) return; // úvod je schovaný (silvestrovský režim)
    stare = Math.abs(w0 - 340) < 1 && Math.abs(zoomPrvku(area) - 1) > 0.01;
    const ar = obrys(area);
    zoom = ar.width / 340;
    let lb = 0;
    const cr = copy && obrys(copy);
    vedle = !!cr && cr.bottom > ar.top + 40 && cr.right <= ar.left + 1;
    if (vedle) lb = textRight(copy) + 32;
    const nl = Math.round(cl((ar.left - lb) / zoom, 0, 560)), nr = Math.round(cl((obrys(wrap.parentElement).right - ar.right) / zoom, 0, 560));
    const klic = [nl, nr, zoom.toFixed(3), window.devicePixelRatio].join();
    if (klic !== pred) {
      pred = klic; vlevo = nl; W = 340 + nl + nr;
      platno.style.left = -nl + 'px'; platno.style.width = W + 'px';
      okno.dx = (nr - nl) / 2; okno.s = lerp(0.86, 1.12, cl((W - 480) / 420));
      rozmery();
      if (live) draw();
    }
    if (start) start();
  };

  // Zapne plátno místo statického HTML plánku. V čase 0 vypadá stejně, i rukáv naváže tam, kde ho nechala CSS animace.
  const activate = () => {
    if (live) return;
    const a = area.querySelector('.sock'), an = a && a.getAnimations ? a.getAnimations()[0] : null;
    tv = ((an && Number(an.currentTime)) || 0) / 1000 - 0.9;
    live = true; area.classList.add('is-3d'); draw();
  };
  const running = () => live && go && vis && !document.hidden && !pauza();
  let pomale = 0, snimku = 0, puvodni = 0, hlidat = true;
  const tick = (now) => {
    if (!running()) { raf = 0; return; }
    raf = requestAnimationFrame(tick);
    if (last && now - last < 9.5) return; // na 120Hz displeji stačí 60 snímků
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    // hlídač plynulosti: když se 60 snímků za sebou nestíhá, ubere jemnost kresby. Pokud to nepomůže,
    // brzdí něco jiného (třeba úsporný režim telefonu na 30 snímcích), takže jemnost vrátí a dál nehlídá.
    if (hlidat && last && now - last < 250) {
      pomale += now - last;
      if (++snimku === 60) {
        const p = pomale / 60; pomale = snimku = 0;
        if (p > 24 && kvalita > 1) { puvodni = puvodni || p; kvalita -= 0.5; rozmery(); } else if (p > 24 && puvodni && p > puvodni * 0.85) { kvalita = 2; hlidat = false; rozmery(); }
      }
    }
    last = now;
    t = (t + dt) % casy().konec; tv += dt;
    if (skok && od < PRELET) od += dt; else skok = otisk = null;
    mys.x += (mys.cx - mys.x) * Math.min(1, dt * 3.5); mys.y += (mys.cy - mys.y) * Math.min(1, dt * 3.5);
    draw();
  };
  const wake = () => { if (!raf && running()) { last = 0; pomale = snimku = 0; raf = requestAnimationFrame(tick); } };

  // Klik na ukázku: skok na její začátek, kamera přejede plynule a předchozí obraz se prolne.
  // Při zastavených animacích se ukáže vybraný okamžik ukázky, od kterého pak animace po spuštění pokračuje.
  btns.forEach((b, i) => b.addEventListener('click', () => {
    const C = casy();
    go = true;
    skok = otisk = null;
    if (pauza()) { t = [C.th0 + 9, C.akLet + 7.4, C.okLet + 12.5][i]; activate(); draw(); return; }
    if (live) {
      skok = { kam: lastKam, m: lastM };
      otisk = document.createElement('canvas'); otisk.width = platno.width; otisk.height = platno.height; otisk.getContext('2d').drawImage(platno, 0, 0);
    }
    od = 0; t = [C.th0, C.ak0, C.ok0][i];
    activate(); draw(); wake();
  }));
  if (faze) faze.hidden = false;

  // Myš nad úvodem scénu jemně pootočí, takže je poznat, že je prostorová.
  const hero = area.closest('.hero');
  if (hero && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    hero.addEventListener('pointermove', (e) => { mys.cx = e.clientX / window.innerWidth * 2 - 1; mys.cy = e.clientY / window.innerHeight * 2 - 1; });
    hero.addEventListener('pointerleave', () => { mys.cx = mys.cy = 0; });
  }

  // Plánek vedle textu startuje hned. Pod textem (mobil, tablet) až když vjede do obrazovky. Mimo obrazovku stojí.
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => {
      const e = es[es.length - 1];
      vis = e.isIntersecting;
      if (!go && e.intersectionRatio >= 0.25) {
        go = true;
        // Spuštěno až po doscrollování: bez úvodní pauzy ve 2D, plánek se rovnou začne naklápět.
        if (!vedle && t < KLID) t = KLID;
      }
      wake();
    }, { threshold: [0, 0.25] }).observe(area);
  } else go = true;
  document.addEventListener('visibilitychange', wake);
  new MutationObserver(wake).observe(html, { attributes: true, attributeFilter: ['class'] });
  // Omezený pohyb zapnutý za běhu vrátí statický plánek, vypnutý animaci zase spustí.
  const zmenaKlidu = () => { bezPohybu = klid.matches; if (bezPohybu) { live = false; t = 0; skok = otisk = null; ukaz(-1); area.classList.remove('is-3d'); } else if (pripraveno) { activate(); wake(); } };
  let pripraveno = false;
  if (klid.addEventListener) klid.addEventListener('change', zmenaKlidu);

  // Lety se spočítají, až má prohlížeč volno a jsou načtená písma pro popisky, ať nezdržují načtení stránky.
  const pisma = document.fonts ? Promise.race([Promise.all(["800 20px 'Barlow Condensed'", "400 15px 'JetBrains Mono'", "500 15px 'JetBrains Mono'"].map((f) => document.fonts.load(f, 'P12 m'))), new Promise((ok) => setTimeout(ok, 1500))]).catch(() => {}) : Promise.resolve();
  start = () => {
    start = null;
    const spustit = () => pisma.then(() => { lety(); pripraveno = true; fit(); if (vedle) go = true; if (!bezPohybu) { activate(); wake(); } });
    if ('requestIdleCallback' in window) requestIdleCallback(spustit, { timeout: 1200 }); else setTimeout(spustit, 200);
  };
  fit();
  if ('ResizeObserver' in window) new ResizeObserver(fit).observe(wrap);
  window.addEventListener('resize', fit);
  if (document.fonts) document.fonts.ready.then(fit);
}
