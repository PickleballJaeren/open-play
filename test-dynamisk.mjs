import test from 'node:test';
import assert from 'node:assert/strict';
import { DYNAMISK, faseFor, rundetekst, kuttRunde, planDynamisk, dynamiskFeil, nivatall, halvdeler, trekkDynamisk, jevnBane, dynamiskTabell, ferdigTid, jevnhet, antallRunder } from './dynamisk.js';
import { kanStoppes, fylt, forKamp } from './runde.js';
import { stilling } from './americano.js';
import { stillinger } from './nivagrupper.js';

// Samme tilfeldige tall hver gang.
const terning = (s = 7) => () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
const spillere = n => Array.from({ length: n }, (_, i) => ({ id: `p${String(i).padStart(2, '0')}` }));
const styrke = id => 1300 - 20 * Number(id.slice(1));   // p00 er best
const ider = r => r.kamper.flatMap(k => [...k.a, ...k.b]);
const numre = n => Array.from({ length: n }, (_, i) => i + 1);
/** Spiller en hel kveld der de beste vinner mest. */
function kveld(n, baner, d = DYNAMISK, rating = styrke, t = terning(n + baner)) {
  const runder = [];
  for (let r; (r = trekkDynamisk(spillere(n), runder, numre(baner), d, rating, t)); runder.push(r)) {
    for (const k of r.kamper) {
      const s = l => l.reduce((x, id) => x + styrke(id), 0) / 2, p = 1 / (1 + 10 ** ((s(k.b) - s(k.a)) / 400)), a = Math.round(r.poeng * p + (t() - 0.5) * 4), x = Math.max(0, Math.min(r.poeng, a));
      r.resultat[k.bane] = { a: x, b: r.poeng - x };
    }
  }
  return runder;
}
const seks = { faser: [2, 2, 2], poeng: [11, 13, 15] };

test('fasene, teksten og kutt av én runde', () => {
  assert.deepEqual([1, 3, 4, 6, 7, 9, 10].map(nr => faseFor(DYNAMISK, nr)), [1, 1, 2, 2, 3, 3, null]);
  assert.equal(rundetekst(DYNAMISK, { nr: 5, fase: 2 }), 'Runde 5 av 9');
  assert.equal(rundetekst(DYNAMISK, { nr: 8, fase: 3 }), 'Finalerunde 2 av 3');
  assert.deepEqual(kuttRunde(DYNAMISK, 4).faser, [3, 2, 3]);
  assert.deepEqual(kuttRunde(DYNAMISK, 5).faser, [3, 2, 3]);
  assert.equal(kuttRunde(DYNAMISK, 6), null, 'runden som er startet, kan ikke kuttes');
  assert.equal(kuttRunde(DYNAMISK, 8), null, 'finalerundene kuttes aldri');
  assert.deepEqual(kuttRunde({ faser: [2, 1, 2], poeng: [11, 13, 15] }, 1).faser, [1, 1, 2]);
  assert.deepEqual(planDynamisk({ faser: [3, 2, 3], poeng: [11, 13, 15], start: [{ id: 'a', tall: 1100 }], juster: [] }), { faser: [3, 3, 3], poeng: [11, 13, 15] });
  assert.equal(dynamiskFeil(DYNAMISK), null);
  assert.match(dynamiskFeil({ poeng: [11, NaN, 15] }), /mellom 5 og 50/);
});

test('hele kvelden går opp med 4–28 spillere på 1–7 baner', () => {
  for (const d of [DYNAMISK, seks]) for (const [n, b] of [[4, 1], [5, 1], [8, 2], [9, 2], [11, 2], [12, 3], [14, 3], [16, 4], [19, 4], [20, 5], [22, 5], [24, 6], [26, 6], [28, 7], [10, 6]]) {
    const runder = kveld(n, b, d);
    assert.equal(runder.length, antallRunder(d));
    for (const r of runder) {
      assert.equal(r.kamper.length, Math.min(b, Math.floor(n / 4)));
      assert.equal(new Set([...ider(r), ...r.hviler]).size, n);
      assert.equal(ider(r).length + r.hviler.length, n);
      assert.equal(r.poeng, d.poeng[r.fase - 1]);
      assert.equal(new Set(r.kamper.map(k => k.bane)).size, r.kamper.length);
    }
    const hvilt = new Map();
    runder.forEach(r => r.hviler.forEach(id => hvilt.set(id, (hvilt.get(id) ?? 0) + 1)));
    const antall = spillere(n).map(p => hvilt.get(p.id) ?? 0);
    assert.ok(Math.max(...antall) - Math.min(...antall) <= 1, `hvilen er jevnt fordelt med ${n} på ${b}`);
  }
});

test('Blanding: alle får en makker fra hver av de tre andre styrkegruppene', () => {
  for (const [n, b] of [[16, 4], [24, 6]]) {
    const runder = kveld(n, b).slice(0, 3), gruppe = id => Math.floor(Number(id.slice(1)) / b), med = new Map(spillere(n).map(p => [p.id, []]));
    for (const r of runder) for (const k of r.kamper) for (const [x, y] of [k.a, k.b]) { med.get(x).push(gruppe(y)); med.get(y).push(gruppe(x)); }
    for (const [id, g] of med) assert.deepEqual([...g].sort(), [0, 1, 2, 3].filter(x => x !== gruppe(id)), id);
  }
});

test('Tilpasning: to grupper delt på hele baner', () => {
  assert.deepEqual([2, 3, 4, 5, 6, 7].map(halvdeler), [[2, 0], [3, 0], [2, 2], [3, 2], [3, 3], [4, 3]]);
  const runder = kveld(24, 6), r = runder[3], tall = nivatall(runder.slice(0, 3), DYNAMISK, styrke);
  const sterkest = [...tall].sort((a, b) => b[1] - a[1]).slice(0, 12).map(x => x[0]);
  assert.deepEqual(r.kamper.filter(k => k.bane <= 3).flatMap(k => [...k.a, ...k.b]).sort(), sterkest.sort());
});

test('Finalerundene: fire og fire etter nivå, uten samme makker om igjen', () => {
  const runder = kveld(24, 6), makkere = new Map();
  for (const r of runder.slice(6)) {
    const snitt = r.kamper.map(k => [...k.a, ...k.b].reduce((s, id) => s + styrke(id), 0) / 4);
    assert.ok(snitt[0] > snitt[5] + 150, 'bane 1 er øverst');
    for (const k of r.kamper) assert.ok(Math.max(...[...k.a, ...k.b].map(styrke)) - Math.min(...[...k.a, ...k.b].map(styrke)) < 300);
  }
  for (const r of runder) for (const k of r.kamper) for (const l of [k.a, k.b]) { const n = [...l].sort().join(); makkere.set(n, (makkere.get(n) ?? 0) + 1); }
  assert.ok([...makkere.values()].filter(x => x > 1).length <= 4);
});

const kamp = (nr, fase, poeng, a, b, x, bane = 1) => ({ nr, fase, poeng, sone: 'sosial', kamper: [{ bane, a, b }], hviler: [], resultat: { [bane]: x } });
test('nivåtallet: å tape med en svak makker koster lite, og startnivå og flytting teller', () => {
  const rating = id => ({ a: 1300, b: 900, c: 1200, d: 1200 })[id], t = nivatall([kamp(1, 1, 11, ['a', 'b'], ['c', 'd'], { a: 5, b: 6 })], DYNAMISK, rating);
  assert.ok(t.get('a') > 1300, 'tapet var mindre enn ventet');
  assert.ok(Math.abs(t.get('a') + t.get('b') + t.get('c') + t.get('d') - 4600) < 1e-9);
  const jevnt = nivatall([kamp(1, 1, 15, ['a', 'b'], ['c', 'd'], { a: 9, b: 6 })], DYNAMISK, () => 1000);
  assert.ok(jevnt.get('a') > 1010 && jevnt.get('a') < 1025);
  const d = { ...DYNAMISK, start: [{ id: 'a', tall: 1500 }], juster: [{ id: 'a', tall: -100, nr: 2 }] }, runder = [kamp(1, 1, 11, ['a', 'b'], ['c', 'd'], { strok: true })];
  assert.equal(nivatall([], d, rating, ['a']).get('a'), 1500);
  assert.equal(nivatall(runder, d, rating).get('a'), 1400, 'strøket kamp teller ikke, men flyttingen gjør det');
});

test('siste ball: når nok baner er ferdige, deles de uspilte poengene likt', () => {
  const r = (n, ferdig, fase = 1) => ({ fase, poeng: 11, sone: 'sosial', kamper: numre(n).map(bane => ({ bane, a: ['a', 'b'], b: ['c', 'd'] })), hviler: [], resultat: Object.fromEntries(numre(ferdig).map(b => [b, { a: 6, b: 5 }])) });
  const grense = n => numre(n).find(x => kanStoppes(r(n, x)));
  assert.deepEqual([2, 3, 4, 5, 6, 7].map(grense), [2, 2, 3, 3, 4, 5]);
  assert.equal(kanStoppes(r(6, 5, 3)), false, 'finalerundene spilles ferdig');
  assert.equal(kanStoppes({ ...r(6, 5), fase: undefined }), false, 'runder fra før versjon 45 i de andre formatene');
  const vanlig = { ...r(6, 4), fase: undefined, ball: true };
  assert.equal(kanStoppes(vanlig), true, 'gjelder alle Americano-formatene');
  assert.deepEqual(stilling([{ ...vanlig, kamper: [vanlig.kamper[0]], poeng: 15, resultat: { 1: { a: 7, b: 4 } } }]).map(x => x.poeng), [9, 9, 6, 6]);
  assert.deepEqual(stilling([{ ...vanlig, ball: undefined, kamper: [vanlig.kamper[0]], poeng: 15, resultat: { 1: { a: 7, b: 4 } } }]).map(x => x.poeng), [7, 7, 4, 4]);
  const del = (poeng, a, b) => { const x = fylt({ fase: 1, poeng, resultat: { 1: { a, b } } }, { bane: 1 }); return [x.a, x.b]; };
  assert.deepEqual([del(11, 3, 2), del(15, 3, 2), del(15, 8, 4), del(11, 6, 5)], [[6, 5], [8, 7], [10, 6], [6, 5]]);
  const x = r(6, 4), k = x.kamper[5];
  assert.deepEqual(forKamp(x, k, { a: 3, b: 2 }).resultat[6], { a: 3, b: 2 });
  assert.throws(() => forKamp(x, k, { a: 9, b: 3 }), /11 til sammen/);
  assert.throws(() => forKamp(r(6, 3), k, { a: 3, b: 2 }), /11 til sammen/);
});

test('tabellen: bare finalerundene teller, og poengene fra hele kvelden skiller de som står likt', () => {
  const runder = [kamp(1, 1, 11, ['a', 'b'], ['c', 'd'], { a: 9, b: 2 }), kamp(2, 2, 13, ['a', 'c'], ['b', 'd'], { a: 6, b: 7 })];
  assert.deepEqual(dynamiskTabell(runder).map(x => [x.id, x.poeng]), [['b', 16], ['a', 15], ['d', 9], ['c', 8]]);
  runder.push(kamp(3, 3, 15, ['a', 'd'], ['b', 'c'], { a: 8, b: 7 }), kamp(4, 3, 15, ['c', 'd'], ['a', 'b'], { a: 8, b: 7 }));
  assert.deepEqual(dynamiskTabell(runder).map(x => [x.id, x.poeng, x.total, x.plass]), [['d', 16, 25, 1], ['a', 15, 30, 2], ['c', 15, 23, 3], ['b', 14, 30, 4]]);
  assert.deepEqual(dynamiskTabell(runder, true).map(x => [x.id, x.plass]).slice(0, 2), [['a', 1], ['b', 1]]);
  assert.deepEqual(stillinger(runder, { dynamisk: DYNAMISK })[0].liste[0].id, 'd');
  // En stoppet kamp teller med poengene som ble delt.
  assert.equal(dynamiskTabell([kamp(1, 1, 11, ['a', 'b'], ['c', 'd'], { a: 3, b: 2 })])[0].poeng, 6);
});

test('bytter admin to spillere, blir lagene på banen så jevne som mulig', () => {
  const tall = new Map([['a', 1300], ['b', 1200], ['c', 1100], ['d', 1000]]), k = jevnBane({ bane: 1, a: ['a', 'b'], b: ['c', 'd'] }, [], tall);
  assert.deepEqual([k.a, k.b], [['a', 'd'], ['b', 'c']]);
  const igjen = jevnBane(k, [kamp(1, 1, 11, ['a', 'd'], ['b', 'c'], { a: 6, b: 5 })], tall);
  assert.deepEqual([igjen.a, [...igjen.b].sort()], [['a', 'c'], ['b', 'd']], 'ikke samme makker om igjen');
});

test('beregnet sluttid og jevnhet', () => {
  const min = 60e3, r = (nr, fase, poeng, start) => ({ ...kamp(nr, fase, poeng, ['a', 'b'], ['c', 'd'], { a: 9, b: poeng - 9 }), opprettet: { toMillis: () => start * min } });
  const runder = [r(1, 1, 11, 100), r(2, 1, 11, 111)];
  assert.equal(ferdigTid(runder, DYNAMISK, 122 * min), null, 'for tidlig å si noe');
  runder.push(r(3, 1, 11, 122));
  assert.equal(ferdigTid(runder, DYNAMISK, 133 * min) / min, 133 + 3 * 13 + 3 * 15, 'ett minutt per poeng');
  assert.equal(ferdigTid(runder, kuttRunde(DYNAMISK, 3), 133 * min) / min, 133 + 2 * 13 + 3 * 15);
  runder.push(r(4, 2, 13, 175));
  assert.equal(ferdigTid(runder, DYNAMISK, 188 * min) / min, 188 + 2 * 13 + 3 * 15, 'en lang pause sier ikke noe om tempoet');
  assert.deepEqual(jevnhet(runder).map(x => x && Math.round(x * 10) / 10), [9.5, 5.8, null]);
});
