// Náhled ve správě webu (Decap CMS): stránka tak, jak bude vypadat na webu, místo výpisu polí.
// HTML odpovídá šablonám v src/pages a src/components (při změně jejich struktury uprav i tady),
// styly se berou přímo z nich (src/pages/admin/nahled.css.ts), texty a formáty dat z i18n.ts a datum.ts.
import { kategorie, misto, slovnik, type Jazyk } from '../i18n';
import { dnesPraha, rozlozCas } from '../lib/datum';
import { uryvek } from '../lib/text';

// Decap dává k dispozici globální CMS, createClass a h (React.createElement); typy k nim nemá.
declare const CMS: any, createClass: any, h: any;

/** Kolik fotek alba je vidět hned (stejně jako v src/pages/galerie.astro). */
const FOTEK_HNED = 12;

const dvoj = (n: number) => String(n).padStart(2, '0');
/** Hodnota pole jako text; datum může přijít i jako Date. Prázdné pole = ''. */
const text = (v: unknown) => (v instanceof Date ? v.toISOString() : typeof v === 'string' ? v : '');
const jeDen = (v: string) => /^\d{4}-\d{2}-\d{2}/.test(v);

/** „24.12.2026“ jako datumKratce() na webu */
function den(v: string) {
  if (!jeDen(v)) return '…';
  const [y, m, d] = v.slice(0, 10).split('-').map(Number);
  return `${d}.${m}.${y}`;
}

/** „SO 16. 1. 2027 · 16:00“ */
function termin(start: string, lang: Jazyk) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(start)) return '…';
  const c = rozlozCas(start.slice(0, 16), lang);
  return `${c.den} ${c.day}. ${c.m}. ${c.y} · ${c.hh}:${dvoj(c.mm)}`;
}

/** Přečte pole rozepsané položky. */
const pole = (props: any) => (nazev: string) => text(props.entry.getIn(['data', nazev]));

/** Adresa obrázku; i pro fotku, která je zatím jen nahraná a na webu ještě není. */
function adresa(props: any, cesta?: string) {
  return cesta ? String(props.getAsset(cesta) ?? '') : '';
}

function obrazek(props: any, cesta: string | undefined, alt = '') {
  const src = adresa(props, cesta);
  return src ? h('img', { src, alt }) : null;
}

function hlavicka(label: string, title: string, ...obsah: unknown[]) {
  return h('div', { className: 'n-hlavicka' },
    h('section', { className: 'head stripes' },
      h('div', { className: 'wrap inner' },
        h('p', { className: 'mono' }, label),
        h('span', { className: 'marker' }),
        h('h1', { className: title.length > 32 ? 'h1 long' : 'h1' }, title || '…'),
        ...obsah)));
}

function plakat(props: any, cesta: string) {
  const img = obrazek(props, cesta);
  return img && h('span', { className: 'poster' }, img);
}

interface Karta { lang: Jazyk; title: string; vlozeno: string; druh: string; body: string; image?: string; start?: string; zAlba?: boolean; cesky?: boolean }

/** Karta v aktualitách a na úvodu (AktualitaCard.astro). */
function karta(props: any, k: Karta) {
  const t = slovnik(k.lang);
  const ex = uryvek(k.body);
  const obsah = [
    h('p', { className: 'mono', key: 'm' }, `${t.vlozeno} ${den(k.vlozeno).replace(/\./g, '. ')} · ${kategorie(k.lang, k.druh)}${k.cesky ? ` · ${t.jenCesky}` : ''}`),
    h('h3', { key: 'h' }, k.title || '…'),
    k.start && h('p', { className: 'when', key: 'w' }, h('time', {}, termin(k.start, k.lang))),
    ex && h('p', { className: 'ex', key: 'e' }, ex),
  ];
  return h('section', { className: 'n-karta' },
    h('p', { className: 'mono' }, 'Karta v aktualitách a na úvodní stránce'),
    h('div', { className: 'n-karta-styl' },
      k.image
        ? h('article', { className: 'card photo' },
          h('div', { className: k.zAlba ? 'img fotka' : 'img' }, obrazek(props, k.image)),
          h('div', { className: 'body' }, ...obsah))
        : h('article', { className: 'card dark' }, ...obsah,
          h('span', { className: 'btn btn--yellow btn--small' }, t.cistDal))));
}

function pocty(images: any[], lang: Jazyk) {
  const t = slovnik(lang);
  const videi = images.filter((i) => i.video).length;
  const fotek = images.length - videi;
  return [fotek && t.pocetFotek(fotek), videi && t.pocetVidei(videi)].filter(Boolean).join(' · ');
}

/** Text položky: na polské verzi polský, a když chybí, český s poznámkou. */
function telo(props: any, lang: Jazyk, cesky: boolean) {
  const klic = lang === 'pl' && pole(props)('body_pl').trim() ? 'body_pl' : 'body';
  return [
    cesky && h('p', { className: 'jen-cesky', key: 'cesky' }, slovnik(lang).jenCeskyText),
    pole(props)(klic).trim() && h('div', { className: 'prose', key: klic }, props.widgetFor(klic)),
  ];
}

type Vykreslit = (props: any, stav: { lang: Jazyk; album?: any; vse: boolean }, nastavit: (s: object) => void) => unknown;

/** Obal náhledu: světlá stránka, přepínač jazyka (u kolekcí s českým i polským textem) a načtení připojeného alba. */
function sablona(vykreslit: Vykreslit, { prepinac = true } = {}) {
  return createClass({
    getInitialState: () => ({ lang: 'cs', album: undefined, vse: false }),
    componentDidMount() { this.nacistAlbum(); },
    componentDidUpdate() { this.nacistAlbum(); },
    componentWillUnmount() { this.konec = true; },
    /** Pole „album“ u aktuality obsahuje jen název souboru; fotky je potřeba dočíst z galerie. */
    nacistAlbum() {
      const id = pole(this.props)('album');
      if (id === (this.albumId ?? '')) return;
      this.albumId = id;
      this.setState({ album: undefined });
      if (!id) return;
      Promise.resolve(this.props.getCollection('galerie', id))
        .then((a: any) => { if (!this.konec && this.albumId === id) this.setState({ album: a?.get('data') }); })
        .catch(() => { /* album se nepodařilo načíst: náhled zůstane bez něj */ });
    },
    render() {
      const { lang } = this.state;
      const tlacitko = (kod: Jazyk, popis: string) =>
        h('button', { type: 'button', 'aria-pressed': lang === kod, onClick: () => this.setState({ lang: kod }) }, popis);
      return h('div', {
        className: 'light n-koren',
        // Odkazy v náhledu nikam nevedou, jinak by se stránka otevřela uvnitř náhledu.
        onClickCapture: (e: any) => { if (e.target.closest?.('a')) e.preventDefault(); },
      },
        prepinac && h('div', { className: 'n-lista' }, tlacitko('cs', 'Česky'), tlacitko('pl', 'Polsky')),
        vykreslit(this.props, this.state, (s) => this.setState(s)));
    },
  });
}

const akce = sablona((props, { lang }) => {
  const p = pole(props);
  const t = slovnik(lang);
  const pl = lang === 'pl';
  const title = (pl && p('title_pl')) || p('title');
  const start = p('start');
  const image = p('image');
  const pozn = (pl && p('note_pl')) || p('note');
  const maText = !!p('body').trim();
  const cesky = pl && maText && !p('body_pl').trim();
  const probehla = jeDen(start) && start.slice(0, 10) < dnesPraha();
  const datum = jeDen(start) ? den(start).replace(/\./g, '. ') : '…';
  return h('div', { className: 'n-akce' },
    hlavicka(`${t.akceLabel} · ${datum}`, title,
      h('dl', { className: 'fakta' },
        h('div', {}, h('dt', {}, t.kdy), h('dd', {}, termin(start, lang))),
        h('div', {}, h('dt', {}, t.kde), h('dd', {}, misto(lang, p('place')))),
        pozn && h('div', { className: 'pozn' }, h('dd', {}, pozn))),
      h('p', { className: 'akce-btns' },
        probehla
          ? h('span', { className: 'probehla' }, t.akceProbehla)
          : h('span', { className: 'btn btn--yellow' }, t.pridatDoKalendare),
        p('place').startsWith('Klubové letiště') && h('span', { className: 'btn btn--line' }, t.jakSeDostat))),
    h('article', { className: 'wrap post' },
      ...telo(props, lang, cesky),
      plakat(props, image),
      props.entry.getIn(['data', 'do_aktualit']) === true && karta(props, {
        lang, title, image, start, druh: 'Pozvánka', vlozeno: p('date') || start,
        body: (pl && p('body_pl')) || p('body'), cesky: pl && (!p('title_pl') || cesky),
      })));
});

const aktualita = sablona((props, { lang, album }) => {
  const p = pole(props);
  const t = slovnik(lang);
  const pl = lang === 'pl';
  const title = (pl && p('title_pl')) || p('title');
  const cesky = pl && !p('title_pl');
  const druh = p('category') || 'Informace';
  const image = p('image');
  const fotky: any[] = album?.images ?? [];
  return h('div', { className: 'n-aktualita' },
    hlavicka(`${kategorie(lang, druh)} · ${den(p('date'))}`, title),
    h('article', { className: 'wrap post' },
      h('p', { className: 'meta' }, `${t.vlozeno} ${den(p('date'))}${p('author') ? ` · ${p('author')}` : ''}`),
      ...telo(props, lang, cesky),
      plakat(props, image),
      fotky.length > 0 && h('div', { className: 'n-album' },
        h('section', { className: 'album' },
          h('div', { className: 'head' }, h('h2', {}, t.fotkyZAkce), h('span', { className: 'mono count' }, pocty(fotky, lang))),
          h('div', { className: 'grid' }, ...fotky.slice(0, 6).map((f) => h('span', { className: 'foto' }, obrazek(props, f.src)))),
          h('span', { className: 'btn btn--yellow btn--small' }, `${t.prohlednoutAlbum}: ${(pl && album.title_pl) || album.title} →`))),
      karta(props, {
        lang, title, druh, vlozeno: p('date'), cesky, body: (pl && p('body_pl')) || p('body'),
        image: image || fotky[0]?.src, zAlba: fotky.length > 0,
      })));
});

const album = sablona((props, { lang, vse }, nastavit) => {
  const p = pole(props);
  const t = slovnik(lang);
  const pl = lang === 'pl';
  const plakaty = p('druh') === 'plakaty';
  const popis = (pl && p('popis_pl')) || p('popis');
  const images: any[] = (props.entry.getIn(['data', 'images'])?.toJS?.() ?? []).filter((i: any) => i?.src);
  // Fotky se stahují z GitHubu, proto se i tady ukáže nejdřív jen prvních pár.
  const videt = vse ? images : images.slice(0, FOTEK_HNED);
  return h('div', { className: 'n-galerie' },
    h('section', { className: 'wrap year' },
      h('h2', { className: 'year-h' }, plakaty ? t.plakaty : p('date').slice(0, 4) || '…'),
      h('section', { className: 'album' },
        !plakaty && h('div', { className: 'album-head' },
          h('h3', { className: 'album-h' }, (pl && p('title_pl')) || p('title') || '…'),
          h('span', { className: 'mono count' }, pocty(images, lang))),
        popis && h('p', { className: 'album-p' }, popis),
        h('ul', { className: plakaty ? 'grid posters' : 'grid photos' }, ...videt.map((i) => {
          const alt = (pl && i.alt_pl) || i.alt;
          return h('li', {},
            h('span', { className: i.video ? 'thumb video' : 'thumb' }, obrazek(props, i.src, alt)),
            alt && h('span', { className: 'cap' }, alt));
        })),
        images.length > videt.length
          && h('button', { type: 'button', className: 'more', onClick: () => nastavit({ vse: true }) }, t.zobrazitVse(images.length)))));
});

/** Stálá stránka; jazyk je daný souborem, takže bez přepínače. */
const stranka = (lang: Jazyk, label: string, nadpis?: string) => sablona((props) =>
  h('div', { className: 'n-stranka' },
    hlavicka(label, nadpis ?? pole(props)('title')),
    h('section', { className: 'wrap body' }, h('div', { className: 'prose' }, props.widgetFor('body')))), { prepinac: false });

CMS.registerPreviewStyle('/admin/nahled.css');
CMS.registerPreviewTemplate('akce', akce);
CMS.registerPreviewTemplate('aktuality', aktualita);
CMS.registerPreviewTemplate('galerie', album);
for (const lang of ['cs', 'pl'] as const) {
  const t = slovnik(lang);
  const pripona = lang === 'pl' ? '-pl' : '';
  CMS.registerPreviewTemplate(`o-spolku${pripona}`, stranka(lang, t.letisteLabel, t.letisteH1));
  CMS.registerPreviewTemplate(`pravidla${pripona}`, stranka(lang, t.pravidlaLabel));
  CMS.registerPreviewTemplate(`ochrana-osobnich-udaju${pripona}`, stranka(lang, t.pravniInfo));
}
