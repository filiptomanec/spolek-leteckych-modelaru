import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import { misto, type Jazyk } from '../i18n';
import { dnesPraha } from './datum';

/** Datum, podle kterého se aktualita řadí: konání akce, a když chybí, datum vložení. */
export const datumRazeni = (p: CollectionEntry<'aktuality'>) => p.data.event_date ?? p.data.date;

export async function aktuality() {
  const all = await getCollection('aktuality', ({ data }) => !data.draft);
  return all.sort((a, b) => datumRazeni(b).getTime() - datumRazeni(a).getTime() || b.id.localeCompare(a.id));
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

/** Má aktualita text v daném jazyce? Čeština vždy; polština jen s vyplněným polským nadpisem. */
export const prelozena = (p: CollectionEntry<'aktuality'>, lang: Jazyk) => lang === 'cs' || !!p.data.title_pl;
export const nazevAktuality = (p: CollectionEntry<'aktuality'>, lang: Jazyk) => (lang === 'pl' && p.data.title_pl) || p.data.title;

/** Stálá stránka v daném jazyce (polská ze složky pl/), jinak česká. */
export async function stranka(id: string, lang: Jazyk) {
  const s = (lang === 'pl' && (await getEntry('stranky', `pl/${id}`))) || (await getEntry('stranky', id));
  if (!s) throw new Error(`Chybí src/content/stranky/${id}.md`);
  return s;
}

/** Cesty k detailům aktualit (sdílí česká i polská stránka). */
export async function cestyAktualit() {
  const posty = await aktuality();
  return posty.map((post, i) => ({ params: { id: post.id }, props: { post, novejsi: posty[i - 1], starsi: posty[i + 1] } }));
}
