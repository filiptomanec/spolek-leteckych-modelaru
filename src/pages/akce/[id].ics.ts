import type { APIRoute, GetStaticPaths } from 'astro';
import type { CollectionEntry } from 'astro:content';
import { akce } from '../../lib/obsah';
import { kalendar } from '../../lib/ics';
import { jazyk } from '../../i18n';
import { nazevAkce } from '../../lib/obsah';

export const getStaticPaths = (async () => {
  const { all } = await akce();
  return all.map((a) => ({ params: { id: a.id }, props: { a } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = ({ props, site, url }) => {
  const a = props.a as CollectionEntry<'akce'>;
  const lang = jazyk(url);
  return new Response(kalendar([a], site!, nazevAkce(a, lang), lang), { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
};
