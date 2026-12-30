// Podoba zpráv mezi stanicí a serverem. Musí přesně odpovídat kapitole 3
// v docs/meteostanice/doporuceni-pro-chatgpt.md. Nic tu nesahá na síť ani databázi.

export const MAX_TELO = 4096;
export const MAX_RADKU = 24;
export const NEJSTARSI_CAS = 1767225600; // 1. 1. 2026
export const NAPRED = 600; // o kolik sekund smí být měření v budoucnosti

const enc = new TextEncoder();

/** HMAC-SHA256 jako 64 malých hexadecimálních znaků. Klíč se bere přímo jako text. */
export async function podpis(klic, data) {
  const k = await crypto.subtle.importKey('raw', enc.encode(klic), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const s = await crypto.subtle.sign('HMAC', k, typeof data === 'string' ? enc.encode(data) : data);
  return [...new Uint8Array(s)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Ověření podpisu v konstantním čase. */
export async function overPodpis(klic, data, hex) {
  if (typeof hex !== 'string' || !/^[0-9a-f]{64}$/.test(hex)) return false;
  const k = await crypto.subtle.importKey('raw', enc.encode(klic), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const bajty = Uint8Array.from(hex.match(/../g), (x) => parseInt(x, 16));
  return crypto.subtle.verify('HMAC', k, bajty, typeof data === 'string' ? enc.encode(data) : data);
}

/** id a k se hledají přímo v textu, aby server uměl podepsaně odpovědět i na poškozenou zprávu. */
export function hlavicka(text) {
  return {
    id: text.match(/"id":"([a-z0-9_-]{1,32})"/)?.[1] ?? null,
    k: text.match(/"k":"([0-9a-fA-F]{16})"/)?.[1] ?? null,
  };
}

// Pořadí hodnot v řádku za časem a jejich povolené meze.
export const VELICINY = [
  ['teplota', -400, 600],
  ['vlhkost', 0, 1000],
  ['vitr', 0, 600],
  ['naraz', 0, 750],
  ['smer', 1, 360],
  ['baterie', 2500, 36000], // 36 V je nejvíc, co stanice přes svůj dělič 1:11 změří
];

/**
 * Zkontroluje řádky měření. Vadný řádek vynechá, vadnou hodnotu nahradí null.
 * @returns {{ radky: Array<{cas:number}&Record<string,number|null>>, chyby: string[] }}
 */
export function zkontrolujRadky(r, ted) {
  const radky = [];
  const chyby = [];
  if (!Array.isArray(r)) return { radky, chyby: ['pole "r" chybi nebo neni seznam'] };
  if (r.length > MAX_RADKU) chyby.push(`radku je ${r.length}, nejvys ${MAX_RADKU}; zbytek se vynechal`);
  const videno = new Set();
  r.slice(0, MAX_RADKU).forEach((x, i) => {
    const kde = `radek ${i + 1}`;
    if (!Array.isArray(x) || x.length < 7) return void chyby.push(`${kde}: ma mit 7 hodnot`);
    const cas = x[0];
    if (!Number.isInteger(cas)) return void chyby.push(`${kde}: cas neni cele cislo`);
    if (cas < NEJSTARSI_CAS) return void chyby.push(`${kde}: cas ${cas} je pred rokem 2026 (maji to byt sekundy UTC)`);
    if (cas > ted + NAPRED) return void chyby.push(`${kde}: cas ${cas} je v budoucnosti (server ma ${ted})`);
    if (videno.has(cas)) return void chyby.push(`${kde}: cas ${cas} uz ve zprave je`);
    videno.add(cas);
    const radek = { cas };
    VELICINY.forEach(([nazev, min, max], j) => {
      const h = x[j + 1];
      radek[nazev] = null;
      if (h === null) return;
      if (typeof h !== 'number' || !Number.isFinite(h)) return void chyby.push(`${kde}: ${nazev} neni cislo ani null`);
      const c = Math.round(h);
      if (c < min || c > max) return void chyby.push(`${kde}: ${nazev} ${h} je mimo meze ${min} az ${max}`);
      radek[nazev] = c;
    });
    radky.push(radek);
  });
  return { radky, chyby };
}

/** Rosný bod (Magnus, koeficienty WMO 17,62 a 243,12). */
export function rosnyBod(t, rh) {
  if (t === null || rh === null || rh <= 0) return null;
  const g = Math.log(rh / 100) + (17.62 * t) / (243.12 + t);
  return Math.round(((243.12 * g) / (17.62 - g)) * 10) / 10;
}
