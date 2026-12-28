// Měření z meteostanice na letišti (Vercel Function, GET /api/meteo?co=ted|24h|7d|30d|1r).
// Data přijímá a ukládá samostatný server na Cloudflare (složka meteo-server). Web je čte přes tuto funkci,
// takže se návštěvník nespojuje s cizím serverem a CDN Vercelu drží odpověď v mezipaměti.
const SERVER = 'https://meteostanice.house-engine.workers.dev/v1/data/';
const DOBA = { ted: 60, '24h': 120, '7d': 600, '30d': 1800, '1r': 3600 }; // sekundy v CDN

const json = (data, status, cache) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache },
});

/** Vymyšlená data pro posouzení vzhledu. Jen v náhledu a při vývoji, na ostrém webu nejdou zapnout. */
function ukazka(co) {
  const ted = Math.floor(Date.now() / 1000);
  const den = (c) => Math.sin(((c % 86400) / 86400) * 2 * Math.PI - 2.2);
  const sum = (c, k) => { const x = Math.sin(c * 12.9898 + k) * 43758.5453; return x - Math.floor(x); };
  const d1 = (x) => Math.round(x * 10) / 10;
  const bod = (c, siroky) => {
    const vitr = Math.max(0, 3 + 2 * Math.sin(c / 30000) + 1.2 * den(c) + sum(c, 1) * 1.2);
    const t = 3 + 5 * Math.sin(c / 2.6e6) + 3.5 * den(c) + sum(c, 2) * 0.4;
    return [c, d1(t), d1(t - siroky), d1(t + siroky), d1(78 - 12 * den(c)), d1(vitr), d1(vitr * 1.5 + sum(c, 3) * 1.5), Math.round(250 + 50 * Math.sin(c / 40000)) % 360 || 360,
      Math.round((13.2 + 0.25 * den(c) + sum(c, 4) * 0.02) * 100) / 100];
  };
  if (co === 'ted') {
    const c = Math.floor((ted - 60) / 300) * 300, b = bod(c, 0);
    return { ted, interval: 300, rezim: 0, ukazka: true, mereni: { cas: c, teplota: b[1], vlhkost: b[4], vitr: b[5], naraz: b[6], smer: b[7], baterie: b[8], rosny_bod: d1(b[1] - 3.4) } };
  }
  const [krok, delka, siroky] = { '24h': [300, 86400, 0], '7d': [3600, 7 * 86400, 0.6], '30d': [3600, 30 * 86400, 0.6], '1r': [86400, 366 * 86400, 5] }[co];
  const body = [];
  for (let c = Math.ceil((ted - delka) / krok) * krok; c <= ted; c += krok) {
    if (co === '24h' && c > ted - 40000 && c < ted - 32000) continue; // ukázka výpadku
    body.push(bod(c, siroky));
  }
  return { ted, krok, ukazka: true, body };
}

export default {
  async fetch(request) {
    if (request.method !== 'GET' && request.method !== 'HEAD') return json({ chyba: 'metoda' }, 405, 'no-store');
    const dotaz = new URL(request.url, 'http://localhost').searchParams;
    const co = dotaz.get('co') ?? 'ted';
    if (!Object.hasOwn(DOBA, co)) return json({ chyba: 'rozsah' }, 400, 'public, max-age=300');
    if (dotaz.has('ukazka') && process.env.VERCEL_ENV !== 'production') return json(ukazka(co), 200, 'no-store');
    try {
      const r = await fetch(SERVER + co, { signal: AbortSignal.timeout(8000), headers: { Accept: 'application/json' } });
      if (!r.ok) throw new Error('server ' + r.status);
      return json(await r.json(), 200, `public, max-age=30, s-maxage=${DOBA[co]}, stale-while-revalidate=${DOBA[co]}`);
    } catch (e) {
      console.error('meteo:', e && e.message);
      return json({ chyba: 'nedostupne' }, 502, 'public, max-age=30, s-maxage=30');
    }
  },
};
