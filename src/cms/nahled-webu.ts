// Náhled „Nastavení webu“ (texty úvodní stránky a kontakty): skutečná stránka webu v rámu, do které se
// dosazují rozepsané texty. Místa pro texty jsou v šablonách označená data-pole="cesta.k.poli".
// Vánoce a Silvestr se zapínají stejnými parametry v adrese jako na webu (viz Layout.astro).
import type { Jazyk } from '../i18n';
import { odkaz } from '../i18n';
import { trasy, type Cesta } from '../lib/prijezd';

declare const CMS: any, createClass: any, h: any;

const POHLEDY = {
  bezne: { popis: 'Běžný den', cesta: '/', parametry: '?vanoce=0' },
  vanoce: { popis: 'Vánoce', cesta: '/', parametry: '?vanoce=1' },
  silvestr: { popis: 'Silvestr', cesta: '/', parametry: '?silvestr=1' },
  novyrok: { popis: 'Nový rok', cesta: '/', parametry: '?silvestr=rano' },
  kontakt: { popis: 'Kontakt', cesta: '/kontakt/', parametry: '?vanoce=0' },
} as const;
type Pohled = keyof typeof POHLEDY;

/** Kde je změna pole vidět. Pole, která jsou na každé stránce, pohled nepřepínají. */
function pohledPro(pole: string, ted: Pohled): Pohled {
  if (pole.startsWith('vanoce.')) return 'vanoce';
  if (pole === 'silvestr.textNovyRok') return 'novyrok';
  if (pole.startsWith('silvestr.')) return 'silvestr';
  if (/^kontakt\.(webName|webPhone|rejstrik)$/.test(pole)) return 'kontakt';
  if (/^(letiste|pilot)\./.test(pole) || pole === 'hero.text') return 'bezne';
  if (pole === 'hero.label' && ted === 'kontakt') return 'bezne';
  return ted;
}

type Hodnoty = Record<string, unknown>;

/** { hero: { text } } → { 'hero.text': … }; seznamy zůstávají vcelku. */
function hodnoty(entry: any): Hodnoty {
  const data = entry.get('data')?.toJS?.() ?? {};
  const out: Hodnoty = {};
  for (const [skupina, obsah] of Object.entries(data)) {
    if (obsah && typeof obsah === 'object' && !Array.isArray(obsah)) for (const [k, v] of Object.entries(obsah)) out[`${skupina}.${k}`] = v;
    else out[skupina] = obsah;
  }
  return out;
}

const text = (v: unknown) => (typeof v === 'string' ? v : '');

/** Nový počet položek seznamu: první položka stránky slouží jako vzor. */
function seznam(rodic: Element, pocet: number, vyplnit: (e: HTMLElement, i: number) => void) {
  const vzor = rodic.firstElementChild as HTMLElement | null;
  if (!vzor) return;
  while (rodic.children.length < pocet) {
    const novy = vzor.cloneNode(true) as HTMLElement;
    novy.classList.add('is-in'); // jinak by čekal na nástup při scrollování
    rodic.append(novy);
  }
  [...rodic.children].forEach((e, i) => {
    (e as HTMLElement).style.display = i < pocet ? '' : 'none';
    if (i < pocet) vyplnit(e as HTMLElement, i);
  });
}

/** Trasy jdou přidávat i mazat. Ukáže se trasa „vybrana“, jinak zůstane ta, kterou má stránka zapnutou. */
function dosaditCestu(doc: Document, cesta: Cesta, vybrana?: number) {
  const nove = trasy(cesta);
  if (!nove.length) return;
  doc.querySelectorAll('[data-prijezd]').forEach((box) => {
    const panely = () => [...box.querySelectorAll<HTMLElement>('[data-panel]')];
    while (panely().length < nove.length) panely().at(-1)!.after(panely()[0].cloneNode(true));
    panely().slice(0, nove.length).forEach((panel, i) => {
      panel.querySelector('.panel-title')!.textContent = nove[i].title;
      seznam(panel.querySelector('ol')!, nove[i].steps.length, (li, j) => { li.textContent = nove[i].steps[j]; });
    });
    const tlacitka = box.querySelector('.tabs')!;
    const zapnuta = [...tlacitka.children].findIndex((t) => t.getAttribute('aria-pressed') === 'true');
    seznam(tlacitka, nove.length, (t, i) => { t.dataset.tab = String(i); t.textContent = nove[i].title; });
    (tlacitka.children[Math.min(vybrana ?? Math.max(zapnuta, 0), nove.length - 1)] as HTMLElement).click();
  });
}

const seznamTextu = (v: unknown) => (Array.isArray(v) ? v.map(text) : []);

/** Dosadí rozepsané texty do stránky. Pole, které v souboru vůbec není (kontakty v polštině), zůstane podle webu. */
function dosadit(okno: Window, vse: Hodnoty, trasa?: number) {
  const doc = okno.document;
  const cas = okno.casWebu?.() ?? new Date().toISOString();
  const rok = String(Number(cas.slice(0, 4)) + (cas.slice(5, 7) === '12' ? 1 : 0));
  doc.querySelectorAll<HTMLElement>('[data-pole]').forEach((e) => {
    const pole = e.dataset.pole!;
    if (!(pole in vse)) return;
    const v = vse[pole];
    if (pole === 'pilot.items') {
      const body = Array.isArray(v) ? v : [];
      seznam(e, body.length, (li, i) => {
        li.querySelector('.num')!.textContent = String(i + 1).padStart(2, '0');
        li.querySelector('p')!.textContent = text(body[i]);
      });
      return;
    }
    const t = text(v).replaceAll('{rok}', rok);
    e.textContent = /phone$/i.test(pole) ? t.replace(/ /g, '\u00a0') : t;
    e.hidden = !t;
  });
  const cesty = vse['prijezd.trasy'];
  if (Array.isArray(cesty)) dosaditCestu(doc, {
    trasy: cesty.map((c) => ({ title: text(c?.title), body: seznamTextu(c?.body) })),
    konec: seznamTextu(vse['prijezd.konec']),
  }, trasa);
}

const nahled = (lang: Jazyk) => createClass({
  getInitialState: () => ({ pohled: 'bezne' as Pohled }),
  /** Naposledy upravené pole; stránka se k němu posune. */
  upravene: '',
  /** Kterou trasu z „Jak se k nám dostat“ člověk právě upravil. */
  trasa: undefined as number | undefined,
  componentDidUpdate(pred: any) {
    if (pred.entry === this.props.entry) return;
    const stare = hodnoty(pred.entry), nove = hodnoty(this.props.entry);
    const pole = Object.keys(nove).find((k) => JSON.stringify(nove[k]) !== JSON.stringify(stare[k]));
    if (!pole) return;
    this.upravene = pole;
    if (pole === 'prijezd.trasy') {
      const [a, b] = [stare[pole], nove[pole]].map((x) => (Array.isArray(x) ? x : []).map((t) => JSON.stringify(t)));
      this.trasa = b.findIndex((t, i) => t !== a[i]);
      if (this.trasa < 0) this.trasa = undefined; // smazaná poslední trasa
    }
    const pohled = pohledPro(pole, this.state.pohled);
    if (pohled !== this.state.pohled) this.setState({ pohled }); // texty se dosadí po načtení stránky
    else this.obnovit();
  },
  obnovit() {
    const okno: Window | null | undefined = this.ram?.contentWindow;
    try {
      if (!okno?.document?.querySelector('[data-pole]')) return; // stránka se ještě načítá
      dosadit(okno, hodnoty(this.props.entry), this.trasa);
      this.trasa = undefined;
      this.ukazat(okno);
    } catch (e) { console.error(e); }
  },
  /** Posune stránku k upravenému místu, když není vidět. scrollIntoView by posouval i správu webu kolem. */
  ukazat(okno: Window) {
    if (!this.upravene) return;
    const cil = this.upravene.startsWith('prijezd.') ? '[data-prijezd]' : `[data-pole="${this.upravene}"]`;
    const e = [...okno.document.querySelectorAll<HTMLElement>(cil)].find((x) => x.getClientRects().length);
    if (!e) return;
    const r = e.getBoundingClientRect();
    if (r.top < 0 || r.top > okno.innerHeight - 80) okno.scrollTo({ top: okno.scrollY + r.top - 120, behavior: 'instant' });
  },
  nacteno() {
    const okno: Window | null = this.ram?.contentWindow;
    try {
      // Odkazy v náhledu nikam nevedou, kromě skoků po stránce.
      okno?.document.addEventListener('click', (e) => {
        const a = (e.target as Element).closest?.('a');
        if (a && !a.getAttribute('href')?.startsWith('#')) e.preventDefault();
      }, true);
    } catch (e) { console.error(e); }
    this.obnovit();
  },
  render() {
    const { pohled } = this.state as { pohled: Pohled };
    const { cesta, parametry } = POHLEDY[pohled];
    // Letadlo si program přečte jen při startu, proto patří do adresy: změna stránku načte znovu.
    const program = pohled === 'vanoce' ? text(this.props.entry.getIn(['data', 'vanoce', 'program'])) : '';
    const adresa = `${location.origin}${odkaz(lang, cesta)}${parametry}${program ? `&let=${encodeURIComponent(program)}` : ''}`;
    return h('div', { className: 'n-web' },
      h('div', { className: 'n-lista' }, ...(Object.keys(POHLEDY) as Pohled[]).map((p) =>
        h('button', { type: 'button', key: p, 'aria-pressed': p === pohled, onClick: () => { this.upravene = ''; this.setState({ pohled: p }); } }, POHLEDY[p].popis))),
      h('iframe', { key: adresa, src: adresa, title: 'Náhled stránky', ref: (e: any) => { this.ram = e; }, onLoad: () => this.nacteno() }));
  },
});

CMS.registerPreviewTemplate('web', nahled('cs'));
CMS.registerPreviewTemplate('web-pl', nahled('pl'));
