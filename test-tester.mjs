import test_ from 'node:test';
import assert from 'node:assert/strict';
import { TESTER, STANDARD, ferdige, poeng, resultat, detaljer, oversikt, sisteTester, scorekort, maal, fokus, lesFelt, grensefeil, vis, pluss, sorterTester, testnavn, nyTest } from './tester.js';
import { OVELSER } from './pamelding.js';

const S = (drop, crosscourt, block, grunnslag) => Object.fromEntries(Object.entries({ drop, crosscourt, block, grunnslag }).filter(([, v]) => v !== undefined).map(([k, verdi]) => [k, { verdi }]));

test_('poengene: snittet av seriene, og dinkene delt på tre', () => {
  assert.equal(poeng('drop', [5, 6, 4, 7, 5]), 5.4);
  assert.equal(poeng('crosscourt', [18, 18, 18]), 6);
  assert.equal(poeng('crosscourt', [30, 30, 30, 30, 30]), 10);
  assert.equal(poeng('block', []), null);
  assert.deepEqual(ferdige('grunnslag', { fh: ['4', '5', '4', '', ''], bh: ['3', '3', '', '', '0'] }), { forsok: [7, 8], fh: [4, 5] });
  assert.deepEqual([vis(5), vis(8.25), pluss(0.4), pluss(-1), pluss(0)], ['5,0', '8,3', '+0,4', '−1,0', '0,0']);
});
test_('resultatet som lagres, og det som ligger bak', () => {
  const d = resultat('drop', { forsok: ['5', '', '0', '7', ''] }), g = resultat('grunnslag', { fh: ['4', '5', '4', '', ''], bh: ['3', '3', '4', '', ''] });
  assert.deepEqual(d, { test: 'drop', verdi: 4, forsok: [5, 0, 7], fh: null });
  assert.deepEqual(g, { test: 'grunnslag', verdi: 7.7, forsok: [7, 8, 8], fh: [4, 5, 4] });
  assert.deepEqual(resultat('block', { verdi: 6.4 }), { test: 'block', verdi: 6.4, forsok: null, fh: null });
  assert.equal(detaljer(d), 'Serier: 5, 0, 7');
  assert.equal(detaljer(g), 'Forehand 4,3 av 5, backhand 3,3 av 5');
  assert.equal(detaljer(resultat('crosscourt', { forsok: ['24', '25', '25', '', ''] })), 'Snitt 24,7 dinker');
  assert.equal(detaljer(resultat('block', { verdi: 6.4 })), '');
});
test_('oversikt, og gamle tester er ikke med', () => {
  const r = (dato, verdi, tid = 1, t = 'drop') => ({ test: t, dato, verdi, tid }), l = sorterTester([r('2027-01-07', 8), r('2026-12-01', 5), r('2027-01-07', 7, 0), r('2027-01-08', 9, 1, 'block'), r('2027-01-09', 52, 1, 'shot'), r('2027-01-09', 12, 1, 'dink')]);
  const o = oversikt(l, 'drop');
  assert.equal(l.length, 4);
  assert.deepEqual([o.alle.length, o.siste.verdi, o.forrige.verdi, o.beste], [3, 8, 7, true]);
  assert.equal(oversikt(l, 'grunnslag'), null);
  assert.deepEqual(Object.entries(sisteTester(l)).map(([k, x]) => [k, x.verdi]), [['drop', 8], ['block', 9]]);
  assert.deepEqual(['dink', 'volley', 'shot', 'drop'].map(nyTest), ['crosscourt', 'block', 'drop', 'drop']);
  assert.equal(testnavn(['dink', 'shot']), 'Dink-rally og 3rd shot / transition');
});
test_('scorekortet', () => {
  assert.equal(scorekort(S(5.4, 8.2, 6.4)), null);
  assert.deepEqual(scorekort(S(5.4, 8.2, 6.4, 7.6)), { sum: 27.6, navn: 'Under utvikling', neste: { navn: 'På mål', mangler: 0.4 } });
  assert.deepEqual([[0, 0, 0, 0], [5, 5, 5, 5], [7, 7, 7, 7], [8.5, 8.5, 8.5, 8.5], [10, 9, 9, 9]].map(x => scorekort(S(...x)).navn), ['Grunnarbeid', 'Under utvikling', 'På mål', 'Sterk', 'Svært sterk']);
  assert.equal(scorekort(S(10, 10, 10, 10)).neste, null);
});
test_('fokus: høyst to, den svakeste først', () => {
  const f = (...x) => fokus(S(...x)).map(y => [y.test.id, y.maal]);
  assert.deepEqual(f(5.4, 8.2, 6.4, 7.6), [['drop', 6.5], ['block', 7.5]]);
  assert.deepEqual(f(5, 4, 3, 2), [['grunnslag', 3], ['block', 4]]);
  assert.deepEqual(f(9, 8, 8.5, 7), [['grunnslag', 8]]);
  assert.deepEqual(f(9), []);
  assert.deepEqual(f(5), [['drop', 6]]);
  assert.deepEqual(f(10, 10, 10, 10), []);
  assert.deepEqual(f(), []);
  assert.equal(maal(9.6), 10);
  assert.ok(TESTER.every(t => OVELSER.some(o => o.id === t.ovelse)));
});
test_('det admin skriver, og grensene', () => {
  assert.deepEqual([lesFelt('drop', ' 6,4 '), lesFelt('crosscourt', '24,6'), lesFelt('drop', '')], [{ verdi: 6.4 }, { verdi: 8.2 }, null]);
  for (const [t, v] of [['drop', '6,45'], ['drop', '11'], ['drop', '-1'], ['drop', 'a'], ['crosscourt', '31']]) assert.throws(() => lesFelt(t, v));
  assert.equal(grensefeil(STANDARD), null);
  assert.match(grensefeil([20, 20, 34, 37]), /høyere grense/);
  assert.match(grensefeil([20, 28, 34, 41]), /1 til 40/);
  assert.match(grensefeil([20, NaN, 34, 37]), /hele tall/);
});
