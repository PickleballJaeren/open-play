import test from 'node:test';
import assert from 'node:assert/strict';
import { banestorrelser, poengMedFem, uavgjort, byttPlass, flyttbare, flyttSpiller, nesteNiva, banerI, rangering, flytting, nyRating, sluttresultat } from './nivaspill.js';
import { byttUt, strykFor, apneKamper, best3, forKamp, avsluttRunde, nokkel, erFerdig, alle, byttSpillere, lagreBytte, vinnerpoeng } from './runde.js';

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
  assert.throws(() => lagreBytte(s, s, til), /ført et resultat/);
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

const for_ = (r, ...n) => ({ ...r, resultat: Object.fromEntries(n.map(k => [k, { a: 9, b: 6 }])) });
test('bytte ut midt i runden: førte kamper står på den som spilte dem', () => {
  const r = for_(lag(S(8), [], 2), '1-1'), ut = r.kamper[0].a[1], etter = { ...r, ...byttUt(r, ut, 'ny') };
  assert.ok(etter.kamper[0].a.includes(ut));
  assert.ok(etter.kamper.slice(1, 3).every(k => [...k.a, ...k.b].includes('ny') && ![...k.a, ...k.b].includes(ut)));
  assert.deepEqual(etter.kamper.slice(3), r.kamper.slice(3));
  const b = banerI(etter)[0];
  assert.equal(b.ider.length, 4);
  assert.ok(!b.ider.includes(ut) && b.ider.includes('ny'));
  const ferdig = { ...etter, resultat: { ...etter.resultat, ...spill(etter).resultat, '1-1': { a: 9, b: 6 } } };
  const sp = [...S(8).filter(x => x.id !== ut), { id: 'ny' }], neste = nesteNiva(sp, [ferdig], [1, 2], { poeng: 15, rating: id => (id === 'ny' ? 1000 : rating(id)) });
  assert.deepEqual(banerI(neste).map(x => x.ider.length), [4, 4]);
  const f = flytting(ferdig, neste);
  assert.deepEqual([Object.values(f).filter(x => x.vei === 'opp').length, Object.values(f).filter(x => x.vei === 'ned').length], [1, 1]);
  const s = sluttresultat([ferdig], id => (id === 'ny' ? 1000 : rating(id)));
  assert.deepEqual([s.find(x => x.id === ut).kamper.length, s.find(x => x.id === 'ny').kamper.length, s.at(-1).id], [1, 2, ut]);
});
test('bytte ut: tilbake igjen, inn fra venteplass, og ugyldige bytter', () => {
  const r = lag(S(11), [], 2), venter = r.hviler[0], [x] = r.kamper[0].a;
  const e = { ...r, ...byttUt(r, x, venter) };
  assert.deepEqual(e.hviler, []);
  const tilbake = { ...e, ...byttUt(e, venter, x) };
  assert.deepEqual(banerI(tilbake)[0].ider.slice().sort(), banerI(r)[0].ider.slice().sort());
  assert.throws(() => byttUt(r, x, r.kamper[0].b[0]), /alt på en bane/);
  assert.throws(() => byttUt(for_(r, '1-1', '1-2', '1-3', '1-4', '1-5'), x, 'ny'), /alt ført/);
});
test('stryke for en som går: bane med fem spiller kampene han skulle hvilt', () => {
  const r = lag(S(5), [], 1), x = r.kamper[0].a[0], e = { ...r, ...strykFor(r, x) };
  assert.equal(Object.values(e.resultat).filter(y => y.strok).length, 4);
  assert.equal(apneKamper(e, banerI(r)[0].ider[1]).length, 1);
  assert.equal(banerI(e)[0].ider.length, 4);
  const fire = lag(S(4), [], 1);
  assert.ok(erFerdig({ ...fire, ...strykFor(fire, 's00') }));
});
test('flytte én spiller fra fem til fire', () => {
  const r = lag(S(13), [], 3), [x] = banerI(r)[2].ider;
  assert.deepEqual(flyttbare(spill(r), x), []);
  assert.deepEqual([flyttbare(r, x), flyttbare(r, 's00'), flyttbare(r, 'utenfra')], [[1, 2], [], [1, 2]]);
  const til = flyttSpiller(r, x, 1);
  assert.deepEqual(banerI(til).map(b => b.ider.length), [5, 4, 4]);
  assert.deepEqual([til.kamper[0].poeng, til.kamper.at(-1).poeng], [9, 15]);
  assert.deepEqual(alle(til).sort(), alle(r).sort());
  const f = for_(r, '1-1', '2-1', '3-1'), g = flyttSpiller(f, x, 1);
  assert.deepEqual(Object.keys(lagreBytte(f, f, g).resultat).sort(), ['1-1', '2-1', '3-1']);
  const inn = lag(S(11), [], 2), v = inn.hviler[0];
  assert.deepEqual(flyttbare(inn, v), []);
});

test('bytte plass når noen har gått fra banen', () => {
  const r = for_(lag(S(8), [], 2), '1-1'), ut = r.kamper[0].a[1], e = { ...r, ...byttUt(r, ut, 'ny') };
  const [x] = banerI(e)[0].ider, [y] = banerI(e)[1].ider, til = byttPlass(e, x, y);
  assert.deepEqual(banerI(til).map(b => b.ider.length), [4, 4]);
  assert.ok(!banerI(til)[0].ider.includes(ut) && banerI(til)[0].ider.includes(y) && banerI(til)[1].ider.includes(x));
  const urort = lag(S(8), [], 2);
  assert.deepEqual(byttPlass(urort, x, y).kamper.map(({ ny, gikk, ...k }) => k), byttSpillere(urort, x, y).kamper);
  assert.equal(byttPlass(r, r.kamper[0].a[0], r.kamper[0].b[0]), r);
  // tre igjen: en ny kan settes inn
  const t = { ...r, ...strykFor(r, ut) };
  assert.deepEqual(flyttbare(t, 'ny'), [1, 2]);
  assert.deepEqual(banerI(flyttSpiller(t, 'ny', 1)).map(b => b.ider.length), [4, 4]);
});

test('størrelsen på banene er den samme som runden får', () => {
  assert.deepEqual([[3, 2], [8, 2], [9, 2], [13, 3], [14, 3], [17, 3], [12, 5], [29, 7], [9, 0]].map(([n, b]) => banestorrelser(n, b)), [[], [4, 4], [4, 5], [4, 4, 5], [4, 5, 5], [5, 5, 5], [4, 4, 4], [4, 4, 4, 4, 4, 4, 5], []]);
  for (let n = 4; n < 40; n++) for (let b = 1; b < 8; b++) {
    const r = nesteNiva(Array.from({ length: n }, (_, i) => ({ id: `s${i}` })), [], Array.from({ length: b }, (_, i) => i + 1), { poeng: 15 });
    assert.deepEqual(banestorrelser(n, b), banerI(r).map(x => x.ider.length));
  }
});
test('poeng med fem spillere, og når en kamp kan ende uavgjort', () => {
  assert.deepEqual([11, 13, 15, 20, 21, 25].map(poengMedFem), [7, 8, 9, 12, 13, 15]);
  assert.deepEqual(uavgjort(15, [4, 5]), { summer: [], velg: [] });
  assert.deepEqual(uavgjort(13, [4, 5]), { summer: [8], velg: [11, 15] });
  assert.deepEqual(uavgjort(13, [4]), { summer: [], velg: [] });
  assert.deepEqual(uavgjort(20, [4, 5]), { summer: [20, 12], velg: [19, 21] });
  assert.deepEqual(uavgjort(14, [4]), { summer: [14], velg: [13, 15] });
  assert.deepEqual(uavgjort(50, [4]).velg, [49]);
});
