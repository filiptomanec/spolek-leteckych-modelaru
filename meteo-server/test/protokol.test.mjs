import test from 'node:test';
import assert from 'node:assert/strict';
import { hlavicka, overPodpis, podpis, rosnyBod, zkontrolujRadky } from '../src/protokol.js';
import { dalsiPulnoc, pulnoc } from '../src/cas.js';

const KLIC = '0123456789abcdef'.repeat(4);
const K = '00112233445566aa';
const ZPRAVA = '{"v":1,"id":"letiste1","k":"00112233445566aa","t":1798452305,"fw":"3.0.0","r":[[1798452000,-33,865,44,72,248,13120],[1798452300,-34,867,0,6,null,13118]],"d":{"rs":-67,"up":123456,"rr":1,"bc":12,"hf":148,"nf":0,"md":0,"se":0,"wf":1,"ad":0,"rb":0,"ci":0,"fb":""}}';
const TED = 1798452305;

test('kontrolní podpisy z dokumentace', async () => {
  assert.equal(new TextEncoder().encode(ZPRAVA).length, 261);
  assert.equal(await podpis(KLIC, ZPRAVA), '05302c33346c12820af2de35f5fe520ea0b3847b4785b6bc05c717fa939f2879');
  assert.equal(await podpis(KLIC, `${K}\n{"t":1798452306,"s":300}`), 'cb33b046722ff9f09b5d587193cff9a6e895208e34aa7a9f54a86ea5b575636e');
  assert.equal(await podpis(KLIC, `GET\n/v1/fw/letiste1/3.0.1\nletiste1\n${K}`), '7bec5e5af8b008e5331a7fbe804c27bf333431c8aaa86ccddf22aa74739be33e');
});
test('ověření podpisu', async () => {
  const p = await podpis(KLIC, ZPRAVA);
  assert.equal(await overPodpis(KLIC, ZPRAVA, p), true);
  assert.equal(await overPodpis(KLIC, ZPRAVA + ' ', p), false);
  for (const x of [null, '', 'xyz', p.toUpperCase(), p.slice(1), p + '0']) assert.equal(await overPodpis(KLIC, ZPRAVA, x), false);
});
test('id a k i z poškozené zprávy', () => {
  assert.deepEqual(hlavicka(ZPRAVA.slice(0, 80)), { id: 'letiste1', k: K });
  assert.deepEqual(hlavicka('nesmysl'), { id: null, k: null });
});
test('řádky: platné, null, meze, časy', () => {
  const { radky, chyby } = zkontrolujRadky(JSON.parse(ZPRAVA).r, TED);
  assert.equal(chyby.length, 0);
  assert.deepEqual(radky[1], { cas: 1798452300, teplota: -34, vlhkost: 867, vitr: 0, naraz: 6, smer: null, baterie: 13118 });
  const v = zkontrolujRadky([
    [1798452000, 9999, 500, 10, 20, 0, 13000], // teplota a směr mimo meze → null, zbytek platí
    [1798452000, 1, 1, 1, 1, 1, 13000],        // stejný čas podruhé
    [TED + 5000, 1, 1, 1, 1, 1, 13000],        // budoucnost
    [0, 1, 1, 1, 1, 1, 13000], [1, 2], 'x', null, ['a', 1, 1, 1, 1, 1, 1],
  ], TED);
  assert.equal(v.radky.length, 1);
  assert.deepEqual([v.radky[0].teplota, v.radky[0].smer, v.radky[0].vlhkost], [null, null, 500]);
  assert.equal(v.chyby.length, 9);
  assert.equal(zkontrolujRadky(undefined, TED).radky.length, 0);
  assert.equal(zkontrolujRadky(Array.from({ length: 30 }, (_, i) => [1798440000 + i * 300, 1, 1, 1, 1, 1, 13000]), TED).radky.length, 24);
});
test('napětí: baterie nad 20 V projde, nesmysl ne', () => {
  const u = (mv) => zkontrolujRadky([[1798452000, 1, 1, 1, 1, 1, mv]], TED);
  for (const mv of [11288, 20475, 25200, 36000]) { assert.equal(u(mv).radky[0].baterie, mv); assert.equal(u(mv).chyby.length, 0); }
  for (const mv of [0, 2499, 36001]) { assert.equal(u(mv).radky[0].baterie, null); assert.equal(u(mv).chyby.length, 1); }
});
test('rosný bod', () => {
  assert.equal(rosnyBod(25, 10), -8.8);
  assert.equal(rosnyBod(19.4, 47.3), 7.9);
  assert.equal(rosnyBod(null, 50), null);
  assert.equal(rosnyBod(10, 0), null);
});
test('místní půlnoc včetně změny času', () => {
  const u = (s) => Date.parse(s) / 1000;
  assert.equal(pulnoc(u('2026-12-28T10:00:00Z')), u('2026-12-27T23:00:00Z'));
  assert.equal(pulnoc(u('2026-12-27T23:00:00Z')), u('2026-12-27T23:00:00Z'));
  assert.equal(pulnoc(u('2027-07-01T21:59:59Z')), u('2027-06-30T22:00:00Z'));
  assert.equal(pulnoc(u('2027-03-28T12:00:00Z')), u('2027-03-27T23:00:00Z')); // jaro, den má 23 h
  assert.equal(dalsiPulnoc(u('2027-03-27T23:00:00Z')), u('2027-03-28T22:00:00Z'));
  assert.equal(pulnoc(u('2027-10-31T12:00:00Z')), u('2027-10-30T22:00:00Z')); // podzim, den má 25 h
  assert.equal(dalsiPulnoc(u('2027-10-30T22:00:00Z')), u('2027-10-31T23:00:00Z'));
});
