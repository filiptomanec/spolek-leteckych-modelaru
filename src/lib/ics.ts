import type { CollectionEntry } from 'astro:content';
import { odkaz, slovnik, type Jazyk } from '../i18n';
import { nazevAkce, poznamkaAkce, mistoAkce } from './obsah';

// Jednoduchý iCalendar (RFC 5545). Čas je místní pražský (TZID), délku akce neznáme – 3 hodiny.
const TZ = 'Europe/Prague';
const VTIMEZONE = [
  'BEGIN:VTIMEZONE', `TZID:${TZ}`,
  'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
  'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
  'END:VTIMEZONE',
];

// Konce řádků (i samotné CR) → \n, ostatní řídicí znaky pryč, aby text nemohl založit novou vlastnost.
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n?|\n/g, '\\n').replace(/[\u0000-\u001f\u007f]/g, '');
const local = (start: string) => start.replace(/[-:]/g, '') + '00';

function konec(start: string) {
  const [d, t] = start.split('T');
  const [y, m, day] = d.split('-').map(Number);
  const [hh, mm] = t.split(':').map(Number);
  const e = new Date(Date.UTC(y, m - 1, day, hh + 3, mm));
  return e.toISOString().slice(0, 16).replace(/[-:]/g, '') + '00';
}

/** Zalomí řádky na 75 oktetů, jak chce RFC 5545. */
function fold(line: string) {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const out: string[] = [];
  let cur = '';
  let len = 0;
  for (const ch of line) {
    const l = new TextEncoder().encode(ch).length;
    if (len + l > (out.length ? 74 : 75)) { out.push(cur); cur = ''; len = 0; }
    cur += ch; len += l;
  }
  out.push(cur);
  return out.join('\r\n ');
}

export function kalendar(items: CollectionEntry<'akce'>[], site: URL, name?: string, lang: Jazyk = 'cs') {
  name ??= slovnik(lang).nazev;
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//Spolek leteckych modelaru//Plan letu//${lang.toUpperCase()}`, 'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${esc(name)}`, `X-WR-TIMEZONE:${TZ}`,
    // Doporučený interval obnovy pro odebírané kalendáře (Apple: X-PUBLISHED-TTL, RFC 7986: REFRESH-INTERVAL).
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H',
    ...VTIMEZONE,
  ];
  for (const a of items) {
    lines.push(
      'BEGIN:VEVENT',
      // UID je pro oba jazyky stejné: jde o tutéž akci.
      `UID:${a.id}@spolekleteckychmodelaru.cz`,
      `DTSTAMP:${stamp}`,
      `DTSTART;TZID=${TZ}:${local(a.data.start)}`,
      `DTEND;TZID=${TZ}:${konec(a.data.start)}`,
      `SUMMARY:${esc(nazevAkce(a, lang))}`,
      `LOCATION:${esc(mistoAkce(a, lang))}`,
      ...(poznamkaAkce(a, lang) ? [`DESCRIPTION:${esc(poznamkaAkce(a, lang)!)}`] : []),
      `URL:${new URL(odkaz(lang, `/akce/${a.id}/`), site)}`,
      // Připomínka den předem ve stejný čas. Převezme ji iPhone/Mac (u odběru jen s vypnutým „Odstranit upozornění“)
      // a ICSx⁵ na Androidu; Google Kalendář připomínky z cizích kalendářů ignoruje.
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(nazevAkce(a, lang))}`, 'TRIGGER:-P1D', 'END:VALARM',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
