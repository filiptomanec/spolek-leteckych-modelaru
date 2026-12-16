import type { APIRoute } from 'astro';
import { akce } from '../lib/obsah';
import { kalendar } from '../lib/ics';
import { jazyk } from '../i18n';

// Celý plán letu jako odběr kalendáře (webcal) nebo jednorázový import.
// Stejný handler slouží i polské verzi /pl/akce.ics (jazyk podle adresy).
export const GET: APIRoute = async ({ site, url }) => {
  const { all } = await akce();
  return new Response(kalendar(all, site!, undefined, jazyk(url)), { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
};
