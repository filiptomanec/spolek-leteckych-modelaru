import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import { misto, slovnik, type Jazyk } from '../i18n';
import { dnesPraha } from './datum';

/**
 * Položka seznamu aktualit: buď aktualita, nebo akce zaškrtnutá „i do aktualit“ (pozvánka napsaná přímo k akci).
 * Obě mají stejný tvar dat, takže karty, úvod i stránkování s nimi zacházejí stejně.
 */
export interface Zprava {
  id: string;
  /** Česká adresa detailu: „/aktuality/<id>/“ nebo „/akce/<id>/“ (polská přes odkaz()). */
  cesta: string;
  body?: string;
  /** Začátek akce „RRRR-MM-DDTHH:mm“ – jen u akcí. */
  start?: string;
  /** Je text v polštině? U aktuality stačí polský nadpis, u akce s textem musí být i polský text. */
  pl: boolean;
  data: {
    title: string;
    title_pl?: string;
    body_pl?: string;
    date: Date;
    category: string;
    /** Titulní fotka: vlastní, u aktuality s albem jinak první fotka alba. */
    image?: string;
    album?: string;
  };
}

/** Má akce vlastní text nebo fotku (pozvánku)? Do aktualit ale patří jen se zaškrtnutým do_aktualit. */
export const maPozvanku = (a: CollectionEntry<'akce'>) => !!(a.body?.trim() || a.data.image);

/** Akce jako položka aktualit. Bez data vložení se použije den akce. */
export function akceJakoZprava(a: CollectionEntry<'akce'>): Zprava {
  const text = !!a.body?.trim();
  return {
    id: a.id,
    cesta: `/akce/${a.id}/`,
    body: a.body,
    start: a.data.start,
    pl: !!a.data.title_pl && (!text || !!a.data.body_pl?.trim()),
    data: {
      title: a.data.title,
      title_pl: a.data.title_pl,
      body_pl: a.data.body_pl,
      date: a.data.date ?? new Date(`${a.data.start.slice(0, 10)}T00:00:00Z`),
      category: 'Pozvánka',
      image: a.data.image,
    },
  };
}

/** Album z galerie podle pole album u aktuality. Smazané nebo prázdné album se tiše vynechá, aby nespadlo sestavení. */
export async function najdiAlbum(id?: string): Promise<CollectionEntry<'galerie'> | undefined> {
  if (!id) return undefined;
  const album = (await getCollection('galerie')).find((a) => a.id === id || a.filePath?.endsWith(`/${id}.md`));
  return album?.data.images.length ? album : undefined;
}

/** „8 fotek · 1 video“ */
export function obsahAlba(album: CollectionEntry<'galerie'>, lang: Jazyk) {
  const t = slovnik(lang);
  const videi = album.data.images.filter((i) => i.video).length;
  const fotek = album.data.images.length - videi;
  return [fotek && t.pocetFotek(fotek), videi && t.pocetVidei(videi)].filter(Boolean).join(' · ');
}

/** Aktuality spolu s akcemi, které má správce zaškrtnuté „i do aktualit“, od nejnověji vložené. */
export async function aktuality(): Promise<Zprava[]> {
  const posty = await getCollection('aktuality', ({ data }) => !data.draft);
  const pozvanky = (await getCollection('akce')).filter((a) => a.data.do_aktualit);
  const zpravy = await Promise.all(posty.map(async (p): Promise<Zprava> => {
    const album = await najdiAlbum(p.data.album);
    const data = { ...p.data, image: p.data.image ?? album?.data.images[0].src, album: album?.id };
    return { id: p.id, cesta: `/aktuality/${p.id}/`, body: p.body, pl: !!p.data.title_pl, data };
  }));
  const all: Zprava[] = [
    ...zpravy,
    ...pozvanky.map(akceJakoZprava),
  ];
  return all.sort((a, b) => b.data.date.getTime() - a.data.date.getTime() || b.id.localeCompare(a.id));
}

/**
 * Akce rozdělené na nadcházející a proběhlé podle data sestavení webu.
 * Web je statický, takže stránka v prohlížeči navíc skryje akce, které mezitím proběhly
 * (viz AkceTimeline – data-day), a nasazení se má jednou denně přestavět.
 */
export async function akce() {
  const all = (await getCollection('akce')).sort((a, b) => a.data.start.localeCompare(b.data.start));
  const dnes = dnesPraha();
  return {
    all,
    nadchazejici: all.filter((a) => a.data.start.slice(0, 10) >= dnes),
    probehle: all.filter((a) => a.data.start.slice(0, 10) < dnes).reverse(),
  };
}

// ---------- Jazykové verze obsahu (polský web pod /pl/) ----------

export const nazevAkce = (a: CollectionEntry<'akce'>, lang: Jazyk) => (lang === 'pl' && a.data.title_pl) || a.data.title;
export const poznamkaAkce = (a: CollectionEntry<'akce'>, lang: Jazyk) => (lang === 'pl' && a.data.note_pl) || a.data.note;
export const mistoAkce = (a: CollectionEntry<'akce'>, lang: Jazyk) => misto(lang, a.data.place);

/** Má aktualita text v daném jazyce? Čeština vždy; polština podle Zprava.pl. */
export const prelozena = (p: Zprava, lang: Jazyk) => lang === 'cs' || p.pl;
type SNazvem = { data: { title: string; title_pl?: string } };
export const nazevAktuality = (p: SNazvem, lang: Jazyk) => (lang === 'pl' && p.data.title_pl) || p.data.title;
/** Nadpis je česky (na polském webu chybí polský nadpis) – pro atribut lang. */
export const nazevCesky = (p: SNazvem, lang: Jazyk) => lang === 'pl' && !p.data.title_pl;

/** Stálá stránka v daném jazyce (polská ze složky pl/), jinak česká. */
export async function stranka(id: string, lang: Jazyk) {
  const s = (lang === 'pl' && (await getEntry('stranky', `pl/${id}`))) || (await getEntry('stranky', id));
  if (!s) throw new Error(`Chybí src/content/stranky/${id}.md`);
  return s;
}

/** Cesty k detailům aktualit (sdílí česká i polská stránka). Stránkování prochází i pozvánky u akcí. */
export async function cestyAktualit() {
  const posty = await aktuality();
  const entries = new Map((await getCollection('aktuality')).map((e) => [e.id, e]));
  return posty.flatMap((z, i) => {
    const post = z.cesta.startsWith('/aktuality/') && entries.get(z.id);
    return post ? [{ params: { id: z.id }, props: { post, zprava: z, novejsi: posty[i - 1], starsi: posty[i + 1] } }] : [];
  });
}

/** Cesty k detailům akcí (sdílí česká i polská stránka). Stránkování podle data akce. */
export async function cestyAkci() {
  const { all } = await akce();
  return all.map((a, i) => ({ params: { id: a.id }, props: { a, drivejsi: all[i - 1], pozdejsi: all[i + 1] } }));
}
