import test_ from 'node:test';
import assert from 'node:assert/strict';
import { STANDARD, snitt, prosent, nivaFor, tilNeste, oversikt, resultat, lesFelt, grensefeil, vis, enhet, test, sorterTester } from './tester.js';

test_('snitt, prosent og nivå, som i 1 vs 1', () => {
  assert.equal(snitt(['11', '14', '9', '15', '13']), 12.4);
  assert.equal(snitt(['10', '', '0']), 5);
  assert.equal(snitt(['', '']), null);
  assert.equal(prosent(13), 52);
  assert.deepEqual([0, 4.9, 5, 9.9, 10, 17, 40].map(v => nivaFor(v, STANDARD.dink)), [1, 1, 2, 2, 3, 4, 4]);
  assert.deepEqual([24, 25, 45, 65].map(v => nivaFor(v, STANDARD.shot)), [1, 2, 3, 4]);
  assert.deepEqual(tilNeste(12.4, STANDARD.dink), { niva: 4, mangler: 4.6 });
  assert.equal(tilNeste(17, STANDARD.dink), null);
});
test_('resultatet som lagres', () => {
  assert.deepEqual(resultat('dink', { forsok: ['11', '', '12'] }, STANDARD.dink), { test: 'dink', verdi: 11.5, niva: 3, forsok: [11, 12], truffet: null });
  assert.deepEqual(resultat('volley', { verdi: 7.2 }, STANDARD.volley), { test: 'volley', verdi: 7.2, niva: 2, forsok: null, truffet: null });
  assert.deepEqual(resultat('shot', { truffet: 0 }, STANDARD.shot), { test: 'shot', verdi: 0, niva: 1, forsok: null, truffet: 0 });
});
test_('oversikt over én test', () => {
  const r = (dato, verdi, tid = 1, t = 'dink') => ({ test: t, dato, verdi, tid }), l = sorterTester([r('2027-01-07', 12), r('2026-12-01', 9), r('2027-01-07', 11, 0), r('2027-01-08', 50, 1, 'shot')]);
  const o = oversikt(l, 'dink');
  assert.deepEqual([o.alle.length, o.siste.verdi, o.forrige.verdi, o.beste], [3, 12, 11, true]);
  assert.equal(oversikt(l, 'volley'), null);
  assert.equal(oversikt([r('2027-01-01', 9), r('2027-01-02', 9)], 'dink').beste, false);
});
test_('det admin skriver, og grensene', () => {
  assert.deepEqual([lesFelt('dink', ' 12,4 '), lesFelt('shot', '13'), lesFelt('dink', '')], [{ verdi: 12.4 }, { truffet: 13 }, null]);
  for (const [t, v] of [['dink', '12,45'], ['dink', '-1'], ['dink', 'a'], ['shot', '26'], ['shot', '5,5']]) assert.throws(() => lesFelt(t, v));
  assert.equal(grensefeil(STANDARD), null);
  assert.match(grensefeil({ ...STANDARD, dink: [5, 5, 17] }), /Dink-rally/);
  assert.match(grensefeil({ ...STANDARD, shot: [25, 45, 101] }), /1 til 100/);
  assert.match(grensefeil({ ...STANDARD, volley: [4, NaN, 13] }), /hele tall/);
  assert.deepEqual([vis(test('shot'), 52), vis(test('dink'), 12), enhet(test('dink'), 4.6)], ['52 %', '12', '4,6 dinker']);
  assert.equal(enhet(test('dink'), 1), '1 dink');
});
