// Chování při poruše databáze a velikost odpovědí, bez běžícího serveru.
import test from 'node:test';
import assert from 'node:assert/strict';
import server from '../src/index.js';
import { podpis } from '../src/protokol.js';

const KLIC = 'a'.repeat(64), TEST = '0123456789abcdef'.repeat(4), K = '00112233445566aa';
const ted = () => Math.floor(Date.now() / 1000);
const D = { rs: -67, up: 1, rr: 1, bc: 1, hf: 148, nf: 0, md: 0, se: 0, wf: 1, ad: 1, rb: 0, ci: 0, fb: '' };
const rozbita = { prepare: () => ({ bind: () => ({}) }), batch: async () => { throw new Error('D1 nejde'); } };
const radky = (n, h = [-33, 865, 44, 72, 248, 13120]) => Array.from({ length: n }, (_, i) => [Math.floor(ted() / 300) * 300 - (n - 1 - i) * 300, ...h]);
async function posli(cesta, klic, r, { k = K, d = D } = {}) {
  const telo = JSON.stringify({ v: 1, id: 'letiste1', k, t: ted(), fw: '3.0.0', r, d });
  const o = await server.fetch(new Request(`http://x${cesta}`, { method: 'POST', body: telo, headers: { 'X-Podpis': await podpis(klic, telo) } }), { DB: rozbita, KLIC_LETISTE1: KLIC });
  const text = await o.text();
  return { stav: o.status, text, j: JSON.parse(text), podepsano: o.headers.get('x-podpis') === await podpis(klic, `${k}\n${text}`) };
}
console.error = console.warn = () => {};

test('porucha databáze: měření 503, prázdná zpráva podepsaných 200', async () => {
  assert.equal((await posli('/v1/mereni', KLIC, radky(1))).stav, 503);
  const o = await posli('/v1/mereni', KLIC, []);
  assert.equal(o.stav, 200); assert.ok(o.podepsano); assert.equal(o.j.s, 300);
});
test('k velkými písmeny projde', async () => {
  const o = await posli('/v1/mereni', KLIC, [], { k: '00112233445566AA' });
  assert.equal(o.stav, 200); assert.ok(o.podepsano);
});
test('odpověď zkušební adresy se vejde do 1024 bajtů', async () => {
  const dobre = await posli('/v1/zkouska', TEST, radky(24));
  assert.equal(dobre.j.ok, true, dobre.text); assert.equal(dobre.j.radku, 24); assert.ok(dobre.podepsano);
  assert.ok(new TextEncoder().encode(dobre.text).length <= 1024, String(dobre.text.length));
  const spatne = await posli('/v1/zkouska', KLIC, radky(24, [9999, 9999, 9999, 9999, 9999, 99999]), { d: {} });
  assert.equal(spatne.j.ok, false); assert.ok(spatne.j.pocet_chyb > 100);
  assert.ok(new TextEncoder().encode(spatne.text).length <= 1024, String(spatne.text.length));
});
test('zkušební adresa pozná čas mimo násobek 300 a chybějící pole d', async () => {
  const o = await posli('/v1/zkouska', TEST, [[radky(1)[0][0] - 7, 1, 1, 1, 1, 1, 13000]], { d: { ...D, ci: undefined } });
  assert.deepEqual(o.j.chyby.map((x) => x.split(' ')[0]), ['d.ci', 'cas']);
});
