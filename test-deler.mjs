import test from 'node:test';
import { utenRating, sonetekst } from './pamelding.js';
import assert from 'node:assert/strict';
import { fordelt, del2, laaste, fase, plantekst, planinfo, planfeil, planmerke, foreslaFordeling, standard, ikkeStartet, etterTabell } from './deler.js';
import { ryddPameldte, opptatt, tell, foreslaBaner } from './pamelding.js';

const ids = 'abcdefgh'.split(''), sp = ids.map(id => ({ id, navn: id }));
const O = (mer = {}) => ({ valg: 'fri', soner: ['niva', 'sosial', 'teknikk'], ovelser: ['dink', 'reset'], fordeling: null, ...mer });
const A = (soner, ovelser = []) => O({ valg: 'admin', soner, ovelser });
const venn = m => ({ sone: 'sosial', maate: 'venn', ovelse: null, med: [m] }), kommer = { sone: 'kommer', maate: null, ovelse: null, med: [] };
const rydd = k => ryddPameldte(k, sp);
const soner = l => Object.fromEntries(l.map(p => [p.id, p.sone + (p.med.length ? `+${p.med}` : '')]));
const del1 = rydd({ a: venn('b'), b: venn('a'), c: standard('niva'), d: standard('teknikk', 'dink'), e: standard('sosial') });

test('admin bestemmer del 1: én for alle, flere eller ingen', () => {
  const k = { a: kommer, b: kommer };
  assert.deepEqual(fordelt(A(['niva']), k).a, standard('niva'));
  assert.deepEqual(fordelt(A(['teknikk'], ['reset']), k).b, standard('teknikk', 'reset'));
  assert.equal(fordelt(A(['niva', 'sosial']), { ...k, c: standard('niva') }).c.sone, 'niva');
  assert.equal(fordelt(A(['niva', 'sosial']), k).a.sone, 'kommer');
  assert.equal(fordelt(A([]), { a: standard('niva') }).a.sone, 'kommer');
  // endres planen, følger alle med uten at noe må skrives
  assert.equal(fordelt(A(['sosial']), { a: standard('niva') }).a.maate, 'miks');
});
test('del 2 fortsetter som del 1, også for par', () => {
  assert.deepEqual(soner(rydd(del2(O(), O(), del1, {}))), { a: 'sosial+b', b: 'sosial+a', c: 'niva', d: 'teknikk', e: 'sosial' });
  // b vil ha noe annet: a går til Miks meg
  assert.deepEqual(soner(rydd(del2(O(), O(), del1, { b: standard('niva') }))), { a: 'sosial', b: 'niva', c: 'niva', d: 'teknikk', e: 'sosial' });
  // bare de som er påmeldt kvelden er med, og ugyldige valg faller bort
  assert.equal(del2(O(), O(), del1, { h: standard('niva') }).h, undefined);
  const uten = O({ soner: ['niva', 'sosial'], ovelser: [] });
  assert.equal(del2(O(), uten, del1, {}).d.sone, 'kommer');
  assert.equal(del2(O(), uten, del1, { c: standard('teknikk', 'dink') }).c.sone, 'niva');
});
test('del 2 når admin bestemmer den ene eller begge', () => {
  assert.deepEqual(soner(rydd(del2(O(), A(['niva']), del1, { a: standard('sosial') }))), { a: 'niva', b: 'niva', c: 'niva', d: 'niva', e: 'niva' });
  assert.deepEqual(soner(rydd(del2(O(), A(['sosial']), del1, {}))), { a: 'sosial+b', b: 'sosial+a', c: 'sosial', d: 'sosial', e: 'sosial' });
  assert.equal(del2(O(), A(['niva', 'teknikk'], ['dink']), del1, { c: standard('niva') }).c.sone, 'niva');
  assert.equal(del2(O(), A(['niva', 'teknikk'], ['dink']), del1, {}).c.sone, 'kommer');
  // bestemte admin del 1, må de velge selv i del 2
  const p = rydd(fordelt(A(['niva']), { a: kommer, b: kommer }));
  assert.deepEqual(soner(rydd(del2(A(['niva']), O(), p, { b: standard('niva') }))), { a: 'kommer', b: 'niva' });
});
test('hvem som kan velges som venn i del 2', () => {
  const p2 = l => rydd(del2(O(), O(), del1, l)), grunn = (l, m) => opptatt(laaste(p2(l), l, O()), ['e', m], m);
  assert.match(grunn({}, 'a'), /spiller alt sammen/);
  assert.match(grunn({}, 'c'), /Nivåspill/);
  assert.match(grunn({ a: standard('sosial') }, 'a'), /Miks meg/);
  assert.equal(grunn({ b: standard('niva') }, 'a'), null);
});
test('fasene gjennom kvelden', () => {
  const p = rydd(Object.fromEntries(ids.map((id, i) => [id, i < 4 ? standard('niva') : standard('sosial')]))), f = (mer, o2 = O()) => fase(O({ del: 1, ...mer }), o2, p);
  const spiller = { status: 'spiller' }, ferdig = { status: 'ferdig' };
  assert.equal(fase(O(), null, p), null);
  assert.equal(f({}), 'del1');
  assert.equal(f({ niva: ferdig }), 'del1');   // Americano har nok spillere, men er ikke startet
  assert.equal(f({ niva: ferdig, sosial: spiller }), 'del1');
  assert.equal(f({ niva: ferdig, sosial: ferdig }), 'pause');
  assert.equal(f({ niva: ferdig, fordeling: { niva: 2, sosial: 0, teknikk: 0 } }), 'pause');
  assert.deepEqual(ikkeStartet(O({ niva: ferdig }), p), ['sosial']);
  assert.deepEqual([fase(O({ del: 2 }), null, p), fase(O({ del: 2, niva: spiller }), null, p)], ['klar', 'del2']);
});
test('tekster, feil og fordeling', () => {
  assert.deepEqual([O(), A([]), A(['niva']), A(['teknikk', 'niva'], ['dink'])].map(plantekst), ['Velg selv', 'Ikke bestemt ennå', 'Nivåspill for alle', 'Nivåspill og Teknikk']);
  assert.deepEqual([A(['teknikk'], ['dink']), A(['niva'])].map(planinfo), ['Dink', '']);
  assert.match(planfeil(O({ soner: [] })), /minst én/);
  assert.match(planfeil(A(['teknikk'], ['dink', 'reset'])), /hvilken kategori/);
  assert.deepEqual([planfeil(A([])), planfeil(O())], [null, null]);
  assert.equal(planmerke(O()), planmerke(O({ soner: ['niva'] })));
  assert.notEqual(planmerke(A(['niva'])), planmerke(A(['sosial'])));
  const n = k => Object.values(foreslaFordeling(Array.from({ length: k }, (_, i) => `s${i}`), ['teknikk', 'niva'], id => -Number(id.slice(1)))).reduce((o, s) => ({ ...o, [s]: (o[s] ?? 0) + 1 }), {});
  assert.deepEqual([n(22), n(9), n(4)], [{ niva: 12, teknikk: 10 }, { niva: 4, teknikk: 5 }, { niva: 4 }]);
  assert.equal(foreslaFordeling(['s0', 's9'], ['niva'], () => 1).s0, 'niva');
  assert.deepEqual(foreslaBaner(tell([{ sone: 'kommer' }]), 3), { niva: 0, sosial: 0, teknikk: 0, test: 0 });
});
test('tabellen i del 1 bestemmer bare nivåene i Nivå Americano', () => {
  const o = A(['sosial']), d = { ...o, delt: true, etter: 'del1' };
  assert.deepEqual([d, { ...d, etter: 'allround' }, { ...d, delt: false }, { ...o, delt: true }, { ...d, soner: ['niva'] }, null].map(etterTabell), [true, false, false, false, false, false]);
  assert.match(planinfo(d), /Tabellen i del 1/);
  assert.notEqual(planmerke(d), planmerke({ ...d, etter: 'allround' }));
});
test('Nivåspill uten rating: spillerne ser det på forhånd, og det som ble lagret gjelder etterpå', () => {
  const o = A(['niva']), u = { ...o, utenRating: true }, ferdig = x => ({ ...o, ...x, niva: { status: 'ferdig', ...(x.lagret ? { utenRating: true } : {}) } });
  assert.deepEqual([u, o, { ...u, soner: ['sosial'] }, ferdig({ lagret: true }), ferdig({ utenRating: true }), null].map(utenRating), [true, false, false, true, false, false]);
  assert.deepEqual([planinfo(u), planinfo(o)], ['Teller ikke på ratingen', '']);
  assert.match(planinfo({ ...u, soner: ['niva', 'sosial'] }), /Nivåspill teller ikke/);
  assert.notEqual(planmerke(u), planmerke(o));
  assert.equal(planmerke({ ...o, utenRating: false }), planmerke(o));
  assert.match(sonetekst('niva', u), /Teller ikke på ratingen\.$/);
  assert.match(sonetekst('niva', o), /Gir rating\.$/);
});
