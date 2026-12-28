// Vykreslení meteostanice (src/components/Meteostanice.astro): poslední měření, tři grafy a tabulka.
type Bod = [cas: number, teplota: number | null, tmin: number | null, tmax: number | null, vlhkost: number | null, vitr: number | null, naraz: number | null, smer: number | null, baterie?: number | null];
type Historie = { ted: number; krok: number; ukazka?: boolean; body: Bod[] };
type Mereni = { cas: number; teplota: number | null; vlhkost: number | null; rosny_bod: number | null; vitr: number | null; naraz: number | null; smer: number | null; baterie?: number | null };
type Ted = { ted: number; interval?: number; ukazka?: boolean; mereni: Mereni | null };
type Rozsah = '3h' | '24h' | '7d' | '30d' | '1r';

const PRAHA = 'Europe/Prague';
const NS = 'http://www.w3.org/2000/svg';
const DELKA: Record<Rozsah, number> = { '3h': 3 * 3600, '24h': 86400, '7d': 7 * 86400, '30d': 30 * 86400, '1r': 366 * 86400 };

/** Krátká období ukazují přímo pětiminutová měření, delší hodinové nebo denní souhrny. */
const kratke = (r: Rozsah) => r === '3h' || r === '24h';

export function spust() {
  const sekce = document.getElementById('meteostanice');
  if (!sekce) return;
  const lang = sekce.dataset.lang === 'pl' ? 'pl' : 'cs';
  const T = JSON.parse(sekce.dataset.t || '{}');
  const f = (k: string) => sekce.querySelector<HTMLElement>(`[data-f="${k}"]`)!;
  const nf = new Intl.NumberFormat(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const des = (n: number | null | undefined, j = '') => (n === null || n === undefined ? '–' : nf.format(n).replace('-', '−') + j);
  const nfV = new Intl.NumberFormat(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const volty = (n: number | null | undefined, j = '') => (n === null || n === undefined ? '–' : nfV.format(n) + j);
  const smer = (s: number) => T.smery[Math.round(s / 45) % 8];
  const smerText = (vitr: number | null, s: number | null) => (s !== null ? `${smer(s)} · ${Math.round(s)}°` : vitr !== null && vitr < 0.5 ? T.bezvetri : '–');
  const fmt = (o: Intl.DateTimeFormatOptions) => { const d = new Intl.DateTimeFormat(lang, { timeZone: PRAHA, ...o }); return (c: number) => d.format(new Date(c * 1000)); };
  const hhmm = fmt({ hour: 'numeric', minute: '2-digit' });
  const denMes = fmt({ day: 'numeric', month: 'numeric' });
  const mesic = fmt({ month: 'short' });
  const plne = fmt({ day: 'numeric', month: 'numeric', hour: 'numeric', minute: '2-digit' });
  const casti = new Intl.DateTimeFormat('en-GB', { timeZone: PRAHA, hourCycle: 'h23', hour: '2-digit', day: '2-digit' });
  const denHodina = (c: number) => { const p = casti.formatToParts(new Date(c * 1000)); const x = (t: string) => Number(p.find((y) => y.type === t)?.value); return { den: x('day'), hod: x('hour') }; };

  const ukazka = new URLSearchParams(location.search).has('ukazka') ? '&ukazka=1' : '';
  const nacti = <D,>(co: string): Promise<D> => fetch(`/api/meteo?co=${co}${ukazka}`, { headers: { Accept: 'application/json' } })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))));

  // ---------- poslední měření ----------
  let posledni: { cas: number; interval: number; posun: number } | null = null;

  const vypisStari = () => {
    if (!posledni) return;
    const s = Math.max(0, Date.now() / 1000 + posledni.posun - posledni.cas);
    const m = Math.floor(s / 60);
    const pred = m < 2 ? T.nyni : m < 60 ? `${T.pred} ${m} ${T.min}` : m < 2880 ? `${T.pred} ${Math.floor(m / 60)} ${T.hod}` : `${T.pred} ${Math.floor(m / 1440)} ${T.dny}`;
    f('stari').textContent = ` · ${T.zmereno} ${pred} (${s > 72000 ? plne(posledni.cas) : hhmm(posledni.cas)})`;
    const stare = s > Math.max(3 * posledni.interval, 1200);
    sekce.querySelector('.ted')!.classList.toggle('stare', stare);
    f('stav').textContent = stare ? T.odmlcela : '';
    f('stav').hidden = !stare;
  };

  const vypisTed = (d: Ted) => {
    f('ukazka').hidden = !d.ukazka;
    if (!d.mereni) { f('stav').textContent = T.prazdno; f('stav').hidden = false; return false; }
    const m = d.mereni;
    f('vitr').textContent = des(m.vitr);
    f('smer').textContent = smerText(m.vitr, m.smer);
    f('naraz').textContent = des(m.naraz, ' m/s');
    f('teplota').textContent = des(m.teplota, ' °C');
    f('vlhkost').textContent = m.vlhkost === null ? '–' : `${Math.round(m.vlhkost)} %`;
    f('rosnyBod').textContent = des(m.rosny_bod, ' °C');
    f('baterie').textContent = volty(m.baterie, ' V');
    // Šipka ukazuje, kam vítr fouká: severní vítr míří dolů.
    const sipka = f('sipka') as unknown as SVGGElement;
    sipka.style.display = m.smer === null ? 'none' : '';
    if (m.smer !== null) sipka.setAttribute('transform', `rotate(${m.smer} 60 60)`);
    posledni = { cas: m.cas, interval: d.interval ?? 300, posun: d.ted - Date.now() / 1000 };
    vypisStari();
    f('obsah').hidden = false;
    return true;
  };

  // ---------- grafy ----------
  const el = (n: string, a: Record<string, string | number>, text?: string) => {
    const e = document.createElementNS(NS, n);
    for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v));
    if (text !== undefined) e.textContent = text;
    return e;
  };

  /** Značky na ose x na hranicích místních hodin, dnů nebo měsíců. */
  const znacky = (od: number, doo: number, r: Rozsah, uzke: boolean): [number, string][] => {
    const v: [number, string][] = [];
    const krok = r === '1r' ? 86400 : r === '3h' && !uzke ? 1800 : 3600;
    for (let c = Math.ceil(od / krok) * krok; c <= doo; c += krok) {
      if (r === '1r') { if (denHodina(c).den === 1 && (!uzke || new Date(c * 1000).getUTCMonth() % 2 === 0)) v.push([c, mesic(c)]); continue; }
      if (r === '3h') { v.push([c, hhmm(c)]); continue; }
      const { den, hod } = denHodina(c);
      if (r === '24h' ? hod % (uzke ? 6 : 3) === 0 : hod === 0 && (r === '7d' ? true : (den - 1) % (uzke ? 10 : 5) === 0 && den < 31)) v.push([c, r === '24h' ? hhmm(c) : denMes(c)]);
    }
    return v;
  };

  /** Hezké dělení osy y. */
  const osa = (min: number, max: number) => {
    const krok = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20].find((k) => (max - min) / k <= 5) ?? 50;
    const od = Math.floor(min / krok + 1e-6), doo = Math.max(od + 1, Math.ceil(max / krok - 1e-6)); // v násobcích kroku, ať se nesčítají chyby desetinných čísel
    return { a: od * krok, b: doo * krok, mista: krok < 1 ? 1 : 0, dily: Array.from({ length: doo - od + 1 }, (_, i) => (od + i) * krok) };
  };

  /** Čára s mezerou všude, kde data chybí. */
  const cara = (body: [number, number | null][], mezera: number, x: (c: number) => number, y: (h: number) => number) => {
    let d = '', pred = -Infinity;
    for (const [c, h] of body) {
      if (h === null) { pred = -Infinity; continue; }
      d += `${c - pred > mezera ? 'M' : 'L'}${x(c).toFixed(1)} ${y(h).toFixed(1)}`;
      if (c - pred > mezera) d += 'h.01'; // osamělý bod je vidět jako tečka
      pred = c;
    }
    return d;
  };

  /** Osa má vždy aspoň dané rozpětí, ať drobné kolísání nevypadá jako velká změna. */
  const rozpeti = (v: number[], nejmene: number, prazdna: [number, number]): [number, number] => {
    if (!v.length) return prazdna;
    const a = Math.min(...v), b = Math.max(...v), chybi = Math.max(0, nejmene - (b - a)) / 2;
    return [a - chybi, b + chybi];
  };

  let data: { r: Rozsah; h: Historie } | null = null;

  const kresli = (jmeno: 'vitr' | 'teplota' | 'baterie') => {
    const kam = sekce.querySelector<HTMLElement>(`[data-graf="${jmeno}"]`)!;
    kam.replaceChildren();
    if (!data) return;
    const { r, h } = data;
    const W = Math.max(280, kam.clientWidth), H = kam.clientHeight || 220;
    const L = 34, P = 8, N = 10, D = 24;
    const doo = h.ted, od = doo - DELKA[r];
    const body = h.body.filter((b) => b[0] >= od);
    const hodnoty = body.flatMap((b) => (jmeno === 'vitr' ? [b[5], b[6]] : jmeno === 'baterie' ? [b[8]] : [b[1], b[2], b[3]])).filter((v): v is number => v !== null && v !== undefined);
    const o = jmeno === 'vitr' ? osa(0, Math.max(5, ...hodnoty)) : jmeno === 'baterie' ? osa(...rozpeti(hodnoty, 1, [12, 14])) : osa(...rozpeti(hodnoty, 4, [0, 10]));
    const x = (c: number) => L + ((c - od) / (doo - od)) * (W - L - P);
    const y = (v: number) => N + (1 - (v - o.a) / (o.b - o.a)) * (H - N - D);
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
    for (const v of o.dily) {
      svg.append(el('line', { x1: L, x2: W - P, y1: y(v), y2: y(v), stroke: 'rgba(11,46,27,.14)', 'stroke-width': 1 }),
        el('text', { x: L - 8, y: y(v) + 4, 'text-anchor': 'end' }, v.toFixed(o.mista).replace('-', '−').replace('.', ',')));
    }
    for (const [c, popis] of znacky(od, doo, r, W < 520)) {
      if (x(c) < L + 12 || x(c) > W - P - 12) continue;
      svg.append(el('line', { x1: x(c), x2: x(c), y1: H - D, y2: H - D + 4, stroke: 'rgba(11,46,27,.4)' }), el('text', { x: x(c), y: H - 5, 'text-anchor': 'middle' }, popis));
    }
    const mezera = h.krok * 2.5;
    const rada = (i: 1 | 5 | 6 | 8, barva: string) => el('path', {
      d: cara(body.map((b) => [b[0], b[i] ?? null]), mezera, x, y), fill: 'none', stroke: `var(${barva})`, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round',
    });
    if (jmeno === 'teplota' && !kratke(r)) { // pásmo nejnižší až nejvyšší, po souvislých úsecích
      let usek: Bod[] = [];
      const uzavri = () => {
        if (usek.length > 1) svg.append(el('path', { fill: 'rgba(31,107,58,.18)', d: 'M' + [...usek.map((b) => `${x(b[0]).toFixed(1)} ${y(b[3]!).toFixed(1)}`), ...usek.slice().reverse().map((b) => `${x(b[0]).toFixed(1)} ${y(b[2]!).toFixed(1)}`)].join('L') + 'Z' }));
        usek = [];
      };
      for (const b of body) {
        if (b[2] === null || b[3] === null) { uzavri(); continue; }
        if (usek.length && b[0] - usek[usek.length - 1][0] > mezera) uzavri();
        usek.push(b);
      }
      uzavri();
    }
    svg.append(...(jmeno === 'vitr' ? [rada(6, '--g-naraz'), rada(5, '--g-vitr')] : jmeno === 'baterie' ? [rada(8, '--g-baterie')] : [rada(1, '--g-teplota')]));
    if (r === '3h') { // měření je málo, ať jsou vidět jednotlivě
      for (const [i, barva] of ({ vitr: [[6, '--g-naraz'], [5, '--g-vitr']], teplota: [[1, '--g-teplota']], baterie: [[8, '--g-baterie']] } as const)[jmeno]) {
        for (const b of body) { const v = b[i]; if (v !== null && v !== undefined) svg.append(el('circle', { cx: x(b[0]).toFixed(1), cy: y(v).toFixed(1), r: 2.5, fill: `var(${barva})` })); }
      }
    }
    const zamerovac = el('line', { y1: N, y2: H - D, stroke: 'rgba(11,46,27,.55)', 'stroke-width': 1, visibility: 'hidden' });
    svg.append(zamerovac);
    kam.append(svg);
    const max = (i: number) => { const v = body.map((b) => b[i]).filter((q): q is number => q !== null && q !== undefined); return v.length ? [Math.min(...v), Math.max(...v)] : null; };
    const m = max({ vitr: 6, teplota: 1, baterie: 8 }[jmeno]);
    kam.setAttribute('aria-label', m ? (jmeno === 'vitr' ? `${T.grafVitr}: ${T.naraz} max ${des(m[1])}` : jmeno === 'baterie' ? `${T.grafBaterie}: ${volty(m[0])} – ${volty(m[1])}` : `${T.grafTeplota}: ${des(m[0])} – ${des(m[1])}`) : T.bezDat);

    const bublina = document.createElement('div');
    bublina.className = 'bublina';
    bublina.hidden = true;
    kam.append(bublina);
    let vybrany = -1;
    const radek = (hodnota: string, popis: string) => { const s = document.createElement('span'); const b = document.createElement('b'); b.textContent = hodnota; s.append(b, ` ${popis}`); return s; };
    const ukaz = (i: number) => {
      vybrany = Math.max(0, Math.min(body.length - 1, i));
      const b = body[vybrany];
      if (!b) return;
      const px = x(b[0]);
      zamerovac.setAttribute('x1', String(px)); zamerovac.setAttribute('x2', String(px)); zamerovac.setAttribute('visibility', 'visible');
      const cas = document.createElement('span');
      cas.textContent = r === '1r' ? denMes(b[0]) : plne(b[0]);
      bublina.replaceChildren(cas, ...(jmeno === 'vitr'
        ? [radek(des(b[5], ' m/s'), T.prumer.toLowerCase()), radek(des(b[6], ' m/s'), T.naraz.toLowerCase()), radek(smerText(b[5], b[7]), '')]
        : jmeno === 'baterie' ? [radek(volty(b[8], ' V'), kratke(r) ? '' : T.nejnizsi.toLowerCase())]
        : [radek(des(b[1], ' °C'), kratke(r) ? '' : T.prumer.toLowerCase()), ...(kratke(r) ? [] : [radek(`${des(b[2])} – ${des(b[3])} °C`, '')])]));
      bublina.hidden = false;
      const vlevo = px / W > 0.55;
      bublina.style.left = vlevo ? 'auto' : `${(px / W) * 100 + 2}%`;
      bublina.style.right = vlevo ? `${(1 - px / W) * 100 + 2}%` : 'auto';
    };
    const skryj = () => { bublina.hidden = true; zamerovac.setAttribute('visibility', 'hidden'); };
    const najdi = (e: PointerEvent) => {
      if (!body.length) return;
      const o2 = kam.getBoundingClientRect();
      const c = od + (((e.clientX - o2.left) / o2.width) * W - L) / (W - L - P) * (doo - od);
      let n = 0;
      body.forEach((b, i) => { if (Math.abs(b[0] - c) < Math.abs(body[n][0] - c)) n = i; });
      ukaz(n);
    };
    kam.onpointermove = najdi; kam.onpointerdown = najdi;
    kam.onpointerleave = skryj; kam.onblur = skryj;
    kam.onfocus = () => { if (body.length && kam.matches(':focus-visible')) ukaz(body.length - 1); };
    kam.onkeydown = (e) => {
      const krok = { ArrowLeft: -1, ArrowRight: 1, PageUp: -12, PageDown: 12 }[e.key];
      if (krok && body.length) { e.preventDefault(); ukaz((vybrany < 0 ? body.length - 1 : vybrany) + krok); }
      if (e.key === 'Escape') skryj();
    };
  };

  const tabulka = () => {
    const kam = f('tabulka');
    kam.replaceChildren();
    if (!data || !(kam.parentElement as HTMLDetailsElement).open) return;
    const t = document.createElement('table');
    const hl = t.createTHead().insertRow();
    for (const n of [T.cas, `${T.vitr} (m/s)`, `${T.naraz} (m/s)`, T.smer, `${T.teplota} (°C)`, `${T.vlhkost} (%)`, `${T.baterie} (V)`]) { const th = document.createElement('th'); th.scope = 'col'; th.textContent = n; hl.append(th); }
    const tb = t.createTBody();
    for (const b of data.h.body.slice().reverse()) {
      const tr = tb.insertRow();
      for (const v of [data.r === '1r' ? denMes(b[0]) : plne(b[0]), des(b[5]), des(b[6]), b[7] === null ? '–' : smer(b[7]), des(b[1]), b[4] === null ? '–' : String(Math.round(b[4])), volty(b[8])]) tr.insertCell().textContent = v;
    }
    kam.append(t);
  };

  const vse = () => { kresli('vitr'); kresli('teplota'); kresli('baterie'); tabulka(); };
  let zadost = 0;
  const vyber = async (r: Rozsah, potichu = false) => {
    const moje = ++zadost;
    sekce.querySelectorAll<HTMLButtonElement>('[data-rozsah]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.rozsah === r)));
    if (!potichu) f('grafy').classList.add('nacita');
    try {
      const h = await nacti<Historie>(r === '3h' ? '24h' : r);
      if (moje !== zadost) return;
      if (!Array.isArray(h.body)) throw new Error('data');
      if (r === '3h') h.body = h.body.filter((b) => b[0] >= h.ted - DELKA['3h']);
      data = { r, h };
      f('legendaT').hidden = f('legendaB').hidden = kratke(r);
      f('stavGrafu').hidden = h.body.length > 0;
      f('stavGrafu').textContent = h.body.length ? '' : T.bezDat;
      vse();
    } catch {
      if (moje !== zadost || potichu) return;
      f('stavGrafu').textContent = T.chyba;
      f('stavGrafu').hidden = false;
    } finally {
      if (moje === zadost) f('grafy').classList.remove('nacita');
    }
  };

  let sirka = 0;
  new ResizeObserver(([e]) => { const s = Math.round(e.contentRect.width); if (s && s !== sirka) { sirka = s; if (data) vse(); } }).observe(f('grafy'));
  sekce.querySelectorAll<HTMLButtonElement>('[data-rozsah]').forEach((b) => b.addEventListener('click', () => void vyber(b.dataset.rozsah as Rozsah)));
  sekce.querySelector('details')!.addEventListener('toggle', tabulka);

  let viditelna = false;
  const obnov = async () => {
    try {
      const mam = vypisTed(await nacti<Ted>('ted'));
      if (mam && !data) await vyber('24h');
      else if (mam && data && kratke(data.r) && posledni!.cas > (data.h.body.at(-1)?.[0] ?? 0)) await vyber(data.r, true); // přibylo měření
    } catch {
      if (!posledni) { f('stav').textContent = T.chyba; f('stav').hidden = false; }
    }
  };
  // Načte se, až se sekce blíží obrazovce, a potom se jednou za minutu obnoví, dokud je vidět.
  new IntersectionObserver(([e]) => {
    const poprve = e.isIntersecting && !viditelna;
    viditelna = e.isIntersecting;
    if (poprve) void obnov();
  }, { rootMargin: '600px 0px' }).observe(sekce);
  setInterval(() => { if (viditelna && !document.hidden) void obnov(); vypisStari(); }, 60000);
}
