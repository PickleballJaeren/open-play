import test from 'node:test';
import assert from 'node:assert/strict';
import { trekkRunde, stilling } from './americano.js';
import { erFerdig, forKamp, avsluttRunde, byttSpillere, lagreBytte, byttUt, strykFor, alle, minKamp } from './runde.js';

const slump = (x = 11) => () => (x = (x * 48271) % 2147483647) / 2147483647;
const spillere = (miks, par = 0, fire = 0) => {
  const ut = [];
  for (let i = 0; i < miks; i++) ut.push({ id: `m${i}`, maate: 'miks', med: [] });
  for (let i = 0; i < par; i++) ut.push({ id: `p${i}a`, med: [`p${i}b`] }, { id: `p${i}b`, med: [`p${i}a`] });
  for (let i = 0; i < fire; i++) { const g = [0, 1, 2, 3].map(j => `f${i}${j}`); g.forEach(id => ut.push({ id, med: g.filter(x => x !== id) })); }
  return ut;
};
const ferdig = r => ({ ...r, resultat: Object.fromEntries(r.kamper.map(k => [k.bane, { a: 8, b: 7 }])) });
function kveld(p, baner, antall, r = slump()) {
  const runder = [];
  for (let i = 0; i < antall; i++) runder.push(ferdig(trekkRunde(p, runder, baner, 15, r)));
  return runder;
}
const nummer = n => Array.from({ length: n }, (_, i) => i + 4);
const par = runder => runder.flatMap(r => r.kamper.flatMap(k => [k.a, k.b])).map(x => [...x].sort().join('|'));
const hvil = (runder, id) => runder.filter(r => r.hviler.includes(id)).length;

test('alle er med nøyaktig én gang per runde, på hver sin bane, og par og grupper holder sammen', () => {
  const r = slump(3);
  for (const [m, p, f] of [[4, 0, 0], [5, 0, 0], [7, 0, 0], [8, 0, 0], [3, 1, 0], [6, 1, 1], [1, 2, 1], [0, 4, 0], [9, 3, 2], [28, 0, 0], [0, 0, 3], [2, 1, 2]]) {
    for (const baner of [1, 2, 4, 7]) {
      const alleSp = spillere(m, p, f);
      for (const runde of kveld(alleSp, nummer(baner), 6, r)) {
        assert.deepEqual(alle(runde).sort(), alleSp.map(x => x.id).sort());
        const b = runde.kamper.map(k => k.bane);
        assert.equal(new Set(b).size, b.length);
        assert.ok(b.every(x => nummer(baner).includes(x)));
        for (const s of alleSp) {
          const k = minKamp(runde, s.id);
          for (const v of s.med) assert.equal(minKamp(runde, v), k);
          if (k && s.med.length === 1) assert.ok([k.a, k.b].some(l => l.includes(s.id) && l.includes(s.med[0])));
        }
      }
    }
  }
});
test('Miks meg: ingen får samme partner to ganger på åtte runder med 10 spillere eller flere', () => {
  for (let n = 10; n <= 28; n++) {
    const p = par(kveld(spillere(n), nummer(7), 8, slump(n)));
    assert.equal(new Set(p).size, p.length, `${n} spillere`);
  }
});
test('hvilen er jevnt fordelt, og ingen hviler to runder på rad uten grunn', () => {
  for (let n = 5; n <= 28; n++) for (const baner of [1, 3, 5]) {
    const sp = spillere(n), runder = kveld(sp, nummer(baner), 9, slump(n)), h = sp.map(s => hvil(runder, s.id));
    assert.ok(Math.max(...h) - Math.min(...h) <= 1, `${n} spillere, ${baner} baner: ${h}`);
    if (runder[0].hviler.length * 2 <= n) runder.slice(1).forEach((r, i) => assert.ok(!r.hviler.some(id => runder[i].hviler.includes(id)), `${n}/${baner}`));
  }
});
test('par møter ulike motstandere', () => {
  const runder = kveld(spillere(0, 6), nummer(3), 5);
  const mot = runder.flatMap(r => r.kamper.map(k => [k.a[0].slice(0, 2), k.b[0].slice(0, 2)].sort().join('-')));
  assert.equal(new Set(mot).size, 15);
});
test('fast gruppe bytter partner og blir på samme bane', () => {
  const runder = kveld(spillere(8, 0, 1), nummer(3), 6);
  assert.equal(new Set(runder.map(r => minKamp(r, 'f00').bane)).size, 1);
  assert.equal(new Set(par(runder).filter(x => x.startsWith('f'))).size, 6);
});
test('sen spiller hviler ikke mer enn de andre, og den som går er borte', () => {
  const runder = kveld(spillere(9), nummer(2), 4), med = [...spillere(9), { id: 'sen', med: [] }];
  for (let i = 0; i < 5; i++) runder.push(ferdig(trekkRunde(med, runder, nummer(2), 15, slump(i + 1))));
  assert.ok(hvil(runder, 'sen') <= 1);
  assert.ok(!alle(trekkRunde(med.filter(x => x.id !== 'm3'), runder, nummer(2), 15)).includes('m3'));
});
test('for få spillere eller ingen baner gir ingen runde', () => {
  assert.equal(trekkRunde(spillere(3), [], [4], 15), null);
  assert.equal(trekkRunde(spillere(8), [], [], 15), null);
});

const R = { nr: 1, poeng: 15, kamper: [{ bane: 4, a: ['a', 'b'], b: ['c', 'd'] }, { bane: 5, a: ['e', 'f'], b: ['g', 'h'] }], hviler: ['i'], resultat: {}, sist: null };
test('føring av kamp', () => {
  const [k] = R.kamper, r = { ...R, ...forKamp(R, k, { a: 9, b: 6 }) };
  assert.deepEqual(r.resultat, { 4: { a: 9, b: 6 } });
  assert.equal(r.sist, '4');
  assert.throws(() => forKamp(R, k, { a: 9, b: 5 }), /15 til sammen/);
  assert.throws(() => forKamp(R, k, { a: 16, b: -1 }), /15/);
  assert.throws(() => forKamp(r, k, { a: 6, b: 9 }, undefined), /Noen har alt ført 9–6/);
  assert.doesNotThrow(() => forKamp(r, k, { a: 9, b: 6 }, undefined));
  assert.equal(forKamp(r, k, { a: 6, b: 9 }, { a: 9, b: 6 }).resultat[4].a, 6);
  assert.throws(() => forKamp(R, { ...k, a: ['a', 'x'] }, { a: 9, b: 6 }), /byttet om/);
});
test('runde avsluttes tidlig', () => {
  const r = { ...R, ...avsluttRunde(R, { 4: { a: 6, b: 4 }, 5: null }) };
  assert.ok(erFerdig(r));
  assert.deepEqual(r.resultat, { 4: { a: 6, b: 4 }, 5: { strok: true } });
  assert.throws(() => avsluttRunde(R, { 4: { a: 6, b: NaN } }), /Bane 4/);
  assert.throws(() => avsluttRunde(R, { 4: { a: 9, b: 9 } }), /Bane 4/);
});
test('ombytting nullstiller bare banene som endres', () => {
  const r = ferdig(R), til = byttSpillere(r, 'a', 'i');
  assert.deepEqual([til.kamper[0].a, til.hviler], [['i', 'b'], ['a']]);
  assert.deepEqual(lagreBytte(r, r, til).resultat, { 5: { a: 8, b: 7 } });
  assert.throws(() => lagreBytte(til, r, til), /endret av noen andre/);
});
test('stilling med hvilepoeng, strøket kamp og delt plass', () => {
  const halv = stilling([{ ...R, resultat: { 4: { a: 9, b: 6 } } }]);
  assert.equal(halv.find(x => x.id === 'i').poeng, 0);
  const s = stilling([{ ...R, resultat: { 4: { a: 9, b: 6 }, 5: { strok: true } } }]);
  assert.deepEqual(s.map(x => [x.id, x.poeng, x.plass, x.kamper]).slice(0, 3), [['a', 9, 1, 1], ['b', 9, 1, 1], ['e', 8, 3, 0]]);
  assert.equal(s.find(x => x.id === 'i').poeng, 8);
  assert.equal(s.at(-1).poeng, 6);
});

test('bytte ut og stryke i Americano', () => {
  const r = { ...R, resultat: { 5: { a: 8, b: 7 } } }, e = { ...r, ...byttUt(r, 'a', 'i') };
  assert.deepEqual([e.kamper[0].a, e.hviler, e.resultat[5].a, e.kamper[0].ute], [['i', 'b'], [], 8, undefined]);
  assert.throws(() => byttUt(r, 'e', 'ny'), /alt ført/);
  assert.throws(() => byttUt(r, 'i', 'ny'), /alt ført/);
  const s = { ...r, ...strykFor(r, 'a') };
  assert.ok(erFerdig(s));
  assert.equal(stilling([s]).find(x => x.id === 'b').poeng, 8);
});
