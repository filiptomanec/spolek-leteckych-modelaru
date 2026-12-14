import type { APIRoute } from 'astro';
import { akce } from '../lib/obsah';
import { kalendar } from '../lib/ics';

// Celý plán letu jako odběr kalendáře (webcal) nebo jednorázový import.
export const GET: APIRoute = async ({ site }) => {
  const { all } = await akce();
  return new Response(kalendar(all, site!), { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
};
