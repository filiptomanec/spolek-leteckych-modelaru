// Pomůcky pro data. Akce mají čas jako text „RRRR-MM-DDTHH:mm“ v pražském čase,
// aktuality mají datum (bez času), které YAML načte jako půlnoc UTC.

const DNY = ['NE', 'PO', 'ÚT', 'ST', 'ČT', 'PÁ', 'SO'];
const MESICE = ['ledna', 'února', 'března', 'dubna', 'května', 'června', 'července', 'srpna', 'září', 'října', 'listopadu', 'prosince'];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

const dvoj = (n: number) => String(n).padStart(2, '0');

export function rozlozCas(start: string) {
  const [d, t] = start.split('T');
  const [y, m, day] = d.split('-').map(Number);
  const [hh, mm] = t.split(':').map(Number);
  return { y, m, day, hh, mm, den: DNY[new Date(Date.UTC(y, m - 1, day)).getUTCDay()] };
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
