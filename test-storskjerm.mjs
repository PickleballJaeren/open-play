import test from 'node:test';
import assert from 'node:assert/strict';
import { side, merkRunder, erNy, rutenett, skrift, storst, delTabeller, navneliste, pallen, femBeste, fordelResultat, vekt, sluttid, NY, utfall } from './storskjerm.js';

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
  assert.ok(s(6) > 3 && s(7) > 2.3 && s(7, { band: 1 }) <= s(7) && s(12) < s(6));
  // Med fire baner er det bredt nok til at nummeret står ved siden av navnene. Med seks blir navnene større under det.
  const st = (n, mer) => storst({ ...rutenett(n), ...mer }, [{ tegn: 13, linjer: 5.3 }]);
  assert.deepEqual([4, 6, 7].map(n => st(n).ved), [true, false, false]);
  assert.ok(st(4, { hoyde: 60 }).felles > st(4).felles);
});
test('alle spillerne får plass i tabellene, på så få sider som mulig', () => {
  const sider = l => delTabeller(l), ant = l => sider(l).map(s => s.kolonner.map(k => k.map(t => t.rader.length)));
  assert.deepEqual(ant([T(9, true), T(9, true), T(8, true)]), [[[9], [9], [8]]]);
  assert.deepEqual([24, 26, 27, 28, 29].map(n => ant([T(n, true)])[0]), [[[12], [12]], [[13], [13]], [[14], [13]], [[14], [14]], [[12], [12], [5]]]);
  assert.ok(sider([T(26, true)])[0].skala > 0.9 && sider([T(28, true)])[0].skala > 0.85);
  assert.equal(sider([T(8, true), T(8, true), T(8, true), T(8, true)])[0].kolonner.length, 4);
  assert.equal(sider([]).length, 0);
});
test('banene i tabellen står i samme rekkefølge og rutenett som banekortene', () => {
  const B = (n, antall = 5) => Array.from({ length: n }, (_, i) => ({ ...T(antall), bane: i + 1 }));
  for (let n = 1; n <= 8; n++) {
    const s = delTabeller(B(n));
    assert.equal(s.length, 1);
    assert.deepEqual([s[0].nett.kol, s[0].nett.rader], Object.values(rutenett(n)));
    assert.deepEqual(s[0].nett.baner.map(t => t.bane), B(n).map(t => t.bane));
  }
  assert.deepEqual([4, 6, 7].map(n => delTabeller(B(n))[0].skala), [1, 1, 0.76]);
  // Med Americano ved siden av står banene til venstre, fortsatt rad for rad.
  const med = delTabeller([...B(3), T(9, true)]);
  assert.deepEqual([med.length, med[0].nett.kol, med[0].skala, med[0].kolonner.length], [1, 2, 1, 1]);
  for (let n = 1; n <= 10; n++) for (const sosial of [0, 9, 20, 40]) {
    const s = delTabeller([...B(n), ...(sosial ? [T(sosial, true)] : [])]);
    assert.deepEqual(s.flatMap(x => x.nett?.baner.map(t => t.bane) ?? []), B(n).map(t => t.bane));
    assert.equal(s.flatMap(x => x.kolonner.flat()).reduce((t, x) => t + x.rader.length, 0), sosial);
    assert.ok(s.every(x => x.skala >= 0.7));
  }
});
test('de tre beste i Americano fremheves, og lik poengsum på topp gir to vinnere', () => {
  const kl = l => pallen(l.map(([plass, poeng]) => ({ plass, poeng }))).map(x => x.kl);
  assert.deepEqual(kl([[1, 9], [2, 8], [3, 7], [4, 6]]), ['vinner', 'solv', 'bronse', '']);
  assert.deepEqual(kl([[1, 9], [1, 9], [3, 7], [4, 6]]), ['vinner', 'vinner', 'bronse', '']);
  assert.deepEqual(kl([[1, 0], [1, 0]]), ['', '']);
});
test('alle spillerne er med i resultatene, og får plass i høyden', () => {
  const liste = (n, pall) => Array.from({ length: n }, (_, i) => ({ nr: i, kl: pall ? ['vinner', 'solv', 'bronse'][i] ?? '' : '' }));
  for (const lister of [[liste(8)], [liste(40)], [liste(16), liste(20, true)], [9, 9, 8].map(n => liste(n, true)), [liste(20), liste(12, true), liste(8)], [6, 6, 6, 6, 6].map(n => liste(n, true))]) {
    const { rad, skrift, kolonner } = fordelResultat(lister, 40, 95, lister.map(() => 14));
    assert.deepEqual(kolonner.map(k => k.flat()), lister);
    assert.ok(skrift > 0.95 && kolonner.flat().every(k => k.reduce((t, x) => t + vekt(x), 0) * rad <= 40.01));
  }
});
test('de fem beste i Americano vises til slutt, og alle som deler femteplassen, er med', () => {
  const l = (...plasser) => femBeste(plasser.map(plass => ({ plass }))).length;
  assert.deepEqual([l(1, 2, 3, 4, 5, 6, 7), l(1, 2, 3, 4, 5, 5, 5, 8), l(1, 1, 3, 4, 4, 6), l(1, 2, 3)], [5, 7, 5, 3]);
});
test('sluttiden vises bare den dagen treningen er', () => {
  const o = { dato: '2027-01-07', til: '20:00' };
  assert.deepEqual([7, 8].map(d => sluttid(o, new Date(2027, 0, d, 19, 25))), ['Slutt 20.00', '']);
});
test('vinnerne løftes fram på ferdige baner, men ikke ved uavgjort eller strøket kamp', () => {
  assert.deepEqual(utfall({ a: 9, b: 6 }), { a: 'tvvant', b: 'tvtapte' });
  assert.deepEqual(utfall({ a: 4, b: 11 }), { a: 'tvtapte', b: 'tvvant' });
  for (const x of [{ a: 8, b: 8 }, { strok: true }, undefined]) assert.deepEqual(utfall(x), { a: '', b: '' });
});
test('navnene på de påmeldte er så store som plassen tillater, og alle får plass', () => {
  const f = (antall, tegn = 9, bredde = 71) => navneliste({ antall, tegn, bredde, hoyde: 38 });
  assert.equal(f(3).f, f(1).f);
  assert.ok(f(16).f > 1.7 * 2 && f(40).f > 1.7);
  for (let n = 0; n <= 60; n++) for (const tegn of [5, 9, 18]) for (const b of [20, 45, 71, 92]) {
    const x = f(n, tegn, b), kol = Math.max(1, Math.ceil(n / x.rader));
    assert.ok(x.f > 0 && x.rader * x.f * 1.32 <= 38.01 && kol * tegn * 0.62 * x.f + (kol - 1) * 1.6 <= b + 0.01);
  }
});
