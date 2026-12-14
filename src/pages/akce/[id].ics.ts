import type { APIRoute, GetStaticPaths } from 'astro';
import type { CollectionEntry } from 'astro:content';
import { akce } from '../../lib/obsah';
import { kalendar } from '../../lib/ics';

export const getStaticPaths = (async () => {
  const { all } = await akce();
  return all.map((a) => ({ params: { id: a.id }, props: { a } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = ({ props, site }) => {
  const a = props.a as CollectionEntry<'akce'>;
  return new Response(kalendar([a], site!, a.data.title), { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
};
