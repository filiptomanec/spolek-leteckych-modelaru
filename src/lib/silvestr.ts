/**
 * Silvestrovský režim (HeroSilvestr.astro, SilvestrHlavicka.astro). Fázi určuje skript v Layout.astro:
 *
 * - odpocet: 31. 12. celý den. Doutnák ukazuje, kolik dne už uplynulo, posledních 10 s odlétá letadlo a zapadá měsíc.
 * - noc: 1. 1. od půlnoci do 8:00. Odpal rakety, letopočet na obloze a velký ohňostroj.
 *   Kdo přijde až po půlnoci, uvidí odpal hned po načtení.
 * - rano: 1. 1. od 8:00 do konce dne. Východ slunce, zbytky po oslavě a dál ohňostroj.
 *
 * Děj kolem půlnoci má vlastní čas T v sekundách: T = 10 je půlnoc.
 */
import { RAKETY, jiskra, latka, nocniScena, pismeno, ranniScena, vlecka } from './silvestr-kresba';
import { casWebu, fazeWebu, novyRok } from './cas';

const DEN = 86400;
const PO_VSEM = 60; // T, kdy už je po odpalu a na obloze svítí jen letopočet a ohňostroj

const mez = (v: number) => Math.max(0, Math.min(1, v));
const klid = window.matchMedia('(prefers-reduced-motion: reduce)');
const stoji = () => klid.matches || document.documentElement.classList.contains('pauza');

/** Sekundy do půlnoci podle času webu. */
function doPulnoci(): number {
  const [h, m, s] = casWebu().slice(11).split(':').map(Number);
  return DEN - (h * 3600 + m * 60 + s);
}

/** Vložená kresba: prvky si hledá podle data-k jen jednou. */
class Kresba {
  private prvky = new Map<string, SVGElement>();
  private pismena: [SVGElement, number][];
  constructor(private koren: HTMLElement, kod: string) {
    koren.innerHTML = kod;
    koren.querySelectorAll<SVGElement>('[data-k]').forEach((e) => this.prvky.set(e.dataset.k!, e));
    this.pismena = [...koren.querySelectorAll<SVGElement>('[data-p]')].map((e) => [e, Number(e.dataset.p)]);
  }
  k(jmeno: string): SVGElement { return this.prvky.get(jmeno)!; }
  tvar(jmeno: string, transform: string) { this.k(jmeno).setAttribute('transform', transform); }
  sila(jmeno: string, opacity: number) { this.k(jmeno).setAttribute('opacity', String(opacity)); }
  /** Neviditelné skupiny se vůbec nekreslí, aby zbytečně neběžely jejich animace. */
  skupina(jmeno: string, opacity: number) { const s = this.k(jmeno).style; s.display = opacity ? '' : 'none'; s.opacity = String(opacity); }
  /** Letadlo se pohupuje a za ním vlaje transparent. */
  vlaj(t: number, posun = 0, houpani = 7) {
    const v = this.k('vlek'), l = this.k('latka');
    this.tvar('vlek', `translate(${Number(v.dataset.x) + posun} ${Number(v.dataset.y) + houpani * Math.sin(t * 1.3)}) rotate(${1.6 * Math.cos(t * 1.3)})`);
    l.setAttribute('d', latka(Number(l.dataset.l), Number(l.dataset.h), t));
    for (const [e, s] of this.pismena) e.setAttribute('transform', pismeno(s, t));
  }
}

/** Smyčka, která stojí při zastavených animacích, omezeném pohybu a mimo obrazovku. */
function smycka(prvek: HTMLElement, krok: (dt: number) => void) {
  let videt = true, pred: number | null = null;
  new IntersectionObserver((z) => { videt = z[z.length - 1].isIntersecting; }).observe(prvek);
  const snimek = (ted: number) => {
    requestAnimationFrame(snimek);
    const dt = pred === null ? 0 : Math.min((ted - pred) / 1000, 0.05);
    pred = ted;
    if (videt && !stoji()) krok(dt);
  };
  requestAnimationFrame(snimek);
}

/** Celá půlnoční scéna v čase T (viz nahoře). Nemá paměť, takže jde vykreslit libovolný okamžik. */
function pulnoc(s: Kresba, T: number) {
  const m = (a: number, b: number) => { const q = mez((T - a) / (b - a)); return q * q * (3 - 2 * q); };
  const po = T >= 10;

  // Letadlo odveze starý rok, měsíc zapadne a doutnák dohoří k raketě.
  s.k('vlek').style.display = T < 7.5 ? '' : 'none';
  s.tvar('mesic', `translate(1075 ${290 + 640 * m(4, 10.5)})`);
  for (const n of ['jiskra', 'snura', 'snura2']) s.sila(n, po ? 0 : 1);
  s.skupina('nedockavi', 1 - m(12, 13));

  // Šampaňské: špunt vyletí, pěna stříkne a skleničky si ťuknou.
  const p = Math.max(0, T - 10), c = 13 * (m(10.5, 10.8) - m(11.2, 11.6));
  s.tvar('spunt', `translate(${1184.5 + 95 * p} ${820.5 - 420 * p + 330 * p * p}) rotate(${9 + 620 * p})`);
  s.sila('spunt', p < 1.45 ? 1 : 0);
  s.sila('pena', p > 0 ? 1 - m(11.6, 12.4) : 0);
  s.tvar('sklo0', `translate(${1213 + c / 5} ${918 - c / 2}) rotate(${c})`);
  s.tvar('sklo1', `translate(${1238 - c / 5} ${918 - c / 2}) rotate(${-c})`);

  // Velká raketa zrychluje po stopě kouře a nahoře se rozprskne v letopočet.
  const r = mez((T - 10.3) / 1.6) ** 2, v = mez(T - 11.9);
  s.tvar('raketa', `translate(${1003 + 27 * r} ${940 - 500 * r}) rotate(${4 * r}) scale(${1 - 0.45 * r})`);
  s.sila('raketa', T < 11.9 ? 1 : 0);
  s.sila('ohen', po ? 1 : 0);
  s.k('stopa').setAttribute('stroke-dasharray', `${r} 2`);
  s.sila('stopa', r ? 0.5 * (1 - m(12, 14)) : 0);
  s.tvar('rok', `scale(${0.02 + 0.87 * (1 - (1 - v) ** 3)})`);
  s.sila('rok', v ? 1 : 0);

  // Menší rakety odletí jedna po druhé.
  RAKETY.forEach(({ x, y, m: mer, X, Y }, i) => {
    const z = 13 + i * 0.6, q = mez((T - z) / 0.9) ** 2, b = mez((T - z - 0.9) / 0.7), uhel = (Math.atan2(X - x, y - Y) * 180) / Math.PI;
    s.tvar(`mala${i}`, `translate(${x + (X - x) * q} ${y + (Y - y) * q}) rotate(${uhel * Math.min(1, q * 6)}) scale(${mer * (1 - 0.3 * q)})`);
    s.sila(`mala${i}`, q < 1 ? 1 : 0);
    s.tvar(`bum${i}`, `translate(0 ${14 * m(z + 1.4, z + 3)}) scale(${0.05 + 0.95 * (1 - (1 - b) ** 3)})`);
    s.sila(`bum${i}`, b ? 1 - m(z + 1.9, z + 3) : 0);
  });

  // Krabice pálí salvy hned po odpalu a pak vždy po chvíli znovu.
  const u = (T - 20) % 16, znovu = T > 20 ? mez((u - 6) * 2) * mez(13.5 - u) : 0;
  s.skupina('salvy', Math.max(m(12.8, 13.1) * (1 - m(19, 20)), znovu));
  s.skupina('ohnostroj', m(13, 14.2));
  s.skupina('zare', m(13, 14.2));
}

export function spustitUvod(hero: HTMLElement) {
  const obal = hero.querySelector<HTMLElement>('.scena')!;
  const cisla = [...hero.querySelectorAll<HTMLElement>('[data-odpocet]')];
  let scena: Kresba | undefined, druh = '', T = 10, t = 0, ukazano = -1, zastaveno = false;

  const odpocet = () => {
    const z = Math.ceil(doPulnoci());
    if (z === ukazano || fazeWebu() !== 'odpocet') return;
    ukazano = z;
    [Math.floor(z / 3600), Math.floor(z / 60) % 60, z % 60].forEach((n, i) => { cisla[i].textContent = String(n).padStart(2, '0'); });
    const q = 1 - z / DEN;
    for (const n of ['snura', 'snura2']) scena?.k(n).setAttribute('stroke-dasharray', `0 ${q} 1 1`);
    scena?.tvar('jiskra', jiskra(q));
  };

  /** Zastavený obraz: před půlnocí nachystaná oslava, po ní letopočet s ohňostrojem. */
  const klidovy = () => { if (scena && druh === 'noc') { T = fazeWebu() === 'odpocet' ? 0 : PO_VSEM; pulnoc(scena, T); } };

  const nastavit = () => {
    const faze = fazeWebu(), novy = faze === 'rano' ? 'rano' : faze ? 'noc' : '';
    if (novy !== druh) {
      druh = novy;
      scena = novy ? new Kresba(obal, novy === 'rano' ? ranniScena(novyRok(), hero.dataset.novy!) : nocniScena(novyRok(), hero.dataset.stary!)) : undefined;
      if (!novy) obal.replaceChildren();
      ukazano = -1;
      T = 10;
    }
    odpocet();
    if (stoji()) klidovy();
    else if (scena && druh === 'noc') pulnoc(scena, faze === 'odpocet' ? 10 - doPulnoci() : T);
  };

  document.addEventListener('rezim', nastavit);
  klid.addEventListener('change', nastavit);
  nastavit();
  hero.toggleAttribute('data-hotovo', true);
  setInterval(() => {
    odpocet();
    // Zastavení uprostřed odpalu nechá obraz tak, jak je; po obnovení děj pokračuje.
    if (stoji() !== zastaveno) { zastaveno = stoji(); if (zastaveno && T < 10) klidovy(); }
  }, 200);

  smycka(hero, (dt) => {
    if (!scena) return;
    t += dt;
    if (druh === 'rano') return scena.vlaj(t);
    if (fazeWebu() === 'odpocet') T = 10 - doPulnoci(); else T = Math.max(10, T + dt);
    if (T < 7.5) scena.vlaj(t, 1100 * mez((T - 2) / 5) ** 2);
    if (T > 0) pulnoc(scena, T);
  });
}

export function spustitHlavicku(obal: HTMLElement) {
  const s = new Kresba(obal, vlecka(novyRok(), obal.dataset.novy!));
  let t = 0;
  smycka(obal, (dt) => { t += dt; s.vlaj(t, 0, 3); });
}
