// Počasí na klubovém letišti Nová Ves (Vercel Function, GET /api/pocasi).
// Bere data z Open-Meteo (zdarma, bez klíče, licence CC BY 4.0 – na webu je popisek „Data: Open-Meteo.com“).
// Návštěvník se tak nespojuje s cizím serverem a CDN Vercelu odpověď drží 15 minut,
// takže Open-Meteo dostane nejvýš pár dotazů za hodinu bez ohledu na návštěvnost.
const LAT = 49.926, LON = 18.379; // letiště (bod z odkazu na mapu v CMS)

const URL_API = 'https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({
  latitude: String(LAT), longitude: String(LON), timezone: 'Europe/Prague', wind_speed_unit: 'ms', forecast_days: '4',
  current: 'temperature_2m,apparent_temperature,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m,is_day',
  daily: 'weather_code,temperature_2m_max,temperature_2m_min,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant,precipitation_probability_max,sunrise,sunset',
});

const json = (data, status, cache) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache },
});

export default {
  async fetch(request) {
    if (request.method !== 'GET' && request.method !== 'HEAD') return json({ chyba: 'metoda' }, 405, 'no-store');
    try {
      const r = await fetch(URL_API, { signal: AbortSignal.timeout(8000), headers: { Accept: 'application/json' } });
      if (!r.ok) throw new Error('Open-Meteo ' + r.status);
      const d = await r.json();
      const c = d.current, day = d.daily;
      if (!c || !day || !Array.isArray(day.time)) throw new Error('neúplná data');
      const data = {
        cas: c.time,
        ted: {
          teplota: c.temperature_2m, pocitove: c.apparent_temperature, kod: c.weather_code, oblacnost: c.cloud_cover,
          vitr: c.wind_speed_10m, smer: c.wind_direction_10m, narazy: c.wind_gusts_10m, den: c.is_day === 1,
        },
        dny: day.time.map((t, i) => ({
          datum: t, kod: day.weather_code[i], max: day.temperature_2m_max[i], min: day.temperature_2m_min[i],
          vitr: day.wind_speed_10m_max[i], narazy: day.wind_gusts_10m_max[i], smer: day.wind_direction_10m_dominant[i],
          srazky: day.precipitation_probability_max[i], vychod: day.sunrise[i], zapad: day.sunset[i],
        })),
      };
      // CDN 15 min, potom ještě 30 min stará data, než dorazí nová; prohlížeč 5 min.
      return json(data, 200, 'public, max-age=300, s-maxage=900, stale-while-revalidate=1800');
    } catch (e) {
      console.error('pocasi:', e && e.message);
      return json({ chyba: 'nedostupne' }, 502, 'public, max-age=60, s-maxage=60');
    }
  },
};
