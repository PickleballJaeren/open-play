import test from 'node:test';
import assert from 'node:assert/strict';
import { samleKvelder, velgKveld, annenStartet, treningsdag, plussDager, kopier, ledigDag, resultatTil, glemtFra } from './treninger.js';

const o = (id, dato, mer = {}) => ({ id, dato, fra: '18:00', til: '20:00', baner: 7, soner: ['niva'], ovelser: [], aktiv: true, ...mer });
const spiller = { status: 'spiller', siste: false };

test('treningene sorteres på dato, og delene av en kveld hører sammen', () => {
  const k = samleKvelder([o('c', '2027-01-08'), o('b2', '2027-01-06', { kveld: 'b', del: 2 }), o('a', '2027-01-05', { fra: '20:00' }), o('b', '2027-01-06', { kveld: 'b', del: 1 }), o('d', '2027-01-05')]);
  assert.deepEqual(k.map(x => [x.id, x.okt.id, x.okt2?.id ?? null]), [['d', 'd', null], ['a', 'a', null], ['b', 'b', 'b2'], ['c', 'c', null]]);
  // Når del 1 er avsluttet, er det fortsatt den samme kvelden.
  assert.deepEqual(samleKvelder([o('b2', '2027-01-06', { kveld: 'b', del: 2 })]).map(x => [x.id, x.okt.id, x.okt2]), [['b', 'b2', null]]);
});
test('skjermene gjelder den valgte, ellers den som er i gang, ellers den neste', () => {
  const k = samleKvelder([o('gml', '2027-01-04', { niva: spiller }), o('a', '2027-01-05'), o('b', '2027-01-06', { niva: spiller }), o('c', '2027-01-08')]), id = (v, d) => velgKveld(k, v, d)?.id;
  assert.equal(id('c', '2027-01-05'), 'c');
  assert.equal(id(null, '2027-01-05'), 'b');
  assert.equal(id('borte', '2027-01-07'), 'c');
  assert.equal(id(null, '2027-01-04'), 'gml');
  assert.equal(id(null, '2027-02-01'), 'c');
  assert.equal(velgKveld([], null, '2027-01-05'), null);
});
test('bare én trening kan være startet om gangen', () => {
  const k = samleKvelder([o('a', '2027-01-05', { teknikk: { ...spiller, status: 'ferdig' } }), o('b', '2027-01-06')]);
  assert.equal(annenStartet(k, 'b').id, 'a');
  assert.equal(annenStartet(k, 'a'), null);
  // Mellom del 1 og del 2 er kvelden fortsatt i gang.
  const to = samleKvelder([o('a', '2027-01-05'), o('b2', '2027-01-05', { fra: '20:00', kveld: 'b', del: 2 })]);
  assert.equal(velgKveld(to, null, '2027-01-05').id, 'b');
  assert.equal(annenStartet(to, 'a').id, 'b');
});
test('en kveld varer til klokken seks om morgenen', () => {
  assert.equal(treningsdag(new Date(2027, 0, 6, 0, 30)), '2027-01-05');
  assert.equal(treningsdag(new Date(2027, 0, 6, 6, 30)), '2027-01-06');
});
test('datoene regnes riktig over nyttår og sommertid', () => {
  assert.deepEqual([plussDager('2027-03-27', 7), plussDager('2026-12-31', 1)], ['2027-04-03', '2027-01-01']);
});
const forrige = [o('m', '2026-12-21', { aktiv: false, baner: 4 }), o('t', '2026-12-22', { aktiv: false, soner: ['niva', 'teknikk'], ovelser: ['reset', 'dink'] }), o('w', '2026-12-23', { aktiv: false, fra: '17:30', kveld: 'w', del: 1 }),
  o('w2', '2026-12-23', { aktiv: false, fra: '17:30', kveld: 'w', del: 2, valg: 'admin', soner: ['sosial'], delt: true }), o('s', '2026-12-27', { aktiv: false, fra: '10:00', soner: ['test'], tester: ['drop'] })];
const kort = l => l.map(d => [d.kopiAv, d.dato]);
test('kopiene kommer med den siste først, og får neste dato på samme ukedag', () => {
  const k = kopier([...forrige, o('gml', '2026-12-14', { aktiv: false })], '2026-12-28');
  assert.deepEqual(kort(k), [['2026-12-27', '2027-01-03'], ['2026-12-23', '2026-12-30'], ['2026-12-22', '2026-12-29'], ['2026-12-21', '2026-12-28']]);
  // Aktivitetene følger med, med dagens navn, og begge delene av en kveld.
  assert.deepEqual(k[2].en, { valg: 'fri', soner: ['niva', 'teknikk'], delt: false, ovelser: ['volley', 'dink'], tester: [] });
  assert.deepEqual([k[1].to, k[1].tto.valg, k[1].tto.delt, k[3].baner, k[0].en.antallTester], [true, 'admin', true, 4, 4]);
  // Ingenting er undefined, for det tar ikke databasen imot.
  assert.equal(k[1].tto.etter, 'allround');
  assert.ok(k.every(d => !('utenRating' in d.en)));
  for (const d of k) for (const p of [d.en, d.tto].filter(Boolean)) assert.ok(Object.values(p).every(v => v !== undefined));
});
test('det som ligger ute, foreslås sist og aldri på en dato som er i bruk', () => {
  const ute = [o('ny', '2026-12-29'), o('ny2', '2027-01-03', { fra: '10:00' })];
  assert.deepEqual(kort(kopier([...forrige, ...ute], '2026-12-28')), [['2026-12-23', '2026-12-30'], ['2026-12-21', '2026-12-28'], ['2026-12-27', '2027-01-10'], ['2026-12-22', '2027-01-05']]);
  // Er bare framtidige treninger lagt ut, kan de kopieres.
  assert.deepEqual(kort(kopier(ute, '2026-12-28')), [['2027-01-03', '2027-01-10'], ['2026-12-29', '2027-01-05']]);
  assert.deepEqual(kopier([], '2026-12-28'), []);
});
test('det som alt står i listen, hentes ikke igjen', () => {
  const alle = kopier(forrige, '2026-12-28'), liste = alle.slice(0, 3);
  assert.deepEqual(kort(kopier(forrige, '2026-12-28', liste)), [['2026-12-21', '2026-12-28']]);
  // Har admin flyttet en dag dit kopien skulle, går kopien til uken etter.
  assert.deepEqual(kort(kopier(forrige, '2026-12-28', [...liste.slice(0, 2), { ...liste[2], dato: '2026-12-28', fra: '18:00' }])), [['2026-12-21', '2027-01-04']]);
});
test('en ny dag får den første ledige datoen', () => {
  assert.equal(ledigDag('2027-01-04', ['2027-01-04', '2027-01-05']), '2027-01-06');
});

test('resultatet står på forsiden i to timer etter at treningen ble avsluttet', () => {
  const t = 3600e3, a = { id: 'a' }, del1 = { id: 'b', kveld: 'k', del: 1 }, del2 = { id: 'c', kveld: 'k', del: 2, avsluttet: 10 * t };
  assert.equal(resultatTil({ ...a, avsluttet: 5 * t }, [{ ...a, avsluttet: 5 * t }, del2]), 7 * t);
  assert.equal(resultatTil(del1, [a, del1, del2]), 12 * t);   // del 1 følger kvelden
  assert.equal(resultatTil(a, [a, del2]), 0);                 // avsluttet før versjon 42
  assert.equal(glemtFra({ dato: '2026-12-31', fra: '19:30', til: '21:30' }), new Date('2026-12-31T23:30').getTime());
  assert.equal(glemtFra({ dato: '2026-12-31', fra: '22:00', til: '00:30' }), new Date('2027-01-01T02:30').getTime());
});
