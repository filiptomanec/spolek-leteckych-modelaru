// Příjem dat z meteostanice na letišti a jejich čtení pro web.
//   POST /v1/mereni            zpráva stanice (podepsaná), odpověď je také podepsaná
//   POST /v1/zkouska           totéž se zkušebním klíčem: nic neukládá, ale vysvětlí, co je špatně
//   GET  /v1/data/ted          poslední měření
//   GET  /v1/data/24h|7d|30d|1r  historie pro grafy
import { MAX_TELO, NAPRED, hlavicka, overPodpis, podpis, rosnyBod, zkontrolujRadky } from './protokol.js';
import { dalsiPulnoc, pulnoc } from './cas.js';

/** Která stanice má který klíč (tajná proměnná Workeru). */
const KLICE = { letiste1: 'KLIC_LETISTE1' };
/** Veřejný zkušební klíč z dokumentace. Platí jen pro /v1/zkouska. */
const ZKUSEBNI_KLIC = '0123456789abcdef'.repeat(4);

const ROZSAHY = {
  '24h': { tabulka: 'mereni', delka: 86400, krok: 300, posun: 0, cache: 60 },
  '7d': { tabulka: 'hodiny', delka: 7 * 86400, krok: 3600, posun: 1800, cache: 600 },
  '30d': { tabulka: 'hodiny', delka: 30 * 86400, krok: 3600, posun: 1800, cache: 1800 },
  '1r': { tabulka: 'dny', delka: 366 * 86400, krok: 86400, posun: 43200, cache: 3600 },
};

const ted = () => Math.floor(Date.now() / 1000);

function json(data, status = 200, hlavicky = {}) {
  const telo = new TextEncoder().encode(JSON.stringify(data));
  return new Response(telo, {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8', 'Content-Length': String(telo.length),
      'Cache-Control': 'no-store, no-transform', 'X-Content-Type-Options': 'nosniff', ...hlavicky,
    },
  });
}

/** Odpověď pro stanici: podpis = HMAC(klíč, k + "\n" + tělo). */
async function podepsane(klic, k, data) {
  return json(data, 200, { 'X-Podpis': await podpis(klic, `${k}\n${JSON.stringify(data)}`) });
}

/** Přečte tělo nejvýš do limitu, delší zprávu odmítne dřív, než se celá načte. */
async function nactiTelo(request) {
  if (Number(request.headers.get('content-length') ?? 0) > MAX_TELO) return null;
  if (!request.body) return new Uint8Array();
  const casti = [];
  let delka = 0;
  for await (const cast of request.body) {
    delka += cast.byteLength;
    if (delka > MAX_TELO) return null;
    casti.push(cast);
  }
  const telo = new Uint8Array(delka);
  let i = 0;
  for (const c of casti) { telo.set(c, i); i += c.byteLength; }
  return telo;
}

const cti = (text) => { try { return JSON.parse(text); } catch { return null; } };
const cislo = (x) => (Number.isFinite(x) ? Math.trunc(x) : 0);

// ---------- příjem ----------

async function prijmi(request, env) {
  const telo = await nactiTelo(request);
  if (!telo) return json({ chyba: `zprava je delsi nez ${MAX_TELO} bajtu` }, 413);
  const text = new TextDecoder().decode(telo);
  const { id, k } = hlavicka(text);
  const klic = id && Object.hasOwn(KLICE, id) ? env[KLICE[id]] : null;
  if (!klic) return json({ chyba: 'nezname id stanice' }, 401);
  const prijatyPodpis = request.headers.get('x-podpis');
  if (!prijatyPodpis) return json({ chyba: 'chybi hlavicka X-Podpis' }, 401);
  if (!(await overPodpis(klic, telo, prijatyPodpis))) return json({ chyba: 'podpis nesedi' }, 401);
  if (!k) return json({ chyba: 'chybi pole k (16 malych hexadecimalnich znaku)' }, 400);

  // Odsud je zpráva od naší stanice. Odpověď je vždy 200 a podepsaná, i když je obsah vadný,
  // aby stanice pokaždé dostala čas a případný příkaz.
  const nyni = ted();
  const zprava = cti(text);
  const { radky, chyby } = zkontrolujRadky(zprava?.r, nyni);
  if (chyby.length) console.warn(JSON.stringify({ udalost: 'vadna data', id, chyby: chyby.slice(0, 5) }));

  const casStanice = cislo(zprava?.t);
  const cerstva = Math.abs(casStanice - nyni) <= NAPRED; // stará zachycená zpráva nesmí předstírat, že stanice žije
  const prikazy = [];
  if (radky.length) {
    const vloz = env.DB.prepare(`INSERT OR IGNORE INTO mereni
      (stanice, cas, teplota, vlhkost, vitr, naraz, smer, baterie, prijato) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const x of radky) prikazy.push(vloz.bind(id, x.cas, x.teplota, x.vlhkost, x.vitr, x.naraz, x.smer, x.baterie, nyni));
    prikazy.push(...souhrny(env.DB, id, radky.map((x) => x.cas)));
  }
  if (cerstva) {
    prikazy.push(env.DB.prepare('UPDATE stanice SET prijato = ?1, cas = ?2, fw = ?3, stav = ?4 WHERE id = ?5 AND (cas IS NULL OR cas < ?2)')
      .bind(nyni, casStanice, String(zprava?.fw ?? '').slice(0, 15), JSON.stringify(zprava?.d ?? null).slice(0, 1000), id));
  } else if (zprava?.t === 0) {
    // První zpráva po startu nese důvod restartu a počítadla poruch. Ukládá se zvlášť, protože bez času nejde poznat, jestli není stará.
    prikazy.push(env.DB.prepare('UPDATE stanice SET start_prijato = ?1, start_stav = ?2 WHERE id = ?3')
      .bind(nyni, JSON.stringify({ fw: zprava.fw ?? null, d: zprava.d ?? null }).slice(0, 1000), id));
  }
  prikazy.push(env.DB.prepare('SELECT interval_s, prikaz_i, prikaz, prikaz_zbyva FROM stanice WHERE id = ?').bind(id));

  const odpoved = { t: ted(), s: 300, n: radky.length, x: chyby.length };
  try {
    const nastaveni = (await env.DB.batch(prikazy)).at(-1).results[0];
    odpoved.s = nastaveni?.interval_s ?? 300;
    if ((cerstva || zprava?.t === 0) && nastaveni?.prikaz && nastaveni.prikaz_zbyva > 0 && nastaveni.prikaz_i > cislo(zprava?.d?.ci)) {
      await env.DB.prepare('UPDATE stanice SET prikaz_zbyva = prikaz_zbyva - 1 WHERE id = ? AND prikaz_zbyva > 0').bind(id).run();
      odpoved.c = { i: nastaveni.prikaz_i, n: nastaveni.prikaz };
    }
  } catch (e) {
    // S měřeními vrátí 503, stanice si je nechá a zkusí prázdnou zprávu. Na tu server odpoví i bez databáze,
    // aby stanice poruchu databáze nepovažovala za ztrátu spojení a nerestartovala router.
    if (radky.length) throw e;
    console.error(JSON.stringify({ udalost: 'databaze nejde', id, zprava: String(e?.message ?? e) }));
  }
  return podepsane(klic, k, odpoved);
}

const SMER = 'SUM(CASE WHEN smer IS NOT NULL THEN sin(radians(smer)) END), SUM(CASE WHEN smer IS NOT NULL THEN cos(radians(smer)) END)';

/** Přepočítá hodiny a dny, kterých se nová měření týkají. Funguje i pro data doplněná po výpadku. */
function souhrny(db, id, casy) {
  // cas měření je konec intervalu, takže 12:00 patří ještě do hodiny od 11:00.
  const hodiny = [...new Set(casy.map((c) => Math.floor((c - 1) / 3600) * 3600))];
  const dny = [...new Set(hodiny.map(pulnoc))];
  const h = db.prepare(`INSERT OR REPLACE INTO hodiny
    (stanice, cas, n, teplota, teplota_min, teplota_max, vlhkost, vitr, naraz, sx, sy, baterie_min)
    SELECT ?1, ?2, COUNT(*), AVG(teplota), MIN(teplota), MAX(teplota), AVG(vlhkost), AVG(vitr), MAX(naraz), ${SMER}, MIN(baterie)
    FROM mereni WHERE stanice = ?1 AND cas > ?2 AND cas <= ?2 + 3600 HAVING COUNT(*) > 0`);
  const d = db.prepare(`INSERT OR REPLACE INTO dny
    (stanice, cas, n, teplota, teplota_min, teplota_max, vlhkost, vitr, naraz, sx, sy, baterie_min)
    SELECT ?1, ?2, SUM(n), AVG(teplota), MIN(teplota_min), MAX(teplota_max), AVG(vlhkost), AVG(vitr), MAX(naraz), SUM(sx), SUM(sy), MIN(baterie_min)
    FROM hodiny WHERE stanice = ?1 AND cas >= ?2 AND cas < ?3 HAVING COUNT(*) > 0`);
  return [...hodiny.map((c) => h.bind(id, c)), ...dny.map((c) => d.bind(id, c, dalsiPulnoc(c)))];
}

// ---------- zkouška pro vývoj programu ----------

async function zkouska(request) {
  const telo = await nactiTelo(request);
  if (!telo) return json({ ok: false, chyby: [`zprava je delsi nez ${MAX_TELO} bajtu`] }, 413);
  const text = new TextDecoder().decode(telo);
  const chyby = [];
  const prijaty = request.headers.get('x-podpis');
  const ocekavany = await podpis(ZKUSEBNI_KLIC, telo);
  if (!prijaty) chyby.push('chybi hlavicka X-Podpis');
  else if (prijaty !== ocekavany) chyby.push('podpis nesedi (zkusebni klic je 0123456789abcdef ctyrikrat za sebou, pouzity primo jako text)');
  const { id, k } = hlavicka(text);
  if (!id) chyby.push('nenaslo se pole id, presne ve tvaru "id":"letiste1"');
  if (!k) chyby.push('nenaslo se pole k: 16 malych hexadecimalnich znaku');
  const zprava = cti(text);
  if (!zprava || typeof zprava !== 'object') chyby.push('telo neni platny JSON');
  else {
    if (zprava.v !== 1) chyby.push('pole v ma byt 1');
    if (!Number.isInteger(zprava.t)) chyby.push('pole t ma byt cele cislo (0, kdyz stanice cas nezna)');
    else if (zprava.t !== 0 && Math.abs(zprava.t - ted()) > NAPRED) chyby.push(`cas t se od serveru lisi o ${zprava.t - ted()} s`);
    if (typeof zprava.fw !== 'string') chyby.push('pole fw ma byt text');
    if (!zprava.d || typeof zprava.d !== 'object') chyby.push('chybi pole d');
    else {
      for (const p of ['rs', 'up', 'rr', 'bc', 'hf', 'nf', 'md', 'se', 'wf', 'ad', 'rb', 'ci']) if (!Number.isInteger(zprava.d[p])) chyby.push(`d.${p} ma byt cele cislo`);
      if (typeof zprava.d.fb !== 'string') chyby.push('d.fb ma byt text');
    }
  }
  if (telo.length > 2048) chyby.push(`telo ma ${telo.length} bajtu, nejvys 2048`);
  const { radky, chyby: chybyRadku } = zkontrolujRadky(zprava?.r, ted());
  chyby.push(...chybyRadku);
  for (const x of radky) if (x.cas % 300) chyby.push(`cas ${x.cas} neni nasobek 300 (konec petiminutoveho intervalu)`);
  // Jen prvních pár položek, aby se odpověď vešla do 1024 bajtů jako na ostré adrese.
  const data = {
    t: ted(), s: 300, ok: chyby.length === 0, pocet_chyb: chyby.length, chyby: chyby.slice(0, 4),
    delka_tela: telo.length, prijaty_podpis: prijaty, ocekavany_podpis: ocekavany,
    radku: radky.length, rozumim: radky.slice(0, 2).map((x) => ({ cas_utc: new Date(x.cas * 1000).toISOString(), ...lidsky(x) })),
  };
  return k ? podepsane(ZKUSEBNI_KLIC, k, data) : json(data);
}

// ---------- čtení pro web ----------

const des = (x, d = 1) => (x === null || x === undefined ? null : Math.round(x * 10 ** (d - 1)) / 10 ** d);
const volty = (mv) => (mv === null || mv === undefined ? null : Math.round(mv / 10) / 100);
const smerPo = (s, sever) => (s === null || s === undefined ? null : ((((Math.round(s) + sever) % 360) + 360) % 360) || 360);

/** Celá čísla z databáze převede na °C, %, m/s, stupně a volty a použije opravy stanice. */
function lidsky(x, { sever = 0, koef_vitru = 1 } = {}) {
  return {
    teplota: des(x.teplota), vlhkost: des(x.vlhkost),
    vitr: x.vitr === null ? null : des(x.vitr * koef_vitru), naraz: x.naraz === null ? null : des(x.naraz * koef_vitru),
    smer: smerPo(x.smer, sever), baterie: volty(x.baterie),
  };
}

const ID_WEBU = 'letiste1';

async function posledni(env) {
  const [s, m] = await env.DB.batch([
    env.DB.prepare('SELECT nazev, interval_s, sever, koef_vitru, stav FROM stanice WHERE id = ?').bind(ID_WEBU),
    env.DB.prepare('SELECT * FROM mereni WHERE stanice = ? ORDER BY cas DESC LIMIT 1').bind(ID_WEBU),
  ]);
  const st = s.results[0];
  const x = m.results[0];
  if (!x) return { ted: ted(), mereni: null };
  const hodnoty = lidsky(x, st);
  return {
    ted: ted(), interval: st.interval_s, rezim: cislo(cti(st.stav ?? 'null')?.md),
    mereni: { cas: x.cas, ...hodnoty, rosny_bod: rosnyBod(hodnoty.teplota, hodnoty.vlhkost) },
  };
}

/** Body grafu: [cas, teplota, teplota_min, teplota_max, vlhkost, vitr, naraz, smer, baterie]. Nové hodnoty přidávat jen na konec. Napětí je u hodin a dnů nejnižší. */
async function historie(env, r) {
  const od = ted() - r.delka;
  const sloupce = r.tabulka === 'mereni'
    ? 'cas, teplota, teplota AS tmin, teplota AS tmax, vlhkost, vitr, naraz, smer, NULL AS sx, NULL AS sy, baterie'
    : 'cas, teplota, teplota_min AS tmin, teplota_max AS tmax, vlhkost, vitr, naraz, NULL AS smer, sx, sy, baterie_min AS baterie';
  const [s, m] = await env.DB.batch([
    env.DB.prepare('SELECT sever, koef_vitru FROM stanice WHERE id = ?').bind(ID_WEBU),
    env.DB.prepare(`SELECT ${sloupce} FROM ${r.tabulka} WHERE stanice = ? AND cas >= ? ORDER BY cas`).bind(ID_WEBU, od),
  ]);
  const { sever, koef_vitru: kv } = s.results[0] ?? { sever: 0, koef_vitru: 1 };
  return {
    ted: ted(), krok: r.krok,
    body: m.results.map((x) => {
      const smer = x.smer ?? (x.sx === null || Math.hypot(x.sx, x.sy) < 0.01 ? null : (Math.atan2(x.sx, x.sy) * 180) / Math.PI);
      return [x.cas + r.posun, des(x.teplota), des(x.tmin), des(x.tmax), des(x.vlhkost),
        x.vitr === null ? null : des(x.vitr * kv), x.naraz === null ? null : des(x.naraz * kv), smerPo(smer, sever), volty(x.baterie)];
    }),
  };
}

// Krátká paměť v rámci jedné instance. Chrání denní limit čtení databáze, na kterém závisí i zápis stanice.
const pamet = new Map();

async function data(env, nazev) {
  const r = Object.hasOwn(ROZSAHY, nazev) ? ROZSAHY[nazev] : null;
  if (!r && nazev !== 'ted') return json({ chyba: 'neznamy rozsah' }, 404);
  const doba = r ? r.cache : 20;
  const ulozene = pamet.get(nazev);
  let obsah = ulozene?.obsah;
  if (!ulozene || ulozene.do <= Date.now()) {
    obsah = r ? await historie(env, r) : await posledni(env);
    pamet.set(nazev, { obsah, do: Date.now() + doba * 1000 });
  }
  return json(obsah, 200, { 'Cache-Control': `public, max-age=${doba}` });
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    try {
      if (request.method === 'POST' && pathname === '/v1/mereni') return await prijmi(request, env);
      if (request.method === 'POST' && pathname === '/v1/zkouska') return await zkouska(request);
      if (request.method === 'GET' && pathname.startsWith('/v1/data/')) return await data(env, pathname.slice(9));
      if (request.method === 'GET' && pathname === '/') return json({ sluzba: 'Meteostanice: prijem dat bezi', t: ted() });
      if (pathname === '/v1/mereni' || pathname === '/v1/zkouska') return json({ chyba: 'pouzij metodu POST' }, 405, { Allow: 'POST' });
      return json({ chyba: 'neznama adresa' }, 404);
    } catch (e) {
      console.error(JSON.stringify({ udalost: 'chyba', cesta: pathname, zprava: String(e?.message ?? e) }));
      return json({ chyba: 'server ma docasnou poruchu' }, 503);
    }
  },
};
