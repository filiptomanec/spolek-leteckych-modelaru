/**
 * Vánoční sněžení na plátně (návrh S1 „Husté klidné sněžení“). Načítá ho Snih.astro jen ve vánočním režimu.
 * Každá vločka má hloubku: vzdálenější je menší, pomalejší a bledší a dopadne na zem blíž k obzoru.
 * Padají ustálenou rychlostí, kolébají se a unáší je společný vítr se slabými poryvy.
 */
const HUSTOTA = 380; // vloček na milion px²
const NEJVIC = 830;
const BLIZKE = 0.042; // podíl velkých rozostřených vloček těsně před kamerou
const POLOMER = [1.2, 6], PAD = [34, 105]; // px a px/s: od nejvzdálenější k nejbližší
const VITR = -14, PORYV = 16, KOLEBANI = 15; // px/s
const TANI = 0.9; // s, za jak dlouho vločka po dopadu zmizí
const ZA_TEXTEM = 0.38; // kolik zbude z krytí vločky v místě textu
const OKRAJ = 40; // px, přechod mezi ztlumenou a plnou vločkou

interface Vlocka { z: number; blizka: boolean; r: number; v: number; x: number; y: number; faze: number; tempo: number; lezi: number }
interface Obdelnik { x0: number; x1: number; y0: number; y1: number }

const nahoda = (a: number, b: number) => a + (b - a) * Math.random();

function tecka(stred: number) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!, q = g.createRadialGradient(32, 32, 0, 32, 32, 31);
  q.addColorStop(0, '#fff'); q.addColorStop(stred, 'rgba(255,255,255,.95)'); q.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = q; g.fillRect(0, 0, 64, 64);
  return c;
}

function vlocka(kdekoli: boolean): Vlocka {
  const blizka = Math.random() < BLIZKE, z = blizka ? 1 : Math.random() ** 1.7;
  return {
    z, blizka,
    r: blizka ? nahoda(9, 16) : (POLOMER[0] + (POLOMER[1] - POLOMER[0]) * z) * nahoda(0.8, 1.2),
    v: (blizka ? PAD[1] * 1.35 : PAD[0] + (PAD[1] - PAD[0]) * z) * nahoda(0.85, 1.15),
    x: Math.random(), y: kdekoli ? Math.random() : 0, faze: nahoda(0, 6.3), tempo: nahoda(0.6, 1.7), lezi: 0,
  };
}

class Snezeni {
  private g: CanvasRenderingContext2D;
  private ostra = tecka(0.62);
  private mekka = tecka(0.2);
  private vlocky: Vlocka[] = [];
  private texty: Obdelnik[] = [];
  private w = 0;
  private h = 0;
  private zeme = 0; // výška zasněžené země v podílu plátna
  private t = 0;

  constructor(private platno: HTMLCanvasElement, private sekce: HTMLElement) {
    this.g = platno.getContext('2d')!;
  }

  /** Rozměry plátna, poloha textu (tam jsou vločky slabší) a výška země v kresbě. */
  zmerit() {
    const p = this.platno, box = p.getBoundingClientRect();
    if (!box.width || !box.height) { this.w = 0; return; }
    const hustota = Math.min(window.devicePixelRatio || 1, 2);
    const sirka = Math.round(box.width * hustota), vyska = Math.round(box.height * hustota);
    if (p.width !== sirka || p.height !== vyska) { p.width = sirka; p.height = vyska; }
    this.w = box.width; this.h = box.height;

    const kde = (e: Element): Obdelnik => { const r = e.getBoundingClientRect(); return { x0: r.left - box.left, x1: r.right - box.left, y0: r.top - box.top, y1: r.bottom - box.top }; };
    this.texty = [...this.sekce.querySelectorAll('[data-snih-text] > *')].map(kde);
    const hlavicka = document.querySelector('.site-header');
    if (hlavicka) this.texty.push(kde(hlavicka));
    this.texty = this.texty.filter((r) => r.x1 > r.x0 && r.y1 > 0 && r.y0 < this.h);

    const kresba = this.sekce.querySelector('.scena svg');
    this.zeme = kresba ? (0.165 * kresba.getBoundingClientRect().height) / this.h : 0;

    const n = Math.round(Math.min(NEJVIC, (HUSTOTA * this.w * this.h) / 1e6));
    while (this.vlocky.length < n) this.vlocky.push(vlocka(true));
    this.vlocky.length = n;
  }

  /** 1 = mimo text, ZA_TEXTEM = uprostřed textu, na okraji plynulý přechod. */
  private kryti(x: number, y: number) {
    let v = OKRAJ;
    for (const r of this.texty) {
      const d = Math.max(r.x0 - x, x - r.x1, r.y0 - y, y - r.y1);
      if (d < v) v = d;
    }
    return ZA_TEXTEM + (1 - ZA_TEXTEM) * Math.max(0, v / OKRAJ);
  }

  krok(dt: number) {
    const { g, w, h } = this;
    if (!w) return;
    this.t += dt;
    const t = this.t;
    g.setTransform(this.platno.width / w, 0, 0, this.platno.height / h, 0, 0);
    g.clearRect(0, 0, w, h);
    this.vlocky.forEach((f, i) => {
      if (f.lezi) {
        f.lezi += dt;
        if (f.lezi > TANI) { f = this.vlocky[i] = vlocka(false); f.y = -(f.r * 1.3) / h; }
      } else {
        // Poryvy jsou součet pomalých vln, společný pro všechny vločky; s výškou se mírně posouvají.
        const vitr = VITR + PORYV * (0.6 * Math.sin(t * 0.43 + f.y * 1.4) + 0.4 * Math.sin(t * 1.07 + 2 + f.y * 3));
        const kolebani = Math.cos(t * f.tempo + f.faze) * KOLEBANI * f.tempo * (0.4 + f.z);
        f.x += ((vitr * (0.35 + 0.65 * f.z) + kolebani) * dt) / w;
        f.y += (f.v * dt) / h;
        const kraj = 20 / w;
        if (f.x < -kraj) f.x += 1 + 2 * kraj; else if (f.x > 1 + kraj) f.x -= 1 + 2 * kraj;
        if (f.y > 1 - this.zeme * (1 - f.z)) f.lezi = 0.001;
      }
      const x = f.x * w, y = f.y * h, r = f.r * 1.3;
      g.globalAlpha = Math.max(0, (f.blizka ? 0.5 : 0.45 + 0.53 * f.z) * (1 - f.lezi / TANI) * this.kryti(x, y));
      g.drawImage(f.blizka || f.z > 0.82 ? this.mekka : this.ostra, x - r, y - r, r * 2, r * 2);
    });
    g.globalAlpha = 1;
  }
}

export function snezit(platno: HTMLCanvasElement) {
  const sekce = platno.closest('section');
  if (!sekce) return;
  const klid = window.matchMedia('(prefers-reduced-motion: reduce)');
  const s = new Snezeni(platno, sekce);
  let videt = true, pred = 0, raf = 0;
  const snimek = (ted: number) => {
    raf = requestAnimationFrame(snimek);
    s.krok(pred ? Math.min((ted - pred) / 1000, 0.05) : 0);
    pred = ted;
  };
  // Zastavené animace, omezený pohyb nebo sekce mimo obrazovku: sníh stojí a nic se nepočítá.
  const nastavit = () => {
    cancelAnimationFrame(raf); pred = 0;
    if (videt && !klid.matches && !document.documentElement.classList.contains('pauza')) raf = requestAnimationFrame(snimek);
  };
  new ResizeObserver(() => { s.zmerit(); s.krok(0); }).observe(platno);
  document.fonts?.ready.then(() => { s.zmerit(); s.krok(0); });
  new IntersectionObserver(([z]) => { videt = z.isIntersecting; nastavit(); }).observe(sekce);
  new MutationObserver(nastavit).observe(document.documentElement, { attributeFilter: ['class'] });
  klid.addEventListener('change', nastavit);
  s.zmerit(); s.krok(0); nastavit();
  platno.dataset.snezi = '';
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__snih = s;
}
