import { getCollection } from 'astro:content';
import { dnesPraha } from './datum';

export async function aktuality() {
  const all = await getCollection('aktuality', ({ data }) => !data.draft);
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
