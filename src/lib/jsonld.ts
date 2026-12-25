// Strukturovaná data (schema.org) pro vyhledávače: spolek a nadcházející akce.
import type { CollectionEntry } from 'astro:content';
import web from '../data/web.json';
import { isoPraha } from './datum';
import { jeObvykleMisto, odkaz, slovnik, type Jazyk } from '../i18n';
import { nazevAkce, poznamkaAkce, mistoAkce } from './obsah';

const k = web.kontakt;

export function spolek(site: URL, lang: Jazyk = 'cs') {
  return {
    '@context': 'https://schema.org',
    '@type': 'SportsOrganization',
    '@id': new URL('/#spolek', site).href,
    name: k.name,
    ...(lang === 'pl' ? { alternateName: slovnik('pl').nazev } : {}),
    url: new URL(odkaz(lang, '/'), site).href,
    logo: new URL('/icon-512.png', site).href,
    image: new URL('/og.jpg', site).href,
    email: k.email,
    telephone: k.phone.replace(/\s/g, ''),
    address: { '@type': 'PostalAddress', streetAddress: k.address.split(',')[0], postalCode: '735 14', addressLocality: 'Orlová', addressCountry: 'CZ' },
    sport: lang === 'pl' ? 'Modelarstwo lotnicze' : 'Letecké modelářství',
    inLanguage: lang,
    ...(k.facebook ? { sameAs: [k.facebook] } : {}),
  };
}

export function akceLd(items: CollectionEntry<'akce'>[], site: URL, lang: Jazyk = 'cs') {
  return items.map((a) => ({
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: nazevAkce(a, lang),
    inLanguage: lang,
    startDate: isoPraha(a.data.start),
    endDate: isoPraha(a.data.start, 3),
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: { '@type': 'Place', name: mistoAkce(a, lang), address: jeObvykleMisto(a.data.place) ? { '@type': 'PostalAddress', addressLocality: 'Bohumín', addressCountry: 'CZ' } : mistoAkce(a, lang) },
    image: new URL(a.data.image ?? '/og.jpg', site).href,
    ...(poznamkaAkce(a, lang) ? { description: poznamkaAkce(a, lang) } : {}),
    organizer: { '@type': 'Organization', name: k.name, url: new URL(odkaz(lang, '/'), site).href },
    url: new URL(odkaz(lang, `/akce/${a.id}/`), site).href,
  }));
}
