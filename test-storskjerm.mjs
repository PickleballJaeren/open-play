import test from 'node:test';
import assert from 'node:assert/strict';
import { side, merkRunder, erNy, rutenett, skrift, delTabeller, sluttid, NY } from './storskjerm.js';

const T = (antall, smal = false) => ({ smal, rader: Array.from({ length: antall }, (_, i) => i) });
test('banene kommer tilbake mellom hver tabell, 20 sekunder på hver', () => {
  const vis = (s, sider) => side(0, s * 1000, sider);
  assert.deepEqual([0, 19, 20, 39, 40].map(s => vis(s, 1)), [0, 0, null, null, 0]);
  assert.deepEqual([0, 20, 40, 60, 80].map(s => vis(s, 2)), [0, null, 1, null, 0]);
  assert.equal(vis(5, 0), null);
});
test('en runde er ny i ett minutt, men ikke når skjermen åpnes midt i den', () => {
  const naa = 1e9, laget = t => ({ id: 'niva-3', opprettet: { toMillis: () => t } });
  const a = merkRunder(null, { niva: laget(naa - 5 * NY), sosial: undefined }, naa);
  assert.deepEqual([erNy(a.niva, naa), erNy(a.sosial, naa)], [false, false]);
  assert.ok(erNy(merkRunder(null, { niva: laget(naa - 1000) }, naa).niva, naa));
  const b = merkRunder(a, { niva: { id: 'niva-4' }, sosial: { id: 'sosial-1' } }, naa + 10);
  assert.ok(erNy(b.niva, naa + 20) && erNy(b.sosial, naa + 20));
  const c = merkRunder(b, { niva: { id: 'niva-4' }, sosial: { id: 'sosial-1' } }, naa + 50e3);
  assert.equal(c.niva, b.niva);
  assert.equal(erNy(c.niva, naa + 10 + NY), false);
});
test('rutenettet og skriften', () => {
  assert.deepEqual([1, 3, 4, 6, 7, 8, 10, 12].map(n => Object.values(rutenett(n)).join('x')), ['1x1', '3x1', '2x2', '3x2', '4x2', '4x2', '5x2', '4x3']);
  const s = (n, mer = {}) => skrift({ ...rutenett(n), ...mer }, 14, 5.3);
  assert.ok(s(6) > 2.4 && s(7) > 2.3 && s(7, { band: 1 }) <= s(7) && s(12) < s(6));
});
test('alle spillerne får plass i tabellene, på så få sider som mulig', () => {
  const sider = l => delTabeller(l), ant = l => sider(l).map(s => s.kolonner.map(k => k.map(t => t.rader.length)));
  assert.deepEqual(ant([T(9, true), T(9, true), T(8, true)]), [[[9], [9], [8]]]);
  assert.deepEqual(ant([T(4), T(4), T(5), T(9, true)]), [[[4, 4], [5], [9]]]);
  assert.deepEqual(ant([T(26, true)]), [[[12], [12], [2]]]);
  assert.equal(sider([T(8, true), T(8, true), T(8, true), T(8, true)])[0].kolonner.length, 4);
  assert.deepEqual([sider(Array.from({ length: 7 }, () => T(4))).length, sider([]).length], [1, 0]);
  for (let baner = 1; baner <= 10; baner++) for (const sosial of [0, 9, 20, 40]) {
    const l = [...Array.from({ length: baner }, () => T(5)), ...(sosial ? [T(sosial, true)] : [])], s = sider(l);
    assert.equal(s.flatMap(x => x.kolonner.flat(2)).reduce((t, x) => t + x.rader.length, 0), baner * 5 + sosial);
    assert.ok(s.every(x => x.kolonner.length <= 4 && x.skala >= 0.77));
  }
});
test('tiden som er igjen', () => {
  const o = { dato: '2027-01-07', til: '20:00' }, t = (h, m, d = 7) => sluttid(o, new Date(2027, 0, d, h, m));
  assert.deepEqual([t(19, 25), t(18, 0), t(18, 30), t(20, 5), t(19, 0, 8)], ['Slutt 20.00, 35 min igjen', 'Slutt 20.00, 2 t igjen', 'Slutt 20.00, 1 t 30 min igjen', 'Slutt 20.00', '']);
});
