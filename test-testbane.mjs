import test from 'node:test';
import assert from 'node:assert/strict';
import { lagPar, settOppTest, endretTest, oppdaterTest, byttTest, tatt, erFerdigMed, foreslaRekke, halvdel, banenr } from './testbane.js';
import { tell, foreslaBaner, sonestatus, endringer, opptatt, ryddPameldte, sumBaner, banenumre } from './pamelding.js';
import { fordelt, del2, laaste, planfeil, plantekst, planinfo, planmerke, ikkeStartet, standard } from './deler.js';
import { testnavn, testkrav, testplan } from './tester.js';

const R = { a: 1300, b: 1290, c: 1100, d: 1090, e: 1080, f: 900, g: 890 }, rating = id => R[id] ?? 1000;
const P = (id, med = []) => ({ id, sone: 'test', maate: med.length ? 'venn' : 'miks', med }), par = l => lagPar(l, rating).map(g => [...g].sort().join('')).sort();

test('par etter rating, venner først, og tre når det er oddetall', () => {
  assert.deepEqual(par([..."dbca"].map(x => P(x))), ['ab', 'cd']);
  assert.deepEqual(par([..."abcdefg"].map(x => P(x))), ['ab', 'cde', 'fg']);
  assert.deepEqual(par([P('a', ['f']), P('f', ['a']), P('b'), P('c')]), ['af', 'bc']);
  assert.deepEqual(par([P('a', ['b']), P('b', ['a']), P('f', ['g']), P('g', ['f']), P('d')]), ['ab', 'dfg']);
  assert.deepEqual(par([P('a')]), []);
});
test('alle får plass nøyaktig én gang, uansett antall spillere og baner', () => {
  for (let n = 2; n <= 30; n++) for (let b = 1; b <= 5; b++) {
    const l = Array.from({ length: n }, (_, i) => P(`s${String(i).padStart(2, '0')}`)), { grupper } = settOppTest(l, Array.from({ length: b }, (_, i) => i + 3), id => 1000 + (id.charCodeAt(2) * 37) % 200);
    assert.equal(new Set(grupper.flatMap(g => g.spillere)).size, n);
    assert.equal(grupper.flatMap(g => g.spillere).length, n);
    assert.equal(new Set(grupper.map(g => g.bane)).size, grupper.length);
    assert.ok(grupper.every(g => g.spillere.length >= 2));
    if (b * 2 >= Math.floor(n / 2)) assert.ok(grupper.every(g => g.spillere.length <= 3));
  }
  assert.match(settOppTest([P('a'), P('b')], [], rating).feil, /ingen baner/);
  assert.match(settOppTest([P('a')], [6], rating).feil, /minst to/);
  assert.deepEqual([halvdel('6A'), halvdel('12B'), banenr('12B')], ['venstre halvdel', 'høyre halvdel', 12]);
});
test('endringer underveis lar dem som har makker stå', () => {
  const g = [{ bane: '6A', spillere: ['a', 'b'] }, { bane: '6B', spillere: ['c', 'd'] }];
  assert.deepEqual(endretTest(g, [..."abce"].map(x => P(x))), { nye: ['e'], borte: ['d'] });
  assert.deepEqual(oppdaterTest(g, [..."abce"].map(x => P(x)), [6], rating), [{ bane: '6A', spillere: ['a', 'b'] }, { bane: '6B', spillere: ['c', 'e'] }]);
  assert.deepEqual(oppdaterTest(g, [..."abc"].map(x => P(x)), [6], rating), [{ bane: '6A', spillere: ['a', 'b', 'c'] }]);
  assert.deepEqual(oppdaterTest(g, [..."abcdef"].map(x => P(x)), [6, 7], rating).map(x => x.bane), ['6A', '6B', '7A']);
  assert.deepEqual(oppdaterTest(g, [..."abcdef"].map(x => P(x)), [6], rating).flatMap(x => x.spillere).sort(), [..."abcdef"]);
  assert.deepEqual(oppdaterTest(g, [..."ef"].map(x => P(x)), [6], rating), [{ bane: '6A', spillere: ['e', 'f'] }]);
  assert.deepEqual(oppdaterTest(g, [P('a')], [6], rating), []);
  assert.deepEqual(g[1].spillere, ['c', 'd']);
  assert.deepEqual(byttTest(g, 'a', 'd').map(x => x.spillere), [['d', 'b'], ['c', 'a']]);
});
test('hvem som er ferdig', () => {
  const r = [{ spiller: 'a', test: 'crosscourt', tid: 2, verdi: 9 }, { spiller: 'a', test: 'crosscourt', tid: 1, verdi: 5 }, { spiller: 'a', test: 'drop', tid: 3 }, { spiller: 'b', test: 'block', tid: 1 }];
  assert.equal(tatt(r, 'a', ['crosscourt', 'block']).crosscourt.verdi, 9);
  assert.equal(erFerdigMed(r, 'a', ['crosscourt', 'block']), false);
  assert.equal(erFerdigMed(r, 'a', ['crosscourt']), true);
  assert.equal(testnavn(['block', 'crosscourt']), 'Crosscourt Dink og Volley Block');
  assert.equal(testnavn(['grunnslag', 'drop', 'block'], 'kort'), 'Drop, Block og Grunnslag');
});
test('spillerne tar to av fire', () => {
  const alle = ['drop', 'crosscourt', 'block', 'grunnslag'], o = { tester: alle, antallTester: 2 };
  assert.deepEqual([testkrav(o), testkrav({ tester: alle }), testkrav({ tester: ['drop'], antallTester: 2 }), testkrav({})], [2, 4, 1, 0]);
  assert.equal(testplan(o), 'To av disse: 3rd Shot Drop, Crosscourt Dink, Volley Block og Grunnslag');
  assert.deepEqual([testplan({ tester: ['drop', 'block'], antallTester: 2 }), testplan({})], ['3rd Shot Drop og Volley Block', '']);
  const r = [{ spiller: 'a', test: 'drop', tid: 1 }, { spiller: 'a', test: 'block', tid: 2 }, { spiller: 'b', test: 'drop', tid: 1 }];
  assert.deepEqual(['a', 'b'].map(id => erFerdigMed(r, id, alle, 2)), [true, false]);
  assert.equal(erFerdigMed(r, 'a', alle), false);
  assert.notEqual(planmerke({ ...o, valg: 'admin', soner: ['test'] }), planmerke({ ...o, valg: 'admin', soner: ['test'], antallTester: 3 }));
});
test('forslaget til paret: nye tester først, så den eldste, og begge ser det samme', () => {
  const alle = ['drop', 'crosscourt', 'block', 'grunnslag'], D = { 'a/drop': '2026-12-10', 'b/drop': '2026-12-17', 'a/crosscourt': '2026-12-12', 'b/crosscourt': '2026-12-12', 'b/grunnslag': '2026-12-10' };
  const sist = (id, t) => D[`${id}/${t}`] ?? null, nei = () => false;
  for (const meg of ['a', 'b']) assert.deepEqual(foreslaRekke(alle, ['a', 'b'], meg, nei, sist), ['block', 'grunnslag', 'crosscourt', 'drop']);
  // Har makkeren tatt en i dag, kommer den først for den andre.
  assert.deepEqual(foreslaRekke(alle, ['a', 'b'], 'a', (id, t) => id === 'b' && t === 'drop', sist)[0], 'drop');
  assert.deepEqual(foreslaRekke(alle, ['a', 'b'], 'a', nei, () => null), alle);
});
test('baner til Ferdighetstest', () => {
  const n = k => tell(Array.from({ length: k }, () => ({ sone: 'test' })));
  assert.deepEqual([0, 1, 2, 4, 5, 6, 7, 9, 10].map(k => foreslaBaner(n(k), 7).test), [0, 0, 1, 1, 1, 2, 2, 2, 3]);
  assert.equal(sonestatus('test', n(5), 1).ok, true);
  assert.match(sonestatus('test', n(8), 1).tekst, /dele halv bane/);
  assert.match(sonestatus('test', n(1), 0).tekst, /mangler en makker/);
  assert.match(sonestatus('test', n(4), 2).tekst, /fyller bare 1 bane/);
  assert.equal(sumBaner({ niva: 1, sosial: 2, teknikk: 0 }), 3);
  assert.deepEqual(banenumre({ niva: 1, sosial: 0, teknikk: 1, test: 2 }).test, [3, 4]);
});
test('venn i Ferdighetstest', () => {
  const valg = { sone: 'test', maate: 'venn', med: ['b'] }, ut = endringer({}, 'a', valg);
  assert.deepEqual(ut.b, { sone: 'test', maate: 'venn', ovelse: null, med: ['a'] });
  // Den som har latt appen finne en makker, kan velges. Den som spiller Americano, kan ikke.
  assert.equal(endringer({ b: standard('test') }, 'a', valg).b.maate, 'venn');
  assert.throws(() => endringer({ b: standard('sosial') }, 'a', valg), /alt påmeldt Sosial/);
  assert.throws(() => endringer({ b: { ...ut.b, med: ['c'] }, c: { ...ut.b, med: ['b'] } }, 'a', valg), /er alt sammen/);
  assert.throws(() => endringer({}, 'a', { ...valg, med: [] }), /tar testene med/);
  assert.match(opptatt({ b: standard('test') }, ['a', 'b'], 'b'), /alt påmeldt Ferdighetstest/);
  // Går den ene, får den andre en ny makker av appen.
  assert.deepEqual(endringer(ut, 'a', null).b, { sone: 'test', maate: 'miks', ovelse: null, med: [] });
  const s = ['a', 'b'].map(id => ({ id, navn: id }));
  assert.deepEqual(ryddPameldte({ a: ut.a, b: { ...ut.a, med: ['a'], sone: 'sosial' } }, s).map(x => x.med), [[], []]);
});
test('Ferdighetstest i planen og i del 2', () => {
  const o = { valg: 'admin', soner: ['test'], ovelser: [], tester: ['drop', 'crosscourt'] };
  assert.equal(plantekst(o), 'Ferdighetstest for alle');
  assert.match(planinfo(o), /^3rd Shot Drop og Crosscourt Dink/);
  assert.match(planfeil({ ...o, tester: [] }), /minst én test/);
  assert.match(planfeil({ valg: 'fri', soner: ['test'], ovelser: [] }), /minst én test/);
  assert.equal(planfeil(o), null);
  assert.notEqual(planmerke(o), planmerke({ ...o, tester: ['drop'] }));
  assert.equal(fordelt(o, { a: standard('kommer') }).a.maate, 'miks');
  const fri = { valg: 'fri', soner: ['test', 'niva'], ovelser: [], tester: ['drop'] }, a = { id: 'a', ...endringer({}, 'a', { sone: 'test', maate: 'venn', med: ['b'] }).a };
  assert.deepEqual(del2(fri, fri, [a], {}).a.med, ['b']);
  assert.ok(laaste([a], {}, fri, 'test').a);
  assert.ok(!laaste([{ id: 'x', ...standard('test') }], {}, fri, 'test').x);
  assert.ok(laaste([{ id: 'x', ...standard('test') }], {}, fri).x);
  assert.deepEqual(ikkeStartet({ soner: ['test'] }, [{ sone: 'test' }, { sone: 'test' }]), ['test']);
});
