import test from 'node:test';
import assert from 'node:assert/strict';
import { byttId, endredeFelter, nyttMerke, SLETTET } from './rydd.js';

class Tid { constructor() { this.navn = 'dina-hagen'; } }

test('en slettet spiller byttes ut overalt, og resten står urørt', () => {
  const tid = new Tid();
  const runde = { sone: 'niva', nr: 1, sist: '1-1', opprettet: tid, hviler: ['dina-hagen'], resultat: { '1-1': { a: 9, b: 6 } },
    kamper: [{ bane: 1, a: ['dina-hagen', 'cato-moe'], b: ['x', 'y'], hviler: 'dina-hagen' }, { bane: 2, a: ['p', 'q'], b: ['r', 's'] }] };
  const kopi = structuredClone({ ...runde, opprettet: null });
  const ut = endredeFelter(runde, 'dina-hagen', 'slettet-1');
  assert.deepEqual(Object.keys(ut).sort(), ['hviler', 'kamper']);
  assert.deepEqual(ut.kamper[0], { bane: 1, a: ['slettet-1', 'cato-moe'], b: ['x', 'y'], hviler: 'slettet-1' });
  assert.equal(ut.kamper[1], runde.kamper[1]);
  assert.deepEqual({ ...runde, opprettet: null }, kopi);
  assert.equal(byttId(tid, 'dina-hagen', 'z'), tid);
});
test('dokumenter der spilleren ikke er nevnt, skrives ikke', () => {
  assert.equal(endredeFelter({ a: ['dina-hagensen'], b: null, c: { d: 'dina' } }, 'dina-hagen', 'z'), null);
});
test('resultatet i en trening', () => {
  const okt = { niva: { status: 'ferdig', resultat: [{ id: 'a-a', til: 1010 }, { id: 'b-b', til: 990 }] }, teknikk: { grupper: [{ ovelse: 'dink', baner: [{ bane: '6A', spillere: ['a-a', 'c-c'] }] }] }, sosial: null };
  const ut = endredeFelter(okt, 'a-a', 'z');
  assert.equal(JSON.stringify(ut).includes('a-a'), false);
  assert.equal(ut.niva.resultat[1].id, 'b-b');
});
test('merket sier ingenting om spilleren', () => {
  assert.ok(nyttMerke().startsWith(SLETTET) && nyttMerke() !== nyttMerke());
});
