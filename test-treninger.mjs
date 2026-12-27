import test from 'node:test';
import assert from 'node:assert/strict';
import { samleKvelder, velgKveld, annenStartet, treningsdag, plussDager, ukedag, mandagI, ukenummer, foreslaUke, ukeforslag, ledigDag } from './treninger.js';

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
test('ukene regnes riktig over nyttår og sommertid', () => {
  assert.deepEqual(['2026-12-28', '2027-01-03', '2027-01-04', '2026-01-01', '2027-03-29'].map(ukenummer), [53, 53, 1, 1, 13]);
  assert.deepEqual([ukedag('2027-01-04'), ukedag('2027-01-10'), mandagI('2027-01-10')], [0, 6, '2027-01-04']);
  assert.equal(plussDager('2027-03-27', 7), '2027-04-03');
});
test('uken som foreslås: neste uke mot helgen, eller når denne alt er lagt ut', () => {
  assert.equal(foreslaUke('2027-01-10', []), '2027-01-11');
  assert.equal(foreslaUke('2027-01-05', []), '2027-01-04');
  assert.equal(foreslaUke('2027-01-05', [o('a', '2027-01-07')]), '2027-01-11');
});
test('forslaget tar dager, tider og baner fra den siste uken, men ikke aktivitetene', () => {
  const okter = [o('x', '2026-12-15', { aktiv: false }), o('m', '2026-12-28', { aktiv: false, baner: 4 }), o('t', '2026-12-31', { fra: '17:30', kveld: 't', del: 1, soner: ['niva'] }), o('t2', '2026-12-31', { fra: '17:30', kveld: 't', del: 2, soner: ['sosial'], delt: true })];
  const u = ukeforslag(okter, '2027-01-04', '2027-01-03');
  assert.deepEqual(u.map(d => [d.dato, d.fra, d.baner, d.to, d.sist]), [['2027-01-04', '18:00', 4, false, 'Nivåspill'], ['2027-01-07', '17:30', 7, true, 'Nivåspill, Nivå Americano']]);
  assert.ok(u.every(d => d.urort && !d.en.soner.length && d.en.valg === 'admin'));
  // Dager som har vært, og dager som alt ligger ute, er ikke med. Er en uke hoppet over, brukes den forrige.
  assert.deepEqual(ukeforslag(okter, '2027-01-04', '2027-01-05').map(d => d.dato), ['2027-01-07']);
  assert.deepEqual(ukeforslag([...okter, o('ny', '2027-01-04')], '2027-01-04', '2027-01-03').map(d => d.dato), ['2027-01-07']);
  assert.equal(ukeforslag(okter, '2027-01-18', '2027-01-03').length, 2);
  assert.deepEqual(ukeforslag([], '2027-01-04', '2027-01-03'), []);
});
test('en ny dag får den første ledige datoen', () => {
  assert.equal(ledigDag('2027-01-04', '2027-01-05', ['2027-01-05']), '2027-01-06');
  assert.equal(ledigDag('2027-01-04', '2027-01-10', ['2027-01-10']), '2027-01-10');
});
