import test from 'node:test';
import assert from 'node:assert/strict';
import { OVELSER, finn, dagens, dagensKart, treningsfeil, ibruk, datotekst, nesteDato, ryddPameldte, endringer, tell, foreslaBaner, sonestatus, banenumre, banetekst } from './pamelding.js';

const P = (sone, maate = null, med = [], ovelse = null) => ({ sone, maate, med, ovelse });
const S = 'sosial', ids = 'abcdefgh'.split(''), spillere = ids.map(id => ({ id, navn: id.toUpperCase() }));
const bruk = (kart, id, valg) => {
  const ny = { ...kart, ...endringer(kart, id, valg) };
  for (const k in ny) if (!ny[k]) delete ny[k];
  return ny;
};
const venn = (...med) => ({ sone: S, maate: 'venn', med }), fire = (...med) => ({ sone: S, maate: 'fire', med });

test('treningen må ha gyldig dato, tid, baner og aktivitet', () => {
  const t = { dato: '2027-01-07', fra: '18:00', til: '20:00', baner: 7, soner: ['niva'], ovelser: [] };
  assert.equal(treningsfeil(t, '2027-01-07'), null);
  for (const feil of [{ dato: '' }, { dato: '2027-01-06' }, { til: '18:00' }, { fra: '' }, { baner: 0 }, { baner: NaN }]) {
    assert.ok(treningsfeil({ ...t, ...feil }, '2027-01-07'), JSON.stringify(feil));
  }
  assert.match(ibruk(t, [P(S, 'miks')]), /1 er påmeldt Sosial/);
  assert.match(ibruk({ ...t, soner: ['teknikk'] }, [P('teknikk', null, [], 'dink')]), /Dink/);
  assert.equal(ibruk(t, [P('niva')]), null);
});
test('datoer', () => {
  assert.equal(datotekst('2027-01-07'), 'Torsdag 7. januar');
  assert.equal(nesteDato('2026-12-17', '2026-12-23'), '2026-12-24');
  assert.equal(nesteDato('2026-11-05', '2026-12-23'), '2026-12-24');
  assert.equal(nesteDato(null, '2026-12-23'), '2026-12-23');
});
test('venn blir påmeldt samtidig, og går til Miks meg når den andre går', () => {
  let k = bruk({}, 'a', venn('b'));
  assert.deepEqual(k.b, P(S, 'venn', ['a']));
  assert.deepEqual(bruk(k, 'a', null), { b: P(S, 'miks') });
  k = bruk(k, 'a', { sone: 'niva' });
  assert.deepEqual(k, { a: P('niva'), b: P(S, 'miks') });
});
test('ingen kan kapres fra et par eller en annen aktivitet', () => {
  const k = bruk(bruk({}, 'a', venn('b')), 'c', { sone: 'niva' });
  assert.throws(() => endringer(k, 'd', venn('b')), /spiller alt sammen/);
  assert.throws(() => endringer(k, 'd', venn('c')), /Nivåspill/);
  assert.throws(() => endringer(k, 'd', venn()), /Velg hvem/);
  assert.throws(() => endringer(k, 'd', venn('d')), /Velg hvem/);
  assert.throws(() => endringer(k, 'd', fire('e', 'f')), /tre andre/);
});
test('den som har valgt Miks meg, kan bare admin sette i et par', () => {
  const k = bruk({}, 'b', { sone: S, maate: 'miks' });
  assert.throws(() => endringer(k, 'a', venn('b')), /har valgt Miks meg/);
  assert.throws(() => endringer(k, 'a', fire('b', 'c', 'd')), /har valgt Miks meg/);
  assert.equal(endringer(k, 'a', venn('b'), x => x, true).b.maate, 'venn');
  assert.equal(bruk(k, 'b', venn('a')).a.maate, 'venn');
  // etter et nei kan ikke den samme vennen velges igjen
  const nei = bruk(bruk({}, 'a', venn('b')), 'b', { sone: S, maate: 'miks' });
  assert.deepEqual([nei.a.maate, nei.b.maate], ['miks', 'miks']);
  assert.throws(() => endringer(nei, 'a', venn('b')), /har valgt Miks meg/);
});
test('gruppe på fire: løses opp når én går, og to av dem kan bli par', () => {
  const k = bruk({}, 'a', fire('b', 'c', 'd'));
  assert.deepEqual(k.c, P(S, 'fire', ['a', 'b', 'd']));
  const uten = bruk(k, 'd', null);
  assert.ok(['a', 'b', 'c'].every(x => uten[x].maate === 'miks'));
  const par = bruk(k, 'a', venn('b'));
  assert.deepEqual([par.a.med, par.b.med, par.c.maate, par.d.maate], [['b'], ['a'], 'miks', 'miks']);
  assert.equal(bruk(bruk({}, 'a', venn('b')), 'a', fire('b', 'c', 'd')).b.maate, 'fire');
});
test('tilfeldige bytter gir alltid hele par og grupper', () => {
  let k = {}, x = 7;
  const r = n => (x = (x * 48271) % 2147483647) % n;
  for (let i = 0; i < 5000; i++) {
    const [a, ...andre] = [...ids].sort(() => r(3) - 1);
    const valg = [null, { sone: 'niva' }, { sone: 'teknikk', ovelse: 'dink' }, { sone: S, maate: 'miks' }, venn(andre[0]), fire(...andre.slice(0, 3))][r(6)];
    try { k = bruk(k, a, valg); } catch (e) { assert.ok(e.tilBruker, e.stack); }
    for (const [id, p] of Object.entries(k)) {
      assert.equal(p.med.length, { venn: 1, fire: 3 }[p.maate] ?? 0);
      for (const m of p.med) assert.ok(k[m].med.includes(id) && k[m].maate === p.maate);
    }
    ryddPameldte(k, spillere).forEach(p => assert.equal(p.maate, k[p.id].maate));
  }
});
test('halve par og fjernede spillere ryddes bort', () => {
  const r = ryddPameldte({ a: P(S, 'venn', ['b']), b: P(S, 'miks'), c: P(S, 'venn', ['x']), x: P(S, 'venn', ['c']) }, spillere);
  assert.deepEqual(r.map(p => [p.id, p.maate]), [['a', 'miks'], ['b', 'miks'], ['c', 'miks']]);
});

const N = (niva, sosial, teknikk, par = Math.floor(teknikk / 2)) => ({ niva, sosial, teknikk, par });
test('forslag til baner', () => {
  assert.deepEqual(foreslaBaner(N(12, 8, 4), 7), { niva: 3, sosial: 2, teknikk: 1, test: 0 });
  assert.deepEqual(foreslaBaner(N(13, 0, 0), 7), { niva: 3, sosial: 0, teknikk: 0, test: 0 });
  assert.deepEqual(foreslaBaner(N(3, 3, 1), 7), { niva: 0, sosial: 0, teknikk: 0, test: 0 });
  assert.deepEqual(foreslaBaner(N(8, 8, 8), 3), { niva: 1, sosial: 1, teknikk: 1, test: 0 });
  assert.deepEqual(foreslaBaner(N(0, 0, 0), 7), { niva: 0, sosial: 0, teknikk: 0, test: 0 });
  for (let a = 0; a < 25; a++) for (let b = 0; b < 25; b++) for (let c = 0; c < 9; c++) for (const baner of [1, 4, 7]) {
    const f = foreslaBaner(N(a, b, c), baner);
    assert.ok(f.niva + f.sosial + f.teknikk <= baner);
    assert.ok(f.niva * 4 <= a && f.sosial * 4 <= b && f.teknikk <= Math.ceil(c / 4));
  }
});
test('teknikk teller par som øver på det samme', () => {
  const t = o => P('teknikk', null, [], o);
  assert.deepEqual(tell([t('dink'), t('dink'), t('dink'), t('singles'), P('niva')]), { niva: 1, sosial: 0, teknikk: 4, test: 0, par: 1 });
});
test('status per sone', () => {
  const s = (sone, n, b) => sonestatus(sone, n, b);
  assert.deepEqual(s('niva', N(13, 0, 0), 3), { ok: true, tekst: '13 spillere, alle får spille' });
  assert.equal(s('niva', N(11, 0, 0), 2).tekst, '11 spillere, 1 hviler hver runde');
  assert.equal(s('sosial', N(0, 9, 0), 2).ok, true);
  assert.equal(s('sosial', N(0, 8, 0), 1).ok, false);
  assert.match(s('sosial', N(0, 8, 0), 3).tekst, /fyller bare 2 baner/);
  assert.match(s('niva', N(3, 0, 0), 1).tekst, /trenger 1 til/);
  assert.match(s('teknikk', N(0, 0, 2, 0), 0).tekst, /mangler motspiller/);
  assert.match(s('teknikk', N(0, 0, 5), 1).tekst, /1 uten motspiller/);
  assert.match(s('niva', N(8, 0, 0), 0).tekst, /ingen bane/);
});
test('banenumre', () => {
  const b = banenumre({ niva: 3, sosial: 2, teknikk: 1 });
  assert.deepEqual(b, { niva: [1, 2, 3], sosial: [4, 5], teknikk: [6], test: [] });
  assert.deepEqual([banetekst(b.niva), banetekst(b.teknikk), banetekst([])], ['Bane 1, 2 og 3', 'Bane 6', '']);
});
test('øvelser og tester fra før versjon 14', () => {
  assert.deepEqual([finn(OVELSER, 'reset').navn, finn(OVELSER, 'reset').kat, finn(OVELSER, 'volley').navn, finn(OVELSER, 'noe')], ['Volley Reset', 'power', 'Volley', undefined]);
  assert.deepEqual(dagens({ id: 'o', ovelser: ['dink', 'reset', 'drive', 'singles'], tester: ['dink', 'shot'] }), { id: 'o', ovelser: ['dink', 'volley', 'singles'], tester: ['crosscourt', 'drop'] });
  assert.deepEqual(dagensKart({ a: { sone: 'teknikk', ovelse: 'drive' }, b: { sone: 'niva', ovelse: null } }), { a: { sone: 'teknikk', ovelse: 'volley' }, b: { sone: 'niva', ovelse: null } });
  assert.deepEqual([dagens(null), dagens(undefined), dagensKart(null)], [null, undefined, null]);
  assert.deepEqual(dagens({ baner: 7 }), { baner: 7 });
});
