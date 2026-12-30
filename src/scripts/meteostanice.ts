// Stránka Meteo (src/components/Meteostanice.astro): rozhýbe budíky podle posledního měření a kreslí průběhy.
import { okenko, okenkoPanel, uhel, type Druh } from '../lib/budiky';

type Bod = [cas: number, teplota: number | null, tmin: number | null, tmax: number | null, vlhkost: number | null, vitr: number | null, naraz: number | null, smer: number | null, baterie?: number | null];
type Historie = { ted: number; krok: number; ukazka?: boolean; body: Bod[] };
type Mereni = { cas: number; teplota: number | null; vlhkost: number | null; rosny_bod: number | null; vitr: number | null; naraz: number | null; smer: number | null; baterie?: number | null };
type Ted = { ted: number; interval?: number; ukazka?: boolean; mereni: Mereni | null };
type Rozsah = '3h' | '24h' | '7d' | '30d' | '1r';
type Rucka = Druh | 'pamet';

const PRAHA = 'Europe/Prague';
const NS = 'http://www.w3.org/2000/svg';
const DELKA: Record<Rozsah, number> = { '3h': 3 * 3600, '24h': 86400, '7d': 7 * 86400, '30d': 30 * 86400, '1r': 366 * 86400 };
/** Krátká období ukazují přímo pětiminutová měření, delší hodinové nebo denní souhrny. */
const kratke = (r: Rozsah) => r === '3h' || r === '24h';
/** Dolní meze stupňů Beaufortovy stupnice v m/s (index = stupeň). */
const BEAUFORT = [0, 0.3, 1.6, 3.4, 5.5, 8, 10.8, 13.9, 17.2, 20.8, 24.5, 28.5, 32.7];

/** Doběh ručičky s jemným překmitem jako křivka linear(); prohlížeč, který ji nezná, dostane podobnou bezierovu. */
function tlumeny(z: number, kmit: number, nahrada: string) {
  const w = kmit / Math.sqrt(1 - z * z), x = (t: number) => 1 - Math.exp(-z * w * t) * (Math.cos(kmit * t) + ((z * w) / kmit) * Math.sin(kmit * t));
  const krivka = `linear(${Array.from({ length: 27 }, (_, i) => (x(i / 26) / x(1)).toFixed(4)).join(',')})`;
  return window.CSS?.supports?.('transition-timing-function', krivka) ? krivka : nahrada;
}

export function spust() {
  const sekce = document.getElementById('meteostanice');
  if (!sekce) return;
  const lang = sekce.dataset.lang === 'pl' ? 'pl' : 'cs';
  const T = JSON.parse(sekce.dataset.t || '{}');
  const f = (k: string) => sekce.querySelector<HTMLElement>(`[data-f="${k}"]`)!;
  const cislo = (d: number) => { const n = new Intl.NumberFormat(lang, { minimumFractionDigits: d, maximumFractionDigits: d }); return (v: number | null | undefined, j = '') => (v === null || v === undefined ? '–' : n.format(v).replace('-', '−') + (j && `\u00a0${j}`)); };
  const cele = cislo(0), des = cislo(1), set = cislo(2);
  const smer = (s: number) => Math.round(s / 45) % 8;
  const fmt = (o: Intl.DateTimeFormatOptions) => { const d = new Intl.DateTimeFormat(lang, { timeZone: PRAHA, ...o }); return (c: number) => d.format(new Date(c * 1000)); };
  const hhmm = fmt({ hour: 'numeric', minute: '2-digit' }), denMes = fmt({ day: 'numeric', month: 'numeric' }), mesic = fmt({ month: 'short' }), plne = fmt({ day: 'numeric', month: 'numeric', hour: 'numeric', minute: '2-digit' });
  const datumCele = fmt({ day: 'numeric', month: 'numeric', year: 'numeric' });
  const casti = new Intl.DateTimeFormat('en-GB', { timeZone: PRAHA, hourCycle: 'h23', hour: '2-digit', day: '2-digit' });
  const denHodina = (c: number) => { const p = casti.formatToParts(new Date(c * 1000)); const x = (t: string) => Number(p.find((y) => y.type === t)?.value); return { den: x('day'), hod: x('hour') }; };
  /** „v 11:45“, „ve 14:35“, polsky „o 11:45“. */
  const vCas = (c: number) => (lang === 'pl' ? 'o' : [2, 3, 4, 12, 13, 14, 20, 21, 22, 23].includes(denHodina(c).hod) ? 've' : 'v') + `\u00a0${hhmm(c)}`;
  /** Kdy to bylo, podle přesnosti dat: čas měření, hodina, nebo den. */
  const kdy = (c: number, r: Rozsah, ted: number) => {
    if (r === '1r') return denMes(c);
    if (!kratke(r)) { const h = denHodina(c - 1800).hod; return `${denMes(c)} ${h}–${h + 1}\u00a0h`; }
    return r === '3h' ? vCas(c) : `${datumCele(c) === datumCele(ted) ? T.dnes : T.vcera} ${vCas(c)}`;
  };

  const ukazka = new URLSearchParams(location.search).has('ukazka') ? '&ukazka=1' : '';
  const nacti = <D,>(co: string): Promise<D> => fetch(`/api/meteo?co=${co}${ukazka}`, { headers: { Accept: 'application/json' } })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))));
  const bezPohybu = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('pauza');

  // ---------- budíky ----------
  const RUCICKA = tlumeny(0.62, 7.5, 'cubic-bezier(.3,1.25,.5,1)'), KOMPAS = tlumeny(0.42, 9, 'cubic-bezier(.3,1.4,.5,1)');
  const poloha: Partial<Record<Rucka, number>> = {};
  const otoc = (a: number) => `rotate(${a.toFixed(2)}deg)`;
  /** Nastaví ručičku natrvalo a cestu do nové polohy jen přehraje, takže bez animace je hned správně. */
  const nastav = (jmeno: Rucka, a: number, snimky: Keyframe[] | null, casovani: KeyframeAnimationOptions = {}) => {
    sekce.querySelectorAll<SVGPathElement>(`[data-ruc="${jmeno}"]`).forEach((e) => {
      e.style.transform = otoc(a);
      if (snimky && e.animate) e.animate(snimky, { fill: 'backwards', ...casovani });
    });
    poloha[jmeno] = a;
  };
  const naHodnotu = (jmeno: Rucka, a: number, delay: number, duration: number, easing = RUCICKA) =>
    nastav(jmeno, a, bezPohybu() || poloha[jmeno] === a ? null : [{ transform: otoc(poloha[jmeno] ?? a) }, { transform: otoc(a) }], { delay, duration, easing });

  const okna: Partial<Record<Druh, string>> = {};
  const nastavOkno = (druh: Druh, hodnota: string, start: boolean, delay: number) => {
    const drive = okna[druh];
    if (drive === hodnota) return;
    okna[druh] = hodnota;
    const odkud = bezPohybu() ? null : start ? 'start' : drive ?? null;
    sekce.querySelectorAll<SVGGElement>(`[data-okno="${druh}"]`).forEach((g) => { g.innerHTML = okenko(g.dataset.id!, Number(g.dataset.y), hodnota, Number(g.dataset.fs), odkud); toc(g); });
    sekce.querySelectorAll<HTMLElement>(`[data-okno-panel="${druh}"]`).forEach((g) => { g.innerHTML = okenkoPanel(`b-ok-${druh}`, hodnota, 45, odkud); toc(g); });
    function toc(kde: Element) {
      kde.querySelectorAll<SVGGElement>('.bubinek').forEach((b, i) => b.animate?.([{ transform: `translateY(${b.dataset.krok}px)` }, { transform: 'translateY(0)' }], { delay, duration: 950 + i * 120, easing: 'cubic-bezier(.3,.1,.15,1)', fill: 'backwards' }));
    }
  };

  let posledni: { cas: number; interval: number; posun: number } | null = null;
  let den: Historie | null = null; // posledních 24 hodin, i když je v grafu jiné období: kvůli paměťové ručičce nárazů
  const NULA: Record<Exclude<Druh, 'smer'>, number> = { vitr: 0, narazy: 0, teplota: -20, vlhkost: 0, baterie: 14 };
  for (const [k, v] of Object.entries(NULA)) nastav(k as Rucka, uhel(k as Exclude<Druh, 'smer'>, v), null);
  nastav('pamet', uhel('narazy', 0), null); nastav('smer', 0, null);

  /** Nejsilnější náraz za 24 hodin včetně posledního měření, které v historii ještě nemusí být. */
  const nejNaraz = (m: Mereni) => (den?.body ?? []).reduce<[number, number] | null>((a, b) => (b[6] !== null && b[0] > m.cas - 86400 && (!a || b[6] >= a[0]) ? [b[6], b[0]] : a), m.naraz === null ? null : [m.naraz, m.cas]);

  let rozbehnuto = false;
  const vypisBudiky = (m: Mereni) => {
    const start = !rozbehnuto, z = (i: number) => (start ? 100 + i * 50 : 0);
    rozbehnuto = true;
    const hodnoty: [Exclude<Druh, 'smer'>, number | null | undefined, string, string][] = [
      ['vitr', m.vitr, des(m.vitr), `${T.vitr} ${des(m.vitr, 'm/s')}`], ['narazy', m.naraz, des(m.naraz), `${T.narazy} ${des(m.naraz, 'm/s')}`],
      ['teplota', m.teplota, des(m.teplota), `${T.teplota} ${des(m.teplota, '°C')}`], ['vlhkost', m.vlhkost, cele(m.vlhkost), `${T.vlhkost} ${cele(m.vlhkost, '%')}`], ['baterie', m.baterie, set(m.baterie), `${T.baterie} ${set(m.baterie, 'V')}`],
    ];
    hodnoty.forEach(([druh, v, t, popis], i) => {
      const poradi = i === 0 ? 0 : i + 1;
      sekce.querySelectorAll(`[data-budik="${druh}"]`).forEach((e) => e.setAttribute('aria-label', popis));
      nastavOkno(druh, t, start, z(poradi));
      if (druh !== 'narazy') naHodnotu(druh, uhel(druh, v ?? NULA[druh]), z(poradi), 1300);
    });
    // Hlavní ručička nárazů vytlačí červenou na nejsilnější náraz za 24 hodin a vrátí se, červená tam zůstane.
    const nej = nejNaraz(m), a = uhel('narazy', m.naraz ?? 0), p = uhel('narazy', nej?.[0] ?? 0), od = poloha.narazy ?? a;
    if (start && !bezPohybu() && p > a) {
      const casovani = { delay: z(2), duration: 1700 }, nahoru = 'cubic-bezier(.45,0,.3,1)';
      nastav('narazy', a, [{ transform: otoc(od), easing: nahoru }, { transform: otoc(p), offset: 0.38, easing: 'linear' }, { transform: otoc(p), offset: 0.45, easing: RUCICKA }, { transform: otoc(a) }], casovani);
      nastav('pamet', p, [{ transform: otoc(od), easing: nahoru }, { transform: otoc(p), offset: 0.38 }, { transform: otoc(p) }], casovani);
    } else { naHodnotu('narazy', a, z(2), 1300); naHodnotu('pamet', p, z(2), 1300); }
    f('pamet').hidden = !nej?.[0];
    if (nej?.[0]) f('nejvic').textContent = `${T.nejvic} ${des(nej[0])} ${datumCele(nej[1]) === datumCele(m.cas) ? '' : `${T.vcera} `}${vCas(nej[1])}`;
    f('sila').textContent = m.vitr === null ? '' : T.sila[BEAUFORT.reduce((s, mez, i) => (m.vitr! >= mez ? i : s), 0)];
    f('rosnyBod').textContent = m.rosny_bod === null ? '' : `${T.rosnyBod} ${des(m.rosny_bod, '°C')}`;
    // Šipka ukazuje, kam vítr fouká, okénko a text odkud. Otáčí se vždy kratší cestou.
    nastavOkno('smer', m.smer === null ? '–' : `${Math.round(m.smer)}°`, start, z(1));
    f('odkud').textContent = m.smer === null ? (m.vitr !== null && m.vitr < 0.5 ? T.sila[0] : '') : T.odkudVane[smer(m.smer)];
    sekce.querySelectorAll('[data-budik="smer"]').forEach((e) => e.setAttribute('aria-label', `${T.smerVetru}: ${m.smer === null ? '–' : `${T.odkudVane[smer(m.smer)]}, ${Math.round(m.smer)}°`}`));
    sekce.querySelectorAll<SVGPathElement>('[data-ruc="smer"]').forEach((e) => { e.style.visibility = m.smer === null ? 'hidden' : 'visible'; });
    if (m.smer !== null) {
      const cil = (m.smer + 180) % 360, ted = start ? cil - 150 : poloha.smer ?? cil;
      poloha.smer = ted;
      naHodnotu('smer', ted + ((((cil - ted) % 360) + 540) % 360) - 180, z(1), 1500, KOMPAS);
    }
  };

  const vypisStari = () => {
    if (!posledni) return;
    const s = Math.max(0, Date.now() / 1000 + posledni.posun - posledni.cas), m = Math.floor(s / 60);
    const pred = m < 2 ? T.nyni : m < 60 ? `${T.pred} ${m}\u00a0${T.min}` : m < 2880 ? `${T.pred} ${Math.floor(m / 60)}\u00a0${T.hod}` : `${T.pred} ${Math.floor(m / 1440)}\u00a0${T.dny}`;
    f('stari').textContent = `${T.zmereno} ${pred} (${s > 72000 ? plne(posledni.cas) : hhmm(posledni.cas)})`;
    const stare = s > Math.max(3 * posledni.interval, 1200);
    f('panel').classList.toggle('sviti', !stare);
    f('stav').textContent = stare ? T.odmlcela : '';
    f('stav').hidden = !stare;
  };

  // ---------- průběhy ----------
  let data: { r: Rozsah; h: Historie } | null = null;
  const zapis = f('zapis');
  const platno = (n: string) => sekce.querySelector<HTMLElement>(`[data-graf="${n}"]`)!;
  const mobil = matchMedia('(max-width: 59.99em)');
  type Osa = { a: number; b: number; dily: number[]; mista: number };
  type Znacka = { c: number; sila: 1 | 2 | 3; popis?: string }; // 1 jemná čára, 2 čára s popiskem, 3 půlnoc

  /** Dělení osy y s rozumným krokem; počítá se v násobcích kroku, ať se nesčítají chyby desetinných čísel. */
  const osa = (min: number, max: number, nejvys = 5, kroky = [0.1, 0.2, 0.5, 1, 2, 3, 5, 10, 20]): Osa => {
    const krok = kroky.find((k) => Math.ceil(max / k - 1e-6) - Math.floor(min / k + 1e-6) <= nejvys) ?? 50;
    const a = Math.floor(min / krok + 1e-6), b = Math.max(a + 1, Math.ceil(max / krok - 1e-6));
    return { a: a * krok, b: b * krok, mista: krok < 1 ? 1 : 0, dily: Array.from({ length: b - a + 1 }, (_, i) => (a + i) * krok) };
  };
  /** Rozsah osy má vždy aspoň dané rozpětí, ať drobné kolísání nevypadá jako velká změna. */
  const rozpeti = (v: number[], nejmene: number, prazdna: [number, number]): [number, number] => {
    if (!v.length) return prazdna;
    const a = Math.min(...v), b = Math.max(...v), chybi = Math.max(0, nejmene - (b - a)) / 2;
    return [a - chybi, b + chybi];
  };

  const znacky = (od: number, doo: number, r: Rozsah): Znacka[] => {
    const v: Znacka[] = [], uzke = mobil.matches, krok = r === '3h' ? 600 : r === '1r' ? 86400 : 3600;
    for (let c = Math.ceil(od / krok) * krok; c <= doo; c += krok) {
      if (r === '3h') { v.push(c % (uzke ? 3600 : 1800) === 0 ? { c, sila: 2, popis: hhmm(c) } : { c, sila: 1 }); continue; }
      const { den: d, hod } = denHodina(c);
      if (r === '24h') v.push(hod % (uzke ? 6 : 3) === 0 ? { c, sila: hod === 0 ? 3 : 2, popis: hhmm(c) } : { c, sila: 1 });
      else if (r === '7d') { if (hod === 0) v.push({ c, sila: 2, popis: denMes(c) }); else if (hod % 6 === 0) v.push({ c, sila: 1 }); }
      else if (r === '30d') { if (hod === 0) v.push((d - 1) % (uzke ? 10 : 5) === 0 && d < 31 ? { c, sila: 2, popis: denMes(c) } : { c, sila: 1 }); }
      else if (d === 1) v.push(uzke && new Date(c * 1000).getUTCMonth() % 2 ? { c, sila: 1 } : { c, sila: 2, popis: mesic(c) });
    }
    return uzke ? v.filter((z) => z.sila > 1 || r === '1r') : v;
  };

  const svg = (n: string, a: Record<string, string | number>) => { const e = document.createElementNS(NS, n); for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v)); return e; };
  const span = (trida: string, text: string, styl: Partial<CSSStyleDeclaration>) => { const s = document.createElement('span'); s.className = trida; s.textContent = text; Object.assign(s.style, styl); return s; };
  /** Text do append() jen jako uzel: některá rozšíření Safari append() obalují a na holém textu spadnou. */
  const text = (t: string) => document.createTextNode(t);
  /** Čára s mezerou všude, kde data chybí. */
  const cara = (body: [number, number | null | undefined][], mezera: number, x: (c: number) => number, y: (h: number) => number) => {
    let d = '', pred = -Infinity;
    for (const [c, h] of body) {
      if (h === null || h === undefined) { pred = -Infinity; continue; }
      const nova = c - pred > mezera;
      d += `${nova ? 'M' : 'L'}${x(c).toFixed(1)} ${y(h).toFixed(1)}${nova ? 'h.01' : ''}`; // osamělý bod je vidět jako tečka
      pred = c;
    }
    return d;
  };

  const kresli = () => {
    if (!data) return;
    const { r, h } = data, doo = h.ted, od = doo - DELKA[r], body = h.body, mezera = h.krok * 2.5, W = Math.max(200, platno('vitr').clientWidth);
    const x = (c: number) => ((c - od) / (doo - od)) * W, zn = znacky(od, doo, r);
    const hodnoty = (...i: (1 | 2 | 3 | 4 | 5 | 6 | 8)[]) => body.flatMap((b) => i.map((k) => b[k])).filter((v): v is number => v !== null && v !== undefined);
    const nej = (i: 2 | 3 | 6, lepsi: (a: number, b: number) => boolean) => body.reduce<{ c: number; v: number } | null>((a, b) => { const v = b[i]; return v !== null && (!a || lepsi(v, a.v)) ? { c: b[0], v } : a; }, null);
    const naraz = nej(6, (a, b) => a >= b), tmin = nej(2, (a, b) => a <= b), tmax = nej(3, (a, b) => a >= b); // při shodě platí poslední, stejně jako u paměťové ručičky

    const zaklad = (n: string) => {
      const kam = platno(n), H = kam.clientHeight, s = svg('svg', { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
      for (const z of zn) s.append(svg('line', { x1: x(z.c), x2: x(z.c), y1: 0, y2: H, stroke: `rgba(11,46,27,${[0.09, 0.22, 0.6][z.sila - 1]})`, 'stroke-width': z.sila === 3 ? 1.5 : 1 }));
      kam.replaceChildren(s);
      return { kam, H, s };
    };
    const graf = (n: string, o: Osa, rady: [1 | 4 | 5 | 6 | 8, string][], { nahore = 16, dole = 16, pasmo = false, popisky = [] as { c: number; v: number; text: string; pod?: boolean; barva: string }[] } = {}) => {
      const { kam, H, s } = zaklad(n), y = (v: number) => H - dole - ((v - o.a) / (o.b - o.a)) * (H - nahore - dole);
      for (const v of o.dily) {
        s.append(svg('line', { x1: 0, x2: W, y1: y(v), y2: y(v), stroke: 'rgba(11,46,27,.22)' }));
        kam.append(span('y', v.toFixed(o.mista).replace('-', '−').replace('.', ','), { top: `${y(v)}px` }));
      }
      if (pasmo) { // nejnižší až nejvyšší, po souvislých úsecích
        let usek: Bod[] = [];
        const uzavri = () => { if (usek.length > 1) s.append(svg('path', { fill: 'rgba(31,107,58,.2)', d: 'M' + [...usek.map((b) => `${x(b[0]).toFixed(1)} ${y(b[3]!).toFixed(1)}`), ...usek.slice().reverse().map((b) => `${x(b[0]).toFixed(1)} ${y(b[2]!).toFixed(1)}`)].join('L') + 'Z' })); usek = []; };
        for (const b of body) { if (b[2] === null || b[3] === null) { uzavri(); continue; } if (usek.length && b[0] - usek[usek.length - 1][0] > mezera) uzavri(); usek.push(b); }
        uzavri();
      }
      for (const [i, barva] of rady) {
        s.append(svg('path', { d: cara(body.map((b) => [b[0], b[i]]), mezera, x, y), fill: 'none', stroke: barva, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
        if (r === '3h') for (const b of body) { const v = b[i]; if (v !== null && v !== undefined) s.append(svg('circle', { cx: x(b[0]), cy: y(v), r: 2.6, fill: barva })); } // měření je málo, ať jsou vidět jednotlivě
        const p = [...body].reverse().find((b) => b[i] !== null && b[i] !== undefined);
        if (p) kam.append(span('bod', '', { left: `${x(p[0])}px`, top: `${y(p[i]!)}px`, background: barva }));
      }
      for (const p of popisky) {
        kam.append(span('bod', '', { left: `${x(p.c)}px`, top: `${y(p.v)}px`, background: p.barva }));
        const e = span('popisek', p.text, { top: `${y(p.v) + (p.pod ? 10 : -32)}px` });
        kam.append(e);
        e.style.left = `${Math.max(4, Math.min(W - e.offsetWidth + 6, x(p.c) - e.offsetWidth / 2))}px`; // popisek nikdy nevyleze z grafu
      }
    };

    const vitrMax = Math.max(4, ...hodnoty(5, 6)), tep = hodnoty(1, 2, 3), vlh = hodnoty(4), bat = hodnoty(8);
    graf('vitr', osa(0, vitrMax * 1.15), [[6, 'var(--naraz)'], [5, 'var(--vitr)']], { popisky: naraz && naraz.v > 0 ? [{ ...naraz, text: des(naraz.v, 'm/s'), barva: 'var(--naraz)' }] : [] });
    graf('teplota', osa(...rozpeti(tep, 5, [0, 20]), 4), [[1, 'var(--cara)']], { nahore: 34, dole: 34, pasmo: !kratke(r), popisky: tmin && tmax ? [{ ...tmin, text: des(tmin.v, '°C'), pod: true, barva: 'var(--cara)' }, ...(tmax.v > tmin.v ? [{ ...tmax, text: des(tmax.v, '°C'), barva: 'var(--cara)' }] : [])] : [] });
    const [va, vb] = rozpeti(vlh, 20, [0, 100]);
    graf('vlhkost', osa(Math.max(0, va), Math.min(100, vb), 4, [5, 10, 20, 25]), [[4, 'var(--cara)']]);
    graf('baterie', osa(...rozpeti(bat, 0.4, [18, 22]), 4), [[8, 'var(--cara)']]);

    // Směr větru: vektorový průměr v dílcích, šipka ukazuje kam, písmena odkud.
    { const { kam } = zaklad('smer'), minut = r === '3h' ? (mobil.matches ? 1800 : 900) : 0, n = minut ? DELKA['3h'] / minut : Math.min(24, Math.floor(W / (mobil.matches ? 34 : 38))), sirka = W / n;
      for (let i = 0; i < n; i++) {
        const z = od + ((doo - od) * i) / n, k = od + ((doo - od) * (i + 1)) / n, u = body.filter((b) => b[0] > z && b[0] <= k && b[7] !== null).map((b) => (b[7]! * Math.PI) / 180);
        if (!u.length) continue;
        const sx = u.reduce((s, q) => s + Math.sin(q), 0), sy = u.reduce((s, q) => s + Math.cos(q), 0), a = Math.round(((Math.atan2(sx, sy) * 180) / Math.PI + 360) % 360), px = (i + 0.5) * sirka;
        const e = span('sm', '', { left: `${px}px` }), s = svg('svg', { width: 40, height: 40, viewBox: '-20 -20 40 40', 'aria-hidden': 'true' }), g = svg('g', { transform: `rotate(${a + 180})` });
        g.append(svg('path', { d: 'M0 16V-12', stroke: '#fff', 'stroke-width': 8 }), svg('path', { d: 'M0 16V-12', stroke: '#0B2E1B', 'stroke-width': 2.5 }), svg('path', { d: 'M0 -16L6.5 -5H-6.5Z', fill: '#0B2E1B' }));
        s.append(g); e.append(s); kam.append(e);
        const t = span('smt', T.smery[smer(a)], { left: `${px}px` });
        if (r === '3h') { t.append(document.createElement('br'), text(`${a || 360}°`)); }
        kam.append(t);
      } }

    // Časová osa. Popisek, který by se kryl se sousedem vpravo (nebo s časem posledního údaje), se vynechá.
    const konec = r === '1r' || r === '30d' ? denMes(doo) : hhmm(doo);
    sekce.querySelectorAll<HTMLElement>('.casy').forEach((o) => {
      const k = span('hl konec', konec, {}), v = zn.filter((z) => z.popis && x(z.c) > 8).map((z) => ({ z, e: span(z.sila === 3 ? 'hl' : '', z.popis!, { left: `${x(z.c)}px` }) }));
      o.replaceChildren(...v.map((q) => q.e), k);
      if (!o.offsetWidth) return; // na této šířce skrytá osa
      let volno = k.offsetLeft - 8;
      for (const { z, e } of v.reverse()) { const pul = e.offsetWidth / 2; if (x(z.c) + pul > volno) e.remove(); else volno = x(z.c) - pul - 8; }
    });

    const roz = (v: number[], z: (n: number) => string, j: string) => (v.length ? `${T.od} ${z(Math.min(...v))} ${T.doo} ${z(Math.max(...v))}\u00a0${j}` : '');
    f('rozpetiVlhkost').textContent = roz(vlh, cele, '%');
    f('rozpetiBaterie').textContent = roz(bat, set, 'V');
    f('legPasmo').hidden = f('legNejnizsi').hidden = kratke(r);
    for (const [k, v] of [['souhrnNaraz', naraz], ['souhrnMin', tmin], ['souhrnMax', tmax]] as const) {
      f(k).textContent = des(v?.v);
      sekce.querySelectorAll(`[data-kdy="${k}"]`).forEach((e) => { e.textContent = v ? kdy(v.c, r, doo) : ''; });
    }
    skryj();
  };

  // ---------- zaměřovač přes všechny grafy ----------
  let vybrany = -1;
  const skryj = () => { f('bublina').hidden = f('zamer').hidden = true; vybrany = -1; };
  const ukaz = (i: number) => {
    if (!data?.h.body.length) return;
    const { r, h } = data, od = h.ted - DELKA[r];
    vybrany = Math.max(0, Math.min(h.body.length - 1, i));
    // Rozměry přes offset*, protože getBoundingClientRect je na počítači v jiném měřítku (html { zoom: .9 }).
    const b = h.body[vybrany], p = platno('vitr'), vlevo = p.offsetLeft + (p.offsetParent === zapis ? 0 : (p.offsetParent as HTMLElement).offsetLeft), px = vlevo + ((b[0] - od) / (h.ted - od)) * p.clientWidth, bub = f('bublina');
    const cas = document.createElement('b'); cas.textContent = r === '1r' ? datumCele(b[0]) : kratke(r) ? plne(b[0]) : kdy(b[0], r, h.ted);
    const radky: [string, string][] = [[T.vitr, des(b[5], 'm/s')], [T.narazy, des(b[6], 'm/s')], [T.smer, b[7] === null ? '–' : `${T.smery[smer(b[7])]} ${Math.round(b[7])}°`],
      [T.teplota, kratke(r) || b[2] === null ? des(b[1], '°C') : `${des(b[2])} ${T.doo} ${des(b[3], '°C')}`], [T.vlhkost, cele(b[4], '%')], [T.baterie, set(b[8], 'V')]];
    bub.replaceChildren(cas, ...radky.map(([n, v]) => { const d = document.createElement('div'); d.append(span('', n, {}), span('', v, {})); return d; }));
    bub.hidden = f('zamer').hidden = false;
    f('zamer').style.left = `${px}px`;
    const napravo = px + 16 + bub.offsetWidth < zapis.clientWidth;
    bub.style.marginLeft = `${napravo ? px + 16 : Math.max(4, px - 16 - bub.offsetWidth)}px`;
  };
  const najdi = (e: PointerEvent) => {
    if (!data?.h.body.length) return;
    const { r, h } = data, o = platno('vitr').getBoundingClientRect(), c = h.ted - DELKA[r] + ((e.clientX - o.left) / o.width) * DELKA[r];
    let n = 0;
    h.body.forEach((b, i) => { if (Math.abs(b[0] - c) < Math.abs(h.body[n][0] - c)) n = i; });
    ukaz(n);
  };
  zapis.addEventListener('pointermove', najdi); zapis.addEventListener('pointerdown', najdi);
  zapis.addEventListener('pointerleave', skryj); zapis.addEventListener('blur', skryj);
  zapis.addEventListener('focus', () => { if (data && zapis.matches(':focus-visible')) ukaz(data.h.body.length - 1); });
  zapis.addEventListener('keydown', (e) => {
    const krok = { ArrowLeft: -1, ArrowRight: 1, PageUp: -12, PageDown: 12 }[e.key];
    if (krok && data) { e.preventDefault(); ukaz((vybrany < 0 ? data.h.body.length - 1 : vybrany) + krok); }
    if (e.key === 'Escape') skryj();
  });

  const tabulka = () => {
    const kam = f('tabulka');
    kam.replaceChildren();
    if (!data || !(kam.parentElement as HTMLDetailsElement).open) return;
    const t = document.createElement('table'), hl = t.createTHead().insertRow(), tb = t.createTBody(), { r } = data;
    for (const [n, j] of [[T.cas, ''], [T.vitr, 'm/s'], [T.narazy, 'm/s'], [T.smer, ''], [T.teplota, '°C'], [T.vlhkost, '%'], [T.baterie, 'V']]) { const th = document.createElement('th'); th.scope = 'col'; th.append(text(n), ...(j ? [document.createElement('br'), text(j)] : [])); hl.append(th); }
    for (const b of data.h.body.slice().reverse()) {
      const tr = tb.insertRow(), th = document.createElement('th');
      th.scope = 'row'; th.textContent = r === '1r' ? datumCele(b[0]) : kratke(r) ? plne(b[0]) : kdy(b[0], r, data.h.ted); tr.append(th);
      for (const v of [des(b[5]), des(b[6]), b[7] === null ? '–' : `${T.smery[smer(b[7])]} ${Math.round(b[7])}°`, des(b[1]), cele(b[4]), set(b[8])]) tr.insertCell().textContent = v;
    }
    kam.append(t);
  };

  let zadost = 0;
  const vyber = async (r: Rozsah, potichu = false) => {
    const moje = ++zadost;
    sekce.querySelectorAll<HTMLButtonElement>('[data-rozsah]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.rozsah === r)));
    if (!potichu) f('obsah').classList.add('nacita');
    try {
      const h = await nacti<Historie>(r === '3h' ? '24h' : r);
      if (!Array.isArray(h.body)) throw new Error('data');
      if (kratke(r)) den = { ...h };
      if (moje !== zadost) return;
      h.body = h.body.filter((b) => b[0] >= h.ted - DELKA[r]);
      data = { r, h };
      f('nadpis').textContent = T.prubeh[r];
      f('obsah').hidden = !h.body.length;
      f('stavGrafu').hidden = h.body.length > 0;
      f('stavGrafu').textContent = h.body.length ? '' : T.bezDat;
      if (h.body.length) kresli();
      tabulka();
    } catch {
      if (moje !== zadost || potichu) return;
      f('stavGrafu').textContent = T.chyba;
      f('stavGrafu').hidden = false;
    } finally {
      if (moje === zadost) f('obsah').classList.remove('nacita');
    }
  };

  let sirka = 0;
  new ResizeObserver(() => { const s = platno('vitr').clientWidth; if (s && s !== sirka) { sirka = s; if (data?.h.body.length) kresli(); } }).observe(zapis);
  sekce.querySelectorAll<HTMLButtonElement>('[data-rozsah]').forEach((b) => b.addEventListener('click', () => void vyber(b.dataset.rozsah as Rozsah)));
  sekce.querySelector('details')!.addEventListener('toggle', (e) => {
    const d = e.currentTarget as HTMLDetailsElement;
    tabulka();
    // Odkaz bývá při klepnutí u dolního okraje obrazovky a tabulka by se otevřela pod ním, mimo dohled.
    if (d.open) d.scrollIntoView({ block: 'nearest', behavior: bezPohybu() ? 'instant' : 'smooth' });
  });

  const obnov = async () => {
    let d: Ted;
    try { d = await nacti<Ted>('ted'); } catch {
      if (!posledni) { f('stari').textContent = ''; f('stav').textContent = T.chyba; f('stav').hidden = false; f('stavGrafu').hidden = !!data; f('stavGrafu').textContent = data ? '' : T.chyba; }
      return;
    }
    f('ukazka').hidden = !d.ukazka;
    if (!d.mereni) { f('stari').textContent = ''; f('stav').textContent = T.prazdno; f('stav').hidden = false; f('stavGrafu').textContent = T.bezDat; return; }
    const m = d.mereni, nove = !posledni || m.cas !== posledni.cas;
    posledni = { cas: m.cas, interval: d.interval ?? 300, posun: d.ted - Date.now() / 1000 };
    vypisStari();
    if (!data) await vyber('24h');
    else if (nove && kratke(data.r)) await vyber(data.r, true); // přibylo měření, graf se doplní sám
    if (nove) { await document.fonts?.ready; vypisBudiky(m); }
  };
  void obnov();
  setInterval(() => { if (!document.hidden) void obnov(); vypisStari(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void obnov(); });
}
