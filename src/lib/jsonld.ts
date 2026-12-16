// Strukturovaná data (schema.org) pro vyhledávače: spolek a nadcházející akce.
import type { CollectionEntry } from 'astro:content';
import web from '../data/web.json';
import { isoPraha } from './datum';

const k = web.kontakt;

export function spolek(site: URL) {
  return {
    '@context': 'https://schema.org',
    '@type': 'SportsOrganization',
    '@id': new URL('/#spolek', site).href,
    name: k.name,
    url: new URL('/', site).href,
    logo: new URL('/icon-512.png', site).href,
    image: new URL('/og.jpg', site).href,
    email: k.email,
    telephone: k.phone.replace(/\s/g, ''),
    address: { '@type': 'PostalAddress', streetAddress: k.address.split(',')[0], postalCode: '735 14', addressLocality: 'Orlová', addressCountry: 'CZ' },
    sport: 'Letecké modelářství',
    ...(k.facebook ? { sameAs: [k.facebook] } : {}),
  };
}

export function akceLd(items: CollectionEntry<'akce'>[], site: URL) {
  return items.map((a) => ({
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: a.data.title,
    startDate: isoPraha(a.data.start),
    endDate: isoPraha(a.data.start, 3),
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: { '@type': 'Place', name: a.data.place, address: { '@type': 'PostalAddress', addressLocality: 'Bohumín', addressCountry: 'CZ' } },
    image: new URL('/og.jpg', site).href,
    ...(a.data.note ? { description: a.data.note } : {}),
    organizer: { '@type': 'Organization', name: k.name, url: new URL('/', site).href },
    url: new URL('/akce/', site).href,
  }));
}
