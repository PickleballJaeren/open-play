import test from 'node:test';
import assert from 'node:assert/strict';
import { nesteNiva, banerI, rangering, flytting, nyRating, sluttresultat } from './nivaspill.js';
import { best3, forKamp, avsluttRunde, nokkel, erFerdig, alle, byttSpillere, lagreBytte, vinnerpoeng } from './runde.js';

const slump = (x = 5) => () => (x = (x * 48271) % 2147483647) / 2147483647;
const S = (n, fra = 0) => Array.from({ length: n }, (_, i) => ({ id: `s${String(i + fra).padStart(2, '0')}` }));
const rating = id => 1200 - Number(id.slice(1)) * 10;          // s00 er best
const nummer = n => Array.from({ length: n }, (_, i) => i + 1);
const lag = (sp, runder, baner, mer = {}) => nesteNiva(sp, runder, nummer(baner), { poeng: 15, rating, tilfeldig: slump(), ...mer });
// Den med lavest nummer vinner alltid
const spill = (r, r2 = slump(9)) => ({ ...r, resultat: Object.fromEntries(r.kamper.map(k => {
  const p = k.poeng, a = Math.floor(r2() * (p + 1));
  return [nokkel(k), { a, b: p - a }];
})) });
const ider = (r, i) => banerI(r)[i].ider.slice().sort();

test('runde 1 går etter rating, med fire eller fem per bane', () => {
  const r = lag(S(13), [], 3);
  assert.deepEqual(banerI(r).map(b => b.ider.length), [4, 4, 5]);
  assert.deepEqual(ider(r, 0), ['s00', 's01', 's02', 's03']);
  assert.deepEqual(banerI(r).map(b => b.kamper.length), [3, 3, 5]);
  assert.deepEqual([r.kamper[0].poeng, r.kamper.at(-1).poeng], [15, 9]);
  assert.equal(lag(S(3), [], 3), null);
  assert.equal(lag(S(8), [], 0), null);
});
test('alle på banen er partner med alle én gang, og hviler like mye', () => {
  for (const n of [4, 5]) {
    const { kamper, ider: alleId } = banerI(lag(S(n), [], 1))[0], par = kamper.flatMap(k => [k.a, k.b]).map(p => [...p].sort().join());
    assert.equal(new Set(par).size, n * (n - 1) / 2);
    assert.equal(par.length, new Set(par).size);
    for (const id of alleId) assert.equal(kamper.filter(k => ![...k.a, ...k.b].includes(id)).length, n - 4);
    kamper.forEach(k => assert.equal(new Set([...k.a, ...k.b, k.hviler].filter(Boolean)).size, n));
  }
});
test('vinneren rykker opp og den siste ned', () => {
  const r = spill(lag(S(12), [], 3)), neste = lag(S(12), [r], 3), f = flytting(r, neste);
  const plass = banerI(r).map(b => rangering(r, b, rating).map(x => x.id));
  assert.deepEqual(plass.map(p => p.map(id => f[id].vei)), [['blir', 'blir', 'blir', 'ned'], ['opp', 'blir', 'blir', 'ned'], ['opp', 'blir', 'blir', 'blir']]);
  assert.deepEqual(plass.map(p => f[p[0]].til), [1, 1, 2]);
});
test('rekkefølgen er seire, så poengforskjell, så rating', () => {
  const r = lag(S(4), [], 1);
  const med = (...p) => ({ ...r, resultat: { '1-1': { a: p[0], b: 15 - p[0] }, '1-2': { a: p[1], b: 15 - p[1] }, '1-3': { a: p[2], b: 15 - p[2] } } });
  const rang = x => rangering(x, banerI(x)[0], rating).map(y => y.id);
  const [w] = r.kamper[0].a;                                    // er på lag a i alle tre
  assert.equal(rang(med(15, 15, 15))[0], w);
  assert.equal(rang(med(0, 0, 0)).at(-1), w);
  const uavgjort = { ...r, resultat: { '1-1': { a: 5, b: 5 }, '1-2': { strok: true }, '1-3': { strok: true } } };
  assert.deepEqual(rang(uavgjort), ['s00', 's01', 's02', 's03']);
});
test('tilfeldige kvelder: ingen forsvinner, ingen dobles, og ingen venter to runder på rad', () => {
  const r2 = slump(77);
  for (let n = 4; n <= 30; n++) for (const baner of [1, 2, 3, 5, 7]) {
    let sp = S(n); const runder = [];
    for (let i = 0; i < 8; i++) {
      if (i === 3) sp = [...sp.slice(1), ...S(1, 90)];         // én går, én kommer
      if (i === 5 && sp.length > 5) sp = sp.slice(2);
      const r = lag(sp, runder, baner);
      const b = Math.min(baner, Math.floor(sp.length / 4));
      assert.deepEqual(alle(r).sort(), sp.map(x => x.id).sort());
      const str = banerI(r).map(x => x.ider.length);
      assert.ok(str.length === b && str.every(x => x === 4 || x === 5), `${n}/${baner}: ${str}`);
      assert.equal(r.hviler.length, Math.max(0, sp.length - 5 * b));
      const for_ = runder.at(-1);
      if (for_ && r.hviler.length + for_.hviler.length <= sp.length - 1) assert.ok(!r.hviler.some(id => for_.hviler.includes(id)), `${n}/${baner}`);
      runder.push(spill(r, r2));
    }
  }
});
test('best av 3', () => {
  assert.deepEqual([0, 9, 10, 12, 13, 14].map(vinnerpoeng), [11, 11, 12, 14, 15, 15]);
  const g = (a, b) => ({ a, b });
  assert.deepEqual(best3([g(11, 7), g(9, 11), g(15, 14)]), { a: 2, b: 1, games: [g(11, 7), g(9, 11), g(15, 14)] });
  assert.equal(best3([g(11, 7), g(11, 2)]).b, 0);
  for (const feil of [[g(11, 7)], [g(11, 10), g(11, 2)], [g(11, 7), g(11, 2), g(11, 3)], [g(11, 7), g(7, 11)], [g(16, 15), g(11, 1)], []]) assert.equal(best3(feil), null);
  const r = lag(S(4), [], 1, { format: 'best3' }), k = r.kamper[0];
  assert.throws(() => forKamp(r, k, { games: [g(11, 7)] }), /vunnet to/);
  const f = forKamp(r, k, { games: [g(11, 7), g(11, 9)] });
  assert.equal(f.sist, '1-1');
  assert.throws(() => forKamp({ ...r, ...f }, k, { games: [g(11, 7), g(11, 8)] }), /Noen har alt ført 2–0/);
  assert.deepEqual(avsluttRunde(r, { '1-1': { a: 1, b: 0 } }).resultat['1-1'], { a: 1, b: 0 });
  assert.throws(() => avsluttRunde(r, { '1-1': { a: 11, b: 7 } }), /Bane 1, kamp 1/);
});
test('føring, tidlig avslutning og ombytting på bane med fem', () => {
  const r = lag(S(9), [], 2), k = r.kamper.at(-1);
  assert.throws(() => forKamp(r, k, { a: 9, b: 6 }), /9 til sammen/);
  assert.deepEqual(forKamp(r, k, { a: 5, b: 4 }).resultat, { '2-5': { a: 5, b: 4 } });
  assert.ok(erFerdig({ ...r, ...avsluttRunde(r, { '2-5': { a: 0, b: 0 } }) }));
  const s = spill(r), til = byttSpillere(s, 's00', 's08');
  assert.deepEqual(alle(til).sort(), alle(r).sort());
  assert.ok(til.kamper.filter(x => x.bane === 2).every(x => new Set([...x.a, ...x.b, x.hviler]).size === 5));
  assert.deepEqual(Object.keys(lagreBytte(s, s, til).resultat).filter(x => x.startsWith('1')), []);
});
test('rating: jevnt lag gir ti opp og ned, og favoritten tjener lite', () => {
  const r = { ...lag(S(4), [], 1), resultat: { '1-1': { a: 9, b: 6 } } }, k = r.kamper[0];
  const lik = nyRating([r], () => 1000);
  assert.deepEqual([lik.get(k.a[0]), lik.get(k.b[0])], [1010, 990]);
  assert.equal(nyRating([r], id => (k.a.includes(id) ? 1400 : 1000)).get(k.a[0]), 1402);
  assert.equal(nyRating([{ ...r, resultat: { '1-1': { strok: true } } }], () => 1000).get(k.a[0]), 1000);
});
test('sluttresultat bruker siste ferdige runde, men alle kamper teller i ratingen', () => {
  const a = spill(lag(S(8), [], 2)), b = lag(S(8), [a], 2), k = b.kamper[0];
  const halv = { ...b, resultat: { [nokkel(k)]: { a: 15, b: 0 } } };
  const s = sluttresultat([a, halv], rating);
  assert.deepEqual(s.map(x => x.id), banerI(a).flatMap(x => rangering(a, x, rating).map(y => y.id)));
  assert.equal(s.find(x => x.id === k.a[0]).kamper.length, 4);
  assert.ok(s.every(x => x.til === nyRating([a, halv], rating).get(x.id)));
});
