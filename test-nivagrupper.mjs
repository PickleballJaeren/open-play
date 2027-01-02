import test from 'node:test';
import assert from 'node:assert/strict';
import { foreslaGruppebaner, storrelser, testsnitt, foreslaGrupper, flyttTil, gruppebaner, gruppehindring, trekkGrupper, gruppestilling, stillinger, gruppeAv, utenGruppe, nivatall, medStyrke, flyttGrense, venter, naerGrensen, deltabell, tabelltall, visNiva } from './nivagrupper.js';
import { ryddPameldte, sonenavn } from './pamelding.js';
import { byttId } from './rydd.js';

const P = ider => ider.map(id => ({ id, sone: 'sosial', maate: 'miks', med: [] })), ider = (n, f = 's') => Array.from({ length: n }, (_, i) => `${f}${String(i).padStart(2, '0')}`);
const sum = l => l.reduce((s, x) => s + x, 0);

test('baner per gruppe', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9].map(b => foreslaGruppebaner(b)), [[1], [1, 1], [2, 1], [2, 2], [3, 2], [2, 2, 2], [2, 3, 2], [3, 3, 2], [3, 3, 3]]);
  assert.deepEqual(foreslaGruppebaner(7, 2), [4, 3]);
  assert.deepEqual(foreslaGruppebaner(0), []);
  assert.deepEqual(gruppebaner([2, 3, 4, 5, 6, 7, 8], [{ baner: 3 }, { baner: 2 }, { baner: 2 }]), [[2, 3, 4], [5, 6], [7, 8]]);
});
test('spillere per gruppe går opp i fire, og de ekstra havner i de største', () => {
  assert.deepEqual(storrelser(28, [3, 2, 2]), [12, 8, 8]);
  assert.deepEqual(storrelser(28, [3, 3, 1]), [12, 12, 4]);
  assert.deepEqual(storrelser(30, [3, 2, 2]), [13, 9, 8]);
  assert.deepEqual(storrelser(29, [3, 2, 2]), [13, 8, 8]);
  assert.deepEqual(storrelser(26, [3, 2, 2]), [9, 9, 8]);
  for (let n = 0; n <= 60; n++) for (const b of [[3, 2, 2], [3, 3, 1], [2, 1], [1], [4, 3]]) {
    const s = storrelser(n, b);
    assert.equal(sum(s), n);
    if (n >= 4 * b.length) assert.ok(s.every(x => x >= 4), `${n} på ${b}: ${s}`);
  }
});
test('snittet av testene krever to tester, og bruker siste resultat', () => {
  const r = (t, verdi, dato) => ({ test: t, verdi, dato, tid: 1 });
  assert.deepEqual(testsnitt([r('drop', 4, '2027-01-01'), r('drop', 6, '2027-01-08'), r('block', 7, '2027-01-01')]), { antall: 2, snitt: 7 });
  assert.deepEqual(testsnitt([r('drop', 4, '2027-01-01'), r('shot', 60, '2026-01-01')]), { antall: 1, snitt: null });
  assert.deepEqual(testsnitt([]), { antall: 0, snitt: null });
});
test('forslaget: best først, og plass til dem admin må plassere', () => {
  const alle = ider(28), s = id => (['s03', 's20'].includes(id) ? null : 9 - Number(id.slice(1)) / 5), g = foreslaGrupper(alle, s, [3, 2, 2]);
  assert.deepEqual(g.map(x => x.length), [11, 8, 7]);
  assert.ok(Math.min(...g[0].map(s)) >= Math.max(...g[1].map(s)) && Math.min(...g[1].map(s)) >= Math.max(...g[2].map(s)));
  assert.deepEqual(foreslaGrupper(alle, () => null, [3, 2, 2]), [[], [], []]);
  assert.deepEqual(foreslaGrupper([], s, [1]), [[]]);
  // Er bare halvparten testet, fylles ikke den øverste gruppen med dem.
  assert.deepEqual(foreslaGrupper(alle, id => (Number(id.slice(1)) < 14 ? 5 : null), [3, 2, 2]).map(x => x.length), [6, 4, 4]);
});
test('hindringer før start og underveis', () => {
  const g = [{ baner: 1, spillere: ['a', 'b', 'c', 'd'] }, { baner: 1, spillere: ['e', 'f', 'g', 'h'] }], alle = P([...'abcdefgh']);
  assert.equal(gruppehindring(g, alle, false), null);
  assert.match(gruppehindring([], alle, false), /Baner og poeng/);
  assert.match(gruppehindring(undefined, alle, false), /Baner og poeng/);
  assert.match(gruppehindring([{ baner: 1, spillere: [] }], alle, false), /ikke delt i nivåer/);
  assert.match(gruppehindring(g, P([...'abcdefghi']), false), /1 spiller er ikke plassert/);
  assert.equal(gruppehindring(g, P([...'abcdefghi']), true), null);
  assert.match(gruppehindring(g, P([...'abcdef']), false), /Nivå 2 har bare 2 spillere/);
  assert.equal(gruppehindring(g, P([...'abcdef']), true), null);
  assert.match(gruppehindring(g, P([...'abcefg']), true), /fire spillere/);
  assert.deepEqual([utenGruppe(g, P(['a', 'x'])), gruppeAv(g, 'e'), gruppeAv(undefined, 'e')], [['x'], 1, -1]);
});
test('hver gruppe spiller for seg på sine baner, og hvilen går på rundgang', () => {
  const alle = ider(30), g = [[3, 0, 13], [2, 13, 22], [2, 22, 30]].map(([baner, a, b]) => ({ baner, spillere: alle.slice(a, b) }));
  const runder = [], hvilt = Object.fromEntries(alle.map(id => [id, 0]));
  for (let nr = 1; nr <= 9; nr++) {
    const r = trekkGrupper(P(alle), runder, [1, 2, 3, 4, 5, 6, 7], 15, g);
    assert.deepEqual([r.nr, r.kamper.map(k => k.bane)], [nr, [1, 2, 3, 4, 5, 6, 7]]);
    assert.equal(r.delt, true);
    assert.equal(new Set([...r.kamper.flatMap(k => [...k.a, ...k.b]), ...r.hviler]).size, 30);
    for (const k of r.kamper) assert.deepEqual(new Set([...k.a, ...k.b].map(id => gruppeAv(g, id))), new Set([k.bane <= 3 ? 0 : k.bane <= 5 ? 1 : 2]));
    r.hviler.forEach(id => { hvilt[id]++; });
    runder.push({ ...r, resultat: Object.fromEntries(r.kamper.map(k => [k.bane, { a: 9, b: 6 }])) });
  }
  assert.ok(alle.slice(0, 22).every(id => hvilt[id] <= 1) && alle.slice(22).every(id => hvilt[id] === 0), JSON.stringify(hvilt));
  const s = gruppestilling(runder, g);
  assert.deepEqual(s.map(x => [x.navn, x.liste.length, x.liste[0].plass]), [['Nivå 1', 13, 1], ['Nivå 2', 9, 1], ['Nivå 3', 8, 1]]);
  assert.equal(sum(s.flatMap(x => x.liste.map(y => y.poeng))), 9 * (7 * 30 + 2 * 8));
});
test('sene, de som går, og en gruppe som blir for liten', () => {
  const g = [{ baner: 1, spillere: ['a', 'b', 'c', 'd'] }, { baner: 1, spillere: ['e', 'f', 'g', 'h'] }], r1 = trekkGrupper(P([...'abcdefgh']), [], [1, 2], 15, g);
  const r2 = trekkGrupper(P([...'abcdefgx']), [r1], [1, 2], 15, g);
  assert.deepEqual([r2.kamper.length, [...r2.hviler].sort()], [1, ['e', 'f', 'g']]);
  assert.equal(trekkGrupper(P([...'abcefg']), [r1], [1, 2], 15, g), null);
  const ny = flyttTil(flyttTil(g, 'x', 1), 'a', 1);
  assert.deepEqual(ny.map(x => x.spillere.join('')), ['bcd', 'efghxa']);
  assert.deepEqual(flyttTil(g, 'a', null)[0].spillere, ['b', 'c', 'd']);
  assert.equal(gruppestilling([{ ...r1, resultat: { 1: { a: 9, b: 6 }, 2: { a: 9, b: 6 } } }], flyttTil(g, 'a', null)).at(-1).navn, 'Uten nivå');
  assert.deepEqual(stillinger([r1], { delt: false }).map(x => [x.navn, x.liste.length]), [[null, 8]]);
});
test('i en delt trening er alle påmeldt alene, og slettede spillere blir anonyme i gruppen', () => {
  const s = ['a', 'b'].map(id => ({ id, navn: id })), kart = { a: { sone: 'sosial', maate: 'venn', med: ['b'] }, b: { sone: 'sosial', maate: 'venn', med: ['a'] } };
  assert.deepEqual(ryddPameldte(kart, s, true).map(p => [p.maate, p.med]), [['miks', []], ['miks', []]]);
  assert.deepEqual(ryddPameldte(kart, s).map(p => p.med), [['b'], ['a']]);
  assert.deepEqual([sonenavn('sosial', { delt: true }), sonenavn('sosial', {}), sonenavn('niva', { delt: true })], ['Nivå Americano', 'Sosial Americano', 'Nivåspill']);
  assert.deepEqual(byttId({ grupper: [{ baner: 1, spillere: ['a', 'b'] }] }, 'a', 'x').grupper[0].spillere, ['x', 'b']);
});

const T = (id, tall, singles) => ({ id, teknikk: { rating: { soft: tall, power: tall, defense: tall, ...(singles ? { singles } : {}) } } });
test('nivåtallet: Allround uten Skinny Singles, så testene som anslag, ellers ingen', () => {
  const sp = [T('a', 1100, 700), T('b', 1000), { id: 'c' }, { id: 'd', teknikk: { rating: { soft: 1200, power: 1200, singles: 1200 } } }, { id: 'e' }], t = { a: 8, b: 6, c: 7, e: null };
  const n = nivatall(sp, id => ({ snitt: t[id] ?? null }));
  assert.deepEqual([n.get('a'), n.get('b'), n.get('c'), n.has('d'), n.has('e')], [{ tall: 1100, anslag: false }, { tall: 1000, anslag: false }, { tall: 1050, anslag: true }, false, false]);
  assert.deepEqual(nivatall([{ id: 'x' }, { id: 'y' }], id => ({ snitt: id === 'x' ? 7 : 5 })).get('x'), { tall: 1050, anslag: true });
  assert.equal(nivatall(sp, () => undefined).size, 2);
});
test('de åtte høyeste på nivå 1, de neste åtte på nivå 2, og så videre', () => {
  const sp = ider(24).map((id, i) => T(id, 1200 - i * 10)).reverse(), n = nivatall(sp, () => null), g = foreslaGrupper(sp.map(s => s.id), id => n.get(id).tall, foreslaGruppebaner(6));
  assert.deepEqual(g, [ider(24).slice(0, 8), ider(24).slice(8, 16), ider(24).slice(16)]);
  assert.deepEqual(foreslaGrupper(ider(26), id => -Number(id.slice(1)), [2, 2, 2]).map(x => [x.length, venter(x.length, 2)]), [[9, 1], [9, 1], [8, 0]]);
});
test('pluss og minus flytter den som er nærmest grensen', () => {
  const alle = ider(12), n = new Map(alle.map((id, i) => [id, { tall: 1100 - i * 5 }])), g = [0, 4, 8].map(x => ({ baner: 1, spillere: alle.slice(x, x + 4) }));
  const s = (i, d) => flyttGrense(g, i, d, n).map(x => x.spillere.length);
  assert.deepEqual([s(0, 1), s(0, -1), s(1, 1), s(1, -1), s(2, 1), s(2, -1)], [[5, 3, 4], [3, 5, 4], [4, 5, 3], [4, 3, 5], [4, 3, 5], [4, 5, 3]]);
  assert.ok(flyttGrense(g, 0, 1, n)[0].spillere.includes('s04') && flyttGrense(g, 2, 1, n)[2].spillere.includes('s07'));
  assert.equal(flyttGrense([g[0]], 0, 1, n), null);
  assert.deepEqual(naerGrensen(g, n).map(x => [x.i, x.over, x.under]), [[0, 's03', 's04'], [1, 's07', 's08']]);
});
test('lagene blir jevnere på hvert nivå, og ingen får samme makker ofte', () => {
  let x = 9; const slump = () => (x = (x * 48271) % 2147483647) / 2147483647, alle = ider(24), n = new Map(alle.map((id, i) => [id, { tall: 1200 - i * 12 }]));
  const uten = [0, 12].map(f => ({ baner: 3, spillere: alle.slice(f, f + 12) })), jevn = medStyrke(uten, n);
  const kveld = g => { const r = [], par = {}; let d = 0, k = 0; for (let i = 0; i < 7; i++) { const ny = trekkGrupper(P(alle), r, [1, 2, 3, 4, 5, 6], 15, g, slump); r.push({ ...ny, resultat: {} }); for (const { a, b } of ny.kamper) { d += Math.abs(sum(a.map(id => n.get(id).tall)) - sum(b.map(id => n.get(id).tall))) / 2; k++; for (const l of [a, b]) { const m = [...l].sort().join(); par[m] = (par[m] ?? 0) + 1; } } } return [d / k, Math.max(...Object.values(par))]; };
  const [for_] = kveld(uten), [etter, mest] = kveld(jevn);
  assert.ok(etter < for_ / 2, `${for_} -> ${etter}`);
  assert.ok(mest <= 2);
  // En som slettes, forsvinner også fra nivåtallene
  assert.equal(JSON.stringify(byttId({ grupper: jevn }, 's00', 'z')).includes('s00'), false);
});

// ---------- Tabellen fra del 1 bestemmer ----------
const K = (nr, a, b, x, y, hviler = []) => ({ sone: 'sosial', nr, poeng: 15, hviler, kamper: [{ bane: 1, a, b }], resultat: { 1: { a: x, b: y } } });
test('tabellen fra del 1 tar med hvile og hvor mange runder hver var med på', () => {
  const t = deltabell([K(1, ['a', 'b'], ['c', 'd'], 10, 5), K(2, ['a', 'c'], ['b', 'e'], 9, 6, ['d'])]), finn = id => t.find(x => x.id === id);
  assert.deepEqual(finn('a'), { id: 'a', poeng: 19, runder: 2 });
  assert.deepEqual(finn('d'), { id: 'd', poeng: 13, runder: 2 });
  assert.deepEqual(finn('e'), { id: 'e', poeng: 6, runder: 1 });
  assert.deepEqual(deltabell([]), []);
  assert.deepEqual(deltabell([{ ...K(1, ['a', 'b'], ['c', 'd'], 0, 0), resultat: {} }]), []);
});
test('nivåene følger tabellen, og Allround skiller bare dem som står likt', () => {
  const ider_ = 'abcdefgh'.split(''), tabell = ider_.map((id, i) => ({ id, poeng: [40, 38, 35, 30, 30, 28, 20, 10][i], runder: i === 7 ? 2 : 5 }));
  const allround = new Map([['e', { tall: 1300 }], ['d', { tall: 1100 }], ['h', { tall: 1900 }]]), tall = tabelltall(tabell, [...ider_, 'ny'], allround);
  const g = foreslaGrupper([...ider_, 'ny'], id => tall.get(id)?.tall ?? null, [1, 1]);
  assert.deepEqual(g.map(x => [...x].sort().join('')), ['abce', 'dfgh']);
  assert.equal(tall.has('ny'), false);
  assert.deepEqual([tall.get('h').runder, tall.get('h').av, tall.get('h').poeng], [2, 5, 10]);
  const [grense] = naerGrensen(g.map(spillere => ({ baner: 1, spillere })), tall, 1);
  assert.deepEqual([grense.over, grense.under], ['e', 'd']);
  assert.equal(naerGrensen([{ spillere: ['a', 'b'] }, { spillere: ['c', 'd'] }], tall, 1).length, 0);
  assert.ok(tall.get('e').tall < 31 && tall.get('c').tall > tall.get('e').tall);
});

test('Åpen Americano: alle nivåene er med i samme tabell', () => {
  const grupper = [{ baner: 1, spillere: ['a', 'b', 'c', 'd'] }, { baner: 1, spillere: ['e', 'f', 'g', 'h'] }], delt = { delt: true, grupper }, felles = { ...delt, felles: true };
  const runder = [{ sone: 'sosial', nr: 1, poeng: 15, kamper: [{ bane: 1, a: ['a', 'b'], b: ['c', 'd'] }, { bane: 2, a: ['e', 'f'], b: ['g', 'h'] }], hviler: [], resultat: { 1: { a: 8, b: 7 }, 2: { a: 12, b: 3 } } }];
  const [alle, ...resten] = stillinger(runder, felles);
  assert.equal(resten.length, 0);
  assert.equal(alle.navn, null);
  assert.deepEqual(alle.liste.map(x => x.plass), [1, 1, 3, 3, 5, 5, 7, 7]);
  assert.deepEqual(alle.liste.slice(0, 2).map(x => x.id).sort(), ['e', 'f']);
  assert.equal(stillinger(runder, delt).length, 2);
  assert.deepEqual([felles, delt, { felles: true }, null].map(visNiva), [false, true, false, false]);
  assert.equal(sonenavn('sosial', felles), 'Åpen Americano');
});
