// Zkouška běžícího serveru: KLIC=… node test/provoz.mjs http://127.0.0.1:8799
// Zapisuje do databáze, proto ji nespouštěj proti ostrému serveru.
import assert from 'node:assert/strict';
import http from 'node:http';
import { podpis } from '../src/protokol.js';
const [, , URL_S] = process.argv;
const KLIC = process.env.KLIC, TEST = '0123456789abcdef'.repeat(4);
assert.match(URL_S, /^http:\/\/(127\.0\.0\.1|localhost):/, 'jen místní server');
const ted = () => Math.floor(Date.now() / 1000);
const kod = () => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
const D = { rs: -67, up: 1, rr: 1, bc: 1, hf: 148, nf: 0, md: 0, se: 0, wf: 1, ad: 1, rb: 0, ci: 0, fb: '' };
async function posli(r, { cesta = '/v1/mereni', klic = KLIC, t = ted(), id = 'letiste1', telo, hlavicky = {}, d = D } = {}) {
  const k = kod();
  const b = telo ?? JSON.stringify({ v: 1, id, k, t, fw: '3.0.0', r, d });
  const o = await fetch(URL_S + cesta, { method: 'POST', body: b, headers: { 'Content-Type': 'application/json', 'X-Podpis': await podpis(klic, b), ...hlavicky } });
  const text = await o.text();
  const kk = b.match(/"k":"([0-9a-f]{16})"/)?.[1] ?? k;
  return { stav: o.status, j: JSON.parse(text), podepsano: o.headers.get('x-podpis') === await podpis(klic, `${kk}\n${text}`), delka: o.headers.get('content-length'), text };
}
const cti = async (x) => { const o = await fetch(`${URL_S}/v1/data/${x}`); return { stav: o.status, j: await o.json() }; };
const ok = (n) => console.log('ok  ', n);

const c = Math.floor(ted() / 300) * 300;
let o;
if (process.env.PRAZDNA) { // zvlášť, protože server si odpověď 20 s pamatuje
  o = await cti('ted'); assert.equal(o.stav, 200); assert.equal(o.j.mereni, null);
  for (const x of ['24h', '7d', '30d', '1r']) { o = await cti(x); assert.deepEqual(o.j.body, []); }
  ok('prázdná databáze'); process.exit(0);
}
o = await posli([[c - 300, -33, 865, 44, 72, 248, 13120], [c, -34, 867, 0, 6, null, 13118]]);
assert.equal(o.stav, 200); assert.ok(o.podepsano); assert.equal(o.j.s, 300); assert.equal(o.j.n, 2); assert.equal(o.j.x, 0);
assert.equal(o.delka, String(o.text.length)); assert.ok(Math.abs(o.j.t - ted()) <= 1); ok('běžná zpráva, podepsaná odpověď');
o = await posli([[c, 200, 1, 1, 1, 1, 13000]]); assert.equal(o.stav, 200); ok('duplicitní čas projde');
o = await posli([], { t: 0 }); assert.ok(o.podepsano && o.stav === 200); ok('prázdná zpráva bez času');
o = await posli([[c - 600, 9999, 500, 10, 20, 90, 13000], [5, 1, 1, 1, 1, 1, 1]]); assert.equal(o.j.n, 1); assert.equal(o.j.x, 2); assert.ok(o.podepsano); ok('vadné hodnoty zprávu neodmítnou');
o = await posli(null, { telo: `{"v":1,"id":"letiste1","k":"${kod()}","t":nan,"r":[[` }); assert.equal(o.stav, 200); assert.ok(o.podepsano); ok('rozbitý JSON dostane podepsanou odpověď');
o = await posli([], { klic: TEST }); assert.equal(o.stav, 401); assert.ok(!o.podepsano); ok('zkušební klíč na ostré adrese neplatí');
o = await posli([], { id: 'cizi' }); assert.equal(o.stav, 401); o = await posli([], { id: 'constructor' }); assert.equal(o.stav, 401); ok('neznámé id');
o = await posli([], { hlavicky: { 'X-Podpis': '' } }); assert.equal(o.stav, 401); ok('chybějící podpis');
o = await posli([], { telo: 'x'.repeat(5000) }); assert.equal(o.stav, 413); ok('příliš dlouhá zpráva');
{ // dlouhé tělo bez Content-Length
  const stav = await new Promise((res, rej) => { const q = http.request(`${URL_S}/v1/mereni`, { method: 'POST', headers: { 'Transfer-Encoding': 'chunked' } }, (r) => { r.resume(); res(r.statusCode); }); q.on('error', rej); q.write('a'.repeat(3000)); q.write('b'.repeat(3000)); q.end(); });
  assert.equal(stav, 413); ok('dlouhá zpráva bez uvedené délky'); }
assert.equal((await fetch(`${URL_S}/v1/mereni`)).status, 405); assert.equal((await fetch(`${URL_S}/nic`)).status, 404); assert.equal((await cti('__proto__')).stav, 404); ok('jiné adresy a metody');
o = await posli([[c, 194, 473, 0, 0, null, 13100]], { cesta: '/v1/zkouska', klic: TEST }); assert.equal(o.j.ok, true, JSON.stringify(o.j)); assert.ok(o.podepsano); assert.equal(o.j.rozumim[0].teplota, 19.4); ok('zkušební adresa: správná zpráva');
o = await posli([[c, 19.4, 'x', 0, 0, 0, 13]], { cesta: '/v1/zkouska', klic: KLIC }); assert.equal(o.j.ok, false); assert.ok(o.j.chyby.length >= 4); ok('zkušební adresa: ' + o.j.chyby.length + ' vysvětlených chyb');
if (process.env.SQL) { // příkaz a stáří zprávy, vyžaduje místní databázi
  const { execFileSync } = await import('node:child_process');
  const sql = (q) => JSON.parse(execFileSync('npx', ['cf', 'd1', 'raw', process.env.SQL, '--local', '--sql', q], { encoding: 'utf8' }))[0].results;
  sql("UPDATE stanice SET prikaz_i = 17, prikaz = 'restart', prikaz_zbyva = 2 WHERE id = 'letiste1'");
  o = await posli([], { t: ted() - 5000 }); assert.equal(o.j.c, undefined); ok('stará zpráva příkaz nedostane');
  o = await posli([]); assert.deepEqual(o.j.c, { i: 17, n: 'restart' }); assert.ok(o.podepsano);
  o = await posli([], { d: { ...D, ci: 17 } }); assert.equal(o.j.c, undefined); ok('provedený příkaz se neopakuje');
  o = await posli([]); assert.ok(o.j.c); o = await posli([]); assert.equal(o.j.c, undefined); ok('příkaz se pošle nejvýš 2×');
  await posli([], { t: 0, d: { ...D, rb: 4, rr: 6 } });
  assert.equal(JSON.parse(sql('SELECT start_stav FROM stanice').rows[0][0]).d.rb, 4); ok('zpráva po startu uloží důvod restartu');
  const pred = JSON.stringify(sql('SELECT cas, prijato FROM stanice'));
  await posli([], { t: ted() - 5000 }); assert.equal(JSON.stringify(sql('SELECT cas, prijato FROM stanice')), pred); ok('stará zpráva nepředstírá, že stanice žije');
}
// výpadek: 24 hodin zpět po dávkách 24, posílané později než novější data
const stare = Array.from({ length: 285 }, (_, i) => c - 900 - i * 300).reverse();
for (let i = 0; i < stare.length; i += 24) { o = await posli(stare.slice(i, i + 24).map((x, j) => [x, 10 * (j % 5), 800, 30, 60, j % 2 ? 350 : 10, 13000])); assert.equal(o.j.n, Math.min(24, stare.length - i)); }
ok('doplnění 24 hodin po výpadku');
o = await cti('ted'); assert.deepEqual([o.j.mereni.cas, o.j.mereni.teplota, o.j.mereni.vitr, o.j.mereni.smer], [c, -3.4, 0, null]); ok('poslední měření, první zápis platí: ' + JSON.stringify(o.j));
o = await cti('24h'); assert.ok(o.j.body.length >= 286 && o.j.body.length <= 289, String(o.j.body.length)); assert.equal(o.j.body.at(-1)[8], 13.12); assert.ok(o.j.body.every((b) => b.length === 9)); ok('24h: ' + o.j.body.length + ' bodů, napětí na konci');
o = await cti('7d'); const plna = o.j.body.at(-10); assert.ok(plna[7] === 360 || plna[7] <= 2 || plna[7] >= 358, 'průměr 350 a 10 je sever, vyšlo ' + plna[7]); assert.equal(plna[5], 3); assert.equal(plna[6], 6); assert.deepEqual([plna[2], plna[3]], [0, 4]); assert.equal(plna[8], 13); ok('hodinové souhrny ' + JSON.stringify(plna));
o = await cti('1r'); assert.ok(o.j.body.length >= 2); ok('denní souhrny ' + JSON.stringify(o.j.body));
console.log('VŠE V POŘÁDKU');
