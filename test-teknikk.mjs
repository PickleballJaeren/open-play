import test from 'node:test';
import assert from 'node:assert/strict';
import { settOpp, oppdater, endret, sluttbaner, resultat, allround, bytt, halve, lesRatinger, medPlass } from './teknikk.js';

const P = (ovelse, ...ider) => ider.map(id => ({ id, ovelse })), R = { a: 1100, b: 1050, c: 1000, d: 950, e: 900 };
const rating = id => R[id] ?? 1000, start = (...x) => settOpp(x.flat(), [6, 7], rating, () => 0.5);
const navn = g => g.baner.map(b => `${b.bane}:${b.spillere.join('')}`);

test('best rating øverst, to per halve bane, og ekstra spiller nederst', () => {
  assert.deepEqual(halve([7, 6]), ['6A', '6B', '7A', '7B']);
  assert.deepEqual(navn(start(P('dink', 'd', 'c', 'b', 'a')).grupper[0]), ['6A:ab', '6B:cd']);
  assert.deepEqual(navn(start(P('dink', 'e', 'd', 'c', 'b', 'a')).grupper[0]), ['6A:ab', '6B:cde']);
});
test('flere øvelser deler banene, og en alene står uten motspiller', () => {
  const r = start(P('dink', 'a', 'b', 'c', 'd', 'e', 'f'), P('singles', 'g', 'h'), P('drop', 'i'));
  assert.deepEqual(r.grupper.map(navn), [['6A:ab', '6B:cf', '7A:de'], ['7B:gh']]);
  assert.deepEqual(r.uten, ['i']);
  assert.match(start(P('dink', 'a'), P('drop', 'b')).feil, /minst to/);
  assert.match(settOpp(P('dink', 'a', 'b'), [], rating).feil, /ingen baner/);
  const mange = ['dink', 'volley', 'drop'].flatMap((o, i) => P(o, `${i}x`, `${i}y`));
  assert.match(settOpp(mange, [6], rating).feil, /3 kategorier/);
});
test('plassen står etter banen, og hver kategori begynner på 1', () => {
  const [dink, singles, alene] = start(P('dink', 'a', 'b', 'c', 'd'), P('singles', 'g', 'h', 'i', 'j')).grupper.concat({ ovelse: 'drop', baner: [{ bane: '8A', spillere: ['x', 'y'] }] });
  assert.deepEqual([dink, singles].map(g => g.baner.map(b => medPlass(g, b.bane))), [['6A (1)', '6B (2)'], ['7A (1)', '7B (2)']]);
  // Har kategorien bare én bane, eller er den borte, står banen alene.
  assert.deepEqual([medPlass(alene, '8A'), medPlass(dink, '9A'), medPlass(undefined, '6A')], ['8A', '9A', '6A']);
});
test('ingen forsvinner, og for få baner gir flere per bane', () => {
  for (let n = 2; n <= 28; n++) for (const baner of [[1], [1, 2], [1, 2, 3, 4, 5, 6, 7]]) {
    const ider = Array.from({ length: n }, (_, i) => `s${i}`), g = settOpp(P('dink', ...ider), baner, rating).grupper[0];
    assert.deepEqual(g.baner.flatMap(b => b.spillere).sort(), [...ider].sort());
    const s = g.baner.map(b => b.spillere.length);
    assert.ok(s.every(x => x >= 2) && Math.max(...s) - Math.min(...s) <= 1, `${n}: ${s}`);
  }
});
test('sene spillere og spillere som går', () => {
  const g = start(P('dink', 'a', 'b', 'c', 'd')).grupper;
  assert.deepEqual(endret(g, P('dink', 'a', 'b', 'c', 'd')), { nye: [], borte: [] });
  assert.deepEqual(navn(oppdater(g, P('dink', 'a', 'b', 'c', 'd', 'x'), [6, 7]).grupper[0]), ['6A:ab', '6B:cdx']);
  assert.deepEqual(navn(oppdater(g, P('dink', 'a', 'b', 'c', 'd', 'x', 'y'), [6, 7]).grupper[0]), ['6A:ab', '6B:cd', '7A:xy']);
  assert.deepEqual(navn(oppdater(g, P('dink', 'a', 'b'), [6, 7]).grupper[0]), ['6A:ab']);
  const fem = start(P('dink', 'a', 'b', 'c', 'd', 'e')).grupper;
  assert.deepEqual(navn(oppdater(fem, P('dink', 'b', 'c', 'd', 'e'), [6, 7]).grupper[0]), ['6A:bc', '6B:de']);
  assert.deepEqual(navn(oppdater(g, P('dink', 'a', 'c', 'd'), [6, 7]).grupper[0]), ['6A:acd']);
  assert.deepEqual(navn(oppdater(g, P('dink', 'a'), [6, 7]).grupper[0]), ['6A:a']);
  const ny = oppdater(g, [...P('dink', 'a', 'b', 'c', 'd'), ...P('singles', 'x', 'y'), ...P('drop', 'z')], [6, 7]);
  assert.deepEqual([ny.grupper.map(navn)[1], ny.uten], [['7A:xy'], ['z']]);
  assert.deepEqual(navn(bytt(g, 'a', 'd')[0]), ['6A:db', '6B:ca']);
  assert.deepEqual(navn(g[0]), ['6A:ab', '6B:cd']);
});
test('sluttbaner og resultat', () => {
  const g = start(P('dink', 'a', 'b', 'c', 'd')).grupper;
  assert.deepEqual([...sluttbaner(g[0], ['c', 'a', 'd', 'b'])], [['c', '6A'], ['a', '6A'], ['d', '6B'], ['b', '6B']]);
  const ny = resultat(g, { dink: ['c', 'a', 'd', 'b'] }, () => ({}));
  assert.deepEqual(ny.map(x => [x.id, x.start, x.slutt, x.vei, x.til - x.fra]), [['c', '6B', '6A', 1, 20], ['a', '6A', '6A', 0, 20], ['d', '6B', '6B', 0, -20], ['b', '6A', '6B', -1, -20]]);
  assert.deepEqual(ny[0].teknikk, { rating: { soft: 1020 }, antall: { dink: 1 } });
  assert.equal(ny[0].foer, null);
  const gammel = resultat(g, { dink: ['c', 'a', 'd', 'b'] }, () => ({ teknikk: { rating: { soft: 1000, power: 1100 }, antall: { dink: 5 } } }));
  assert.equal(gammel[0].til, 1010);
  assert.deepEqual(gammel[0].teknikk, { rating: { soft: 1010, power: 1100 }, antall: { dink: 6 } });
  assert.deepEqual(resultat(g, {}, () => ({})), []);
});
test('Volley teller med gangene fra øvelsene den er slått sammen av', () => {
  const g = start(P('volley', 'a', 'b', 'c', 'd')).grupper, felt = { rating: { power: 1000 }, antall: { reset: 3, drive: 2 } };
  const ny = resultat(g, { volley: ['c', 'a', 'd', 'b'] }, () => ({ teknikk: felt }));
  assert.equal(ny[0].til, 1010);
  assert.deepEqual(ny[0].teknikk, { rating: { power: 1010 }, antall: { reset: 3, drive: 2, volley: 1 } });
  assert.deepEqual(resultat(start(P('grunnslag', 'a', 'b', 'c', 'd')).grupper, { grunnslag: ['a', 'b', 'c', 'd'] }, () => ({}))[0].teknikk, { rating: { grunnslag: 1020 }, antall: { grunnslag: 1 } });
});
test('én halv bane gir ingen rating', () => {
  const r = resultat(start(P('dink', 'a', 'b')).grupper, { dink: ['b', 'a'] }, () => ({}));
  assert.ok(r.every(x => x.til === x.fra && x.teknikk === null));
});
test('allround krever tre kategorier', () => {
  assert.equal(allround({ teknikk: { rating: { soft: 1100, power: 1000 } } }), null);
  assert.equal(allround({ teknikk: { rating: { soft: 1100, power: 1000, defense: 951 } } }), 1017);
  assert.equal(allround({}), null);
});
test('admin skriver inn rating: bare det som er endret, og bare gyldige tall', () => {
  const s = { rating: 1080, teknikk: { rating: { drop: 990 } } }, id = 'soft';
  assert.deepEqual(lesRatinger({ niva: '1080', [id]: '' }, s), { teknikk: {} });
  assert.deepEqual(lesRatinger({ niva: ' 1200 ', [id]: '1100' }, s), { niva: 1200, teknikk: { [id]: 1100 } });
  assert.deepEqual(lesRatinger({ niva: '950', [id]: '' }, {}), { niva: 950, teknikk: {} });
  for (const feil of ['', '499', '2001', '10,5', 'abc', '-900']) assert.ok(lesRatinger({ niva: feil }, s).feil, feil);
  // En rating utenfor grensene fra før hindrer ikke at en annen endres.
  assert.deepEqual(lesRatinger({ niva: '2100', [id]: '1000' }, { rating: 2100 }), { teknikk: { [id]: 1000 } });
});
