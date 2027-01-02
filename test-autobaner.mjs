import test from 'node:test';
import assert from 'node:assert/strict';
import { medAutoBaner, laasBaner, synligeBaner, passerIkke, banefeil } from './autobaner.js';

const p = (sone, n) => Array.from({ length: n }, (_, i) => ({ id: `${sone}${i}`, sone, ovelse: sone === 'teknikk' ? 'dink' : null, med: [] }));
const okt = { baner: 7, soner: ['niva', 'sosial', 'teknikk'], fordeling: null, apen: true };

test('banene følger påmeldingen til noe er bestemt eller startet', () => {
  assert.deepEqual(medAutoBaner(okt, [...p('niva', 12), ...p('sosial', 8), ...p('teknikk', 8)]).fordeling, { niva: 3, sosial: 2, teknikk: 2, test: 0 });
  assert.equal(medAutoBaner(okt, p('niva', 16)).fordeling.niva, 4);
  const egen = { ...okt, fordeling: { niva: 1, sosial: 0, teknikk: 0, test: 0 } }, startet = { ...okt, niva: { status: 'spiller' } };
  assert.equal(medAutoBaner(egen, p('niva', 16)), egen);
  assert.equal(medAutoBaner(startet, p('niva', 16)), startet);
  assert.equal(medAutoBaner(null, []), null);
  assert.equal(medAutoBaner(okt, null), okt);
});

test('gruppene i Nivå Americano følger banene, og beholder spillerne', () => {
  const delt = { ...okt, delt: true, grupper: [{ baner: 1, spillere: ['sosial0'] }, { baner: 1, spillere: ['sosial1'] }] };
  assert.deepEqual(medAutoBaner(delt, p('sosial', 8)).grupper, delt.grupper);
  assert.deepEqual(medAutoBaner(delt, p('sosial', 12)).grupper, [{ baner: 2, spillere: ['sosial0'] }, { baner: 1, spillere: ['sosial1'] }]);
  assert.deepEqual(medAutoBaner(delt, p('sosial', 24)).grupper.map(g => [g.baner, g.spillere.length]), [[2, 0], [2, 0], [2, 0]]);
});

test('fordelingen lagres når den første aktiviteten starter', () => {
  const auto = medAutoBaner(okt, p('niva', 8));
  assert.deepEqual(laasBaner(auto), { fordeling: auto.fordeling });
  assert.deepEqual(laasBaner({ ...okt, fordeling: auto.fordeling }), {});
});

test('spillerne ser banenummer først når påmeldingen er stengt', () => {
  const auto = medAutoBaner(okt, p('niva', 8));
  assert.deepEqual(synligeBaner(auto).niva, []);
  assert.deepEqual(synligeBaner({ ...auto, apen: false }).niva, [1, 2]);
  assert.deepEqual(synligeBaner({ ...auto, niva: { status: 'spiller' } }).niva, [1, 2]);
});

test('varsel når banene admin har bestemt, ikke passer lenger', () => {
  const egen = { ...okt, fordeling: { niva: 2, sosial: 0, teknikk: 0, test: 0 } };
  assert.equal(passerIkke(egen, p('niva', 8)), false);
  assert.equal(passerIkke(egen, p('niva', 16)), true);
  assert.equal(passerIkke(egen, [...p('niva', 8), ...p('sosial', 4)]), true);
  assert.equal(passerIkke(medAutoBaner(okt, p('niva', 8)), p('niva', 8)), false);
});

test('advarselen sier hva som ikke passer i banene admin har satt opp', () => {
  const egen = { ...okt, soner: ['niva', 'sosial'], fordeling: { niva: 3, sosial: 1, teknikk: 0, test: 0 } };
  assert.deepEqual(banefeil(egen, [...p('niva', 16), ...p('sosial', 4)]), [{ sone: 'niva', tekst: '16 spillere, 1 hviler hver runde' }]);
  assert.deepEqual(banefeil(egen, [...p('niva', 12), ...p('sosial', 4)]), []);
  assert.deepEqual(banefeil(medAutoBaner({ ...egen, fordeling: null }, p('niva', 16)), p('niva', 16)), []);
});
