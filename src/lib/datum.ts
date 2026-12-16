// Pomůcky pro data. Akce mají čas jako text „RRRR-MM-DDTHH:mm“ v pražském čase,
// aktuality mají datum (bez času), které YAML načte jako půlnoc UTC.

const DNY = ['NE', 'PO', 'ÚT', 'ST', 'ČT', 'PÁ', 'SO'];
const DNY_PL = ['ND', 'PN', 'WT', 'ŚR', 'CZ', 'PT', 'SO'];
const MESICE = ['ledna', 'února', 'března', 'dubna', 'května', 'června', 'července', 'srpna', 'září', 'října', 'listopadu', 'prosince'];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

const dvoj = (n: number) => String(n).padStart(2, '0');

export function rozlozCas(start: string, lang: 'cs' | 'pl' = 'cs') {
  const [d, t] = start.split('T');
  const [y, m, day] = d.split('-').map(Number);
  const [hh, mm] = t.split(':').map(Number);
  return { y, m, day, hh, mm, den: (lang === 'pl' ? DNY_PL : DNY)[new Date(Date.UTC(y, m - 1, day)).getUTCDay()] };
}

/** „PÁ 1.1.2027 · 12:00“ */
export function casAkce(start: string) {
  const c = rozlozCas(start);
  return `${c.den} ${c.day}.${c.m}.${c.y} · ${c.hh}:${dvoj(c.mm)}`;
}

/** „1. ledna 2027“ */
export function datumSlovy(start: string) {
  const c = rozlozCas(start);
  return `${c.day}. ${MESICE[c.m - 1]} ${c.y}`;
}

export const mesicRimsky = (start: string) => ROMAN[rozlozCas(start).m - 1];

/** Dnešní datum v Praze jako „RRRR-MM-DD“ – pro porovnání s akcemi. */
export function dnesPraha(now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Prague' }).format(now);
}

/** Datum aktuality „1.1.2027“ */
export function datumKratce(d: Date) {
  return `${d.getUTCDate()}.${d.getUTCMonth() + 1}.${d.getUTCFullYear()}`;
}

/** Datum aktuality do atributu <time datetime> */
export const isoDen = (d: Date) => d.toISOString().slice(0, 10);

/** Pražský čas „RRRR-MM-DDTHH:mm“ → ISO 8601 s posunem, např. „2027-01-01T12:00:00+01:00“ (pro JSON-LD). */
export function isoPraha(start: string, plusHodin = 0) {
  const c = rozlozCas(start);
  const naivni = Date.UTC(c.y, c.m - 1, c.day, c.hh + plusHodin, c.mm);
  const f = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Prague', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
  const p = Object.fromEntries(f.formatToParts(new Date(naivni)).map((x) => [x.type, Number(x.value)]));
  const posun = Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - naivni) / 60000);
  const d = new Date(naivni);
  const znak = posun >= 0 ? '+' : '-';
  return `${d.getUTCFullYear()}-${dvoj(d.getUTCMonth() + 1)}-${dvoj(d.getUTCDate())}T${dvoj(d.getUTCHours())}:${dvoj(d.getUTCMinutes())}:00${znak}${dvoj(Math.floor(Math.abs(posun) / 60))}:${dvoj(Math.abs(posun) % 60)}`;
}
