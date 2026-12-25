import test from 'node:test';
import assert from 'node:assert/strict';
import { nesteNiva, banerI, baneneNaa, rangering, gjenstar, settBaner, flyttSpiller, byttPlass, byttInn, flytteliste, flyttAlle, settInn, banestorrelser, poengMedFem, nyRating, sluttresultat } from './nivaspill.js';
import { nokkel, res, erFerdig, alle, forKamp, kampnr, kampsum } from './runde.js';
import { nyPoeng, banerUt, nyeNumre, strykBaner, fyllAmericano } from './underveis.js';
import { trekkRunde, stilling } from './americano.js';

const slump = (x = 5) => () => (x = (x * 48271) % 2147483647) / 2147483647;
const S = n => Array.from({ length: n }, (_, i) => ({ id: `s${String(i).padStart(2, '0')}`, med: [] }));
const rating = id => (/^s/.test(id) ? 1200 - Number(id.slice(1)) * 10 : 900);
const lag = (n, baner, mer = {}) => nesteNiva(S(n), [], Array.from({ length: baner }, (_, i) => i + 1), { poeng: 15, rating, tilfeldig: slump(), ...mer });
const forst = (r, bane, n) => ({ ...r, resultat: { ...r.resultat, ...Object.fromEntries(r.kamper.filter(k => k.bane === bane).slice(0, n).map(k => [nokkel(k), { a: k.poeng - 6, b: 6 }])) } });
const paa = (r, bane) => banerI(r).find(b => b.bane === bane);
const uspilte = (r, bane) => r.kamper.filter(k => k.bane === bane && !res(r, k));
const delta = (r, bane, id) => r.kamper.filter(k => k.bane === bane && [...k.a, ...k.b].includes(id)).length;

test('fra fire til fem: 5, 3 eller 2 nye kamper til 9, og de spilte blir stående', () => {
  for (const [spilt, nye] of [[0, 5], [1, 3], [2, 2]]) {
    const r = forst(lag(8, 2), 1, spilt), e = flyttSpiller(r, 'ny', 1), u = uspilte(e, 1);
    assert.deepEqual([u.length, u.every(k => k.poeng === 9 && k.hviler), paa(e, 1).ider.length], [nye, true, 5]);
    assert.deepEqual(Object.entries(e.resultat), Object.entries(r.resultat));
    if (spilt) assert.equal(delta(e, 1, 'ny'), nye);                      // den nye spiller alle
    assert.ok(Math.max(...paa(e, 1).ider.filter(x => x !== 'ny').map(id => delta(e, 1, id))) - Math.min(...paa(e, 1).ider.filter(x => x !== 'ny').map(id => delta(e, 1, id))) <= 1);
    assert.deepEqual(u[0].ny, ['ny']);
    assert.deepEqual(e.kamper.filter(k => k.bane === 2), r.kamper.filter(k => k.bane === 2));
  }
  assert.throws(() => flyttSpiller(forst(lag(8, 2), 1, 3), 'ny', 1), /er ferdig/);
});

test('fra fem til fire: aldri flere kamper enn det var igjen', () => {
  for (const [spilt, nye] of [[0, 3], [1, 2], [2, 2], [3, 1], [4, 1]]) {
    const r = forst(lag(5, 1), 1, spilt), [ut, ...ider] = paa(r, 1).ider, e = settBaner(r, { 1: ider }), u = uspilte(e, 1);
    assert.deepEqual([u.length, u.every(k => k.poeng === 15 && !k.hviler), paa(e, 1).ider.length], [nye, true, 4]);
    assert.ok(u.length <= 5 - spilt && u.every(k => k.gikk[0] === ut));
  }
});

test('best av 3 får aldri flere kamper enn det var igjen', () => {
  const r = lag(8, 2, { format: 'best3' }), en = { ...r, resultat: { '1-1': { a: 2, b: 0, games: [] } } };
  assert.equal(uspilte(flyttSpiller(r, 'ny', 1), 1).length, 3);
  assert.equal(uspilte(flyttSpiller(en, 'ny', 1), 1).length, 2);
});

test('en går fra en bane med fire: de tre går til hver sin bane, den beste øverst', () => {
  const r = forst(forst(lag(16, 4), 3, 1), 2, 1), ut = r.kamper.find(k => k.bane === 3).b[0], f = flytteliste(r, 3, ut, rating);
  assert.deepEqual([f.spillere.length, f.baner, Object.values(f.valg)], [3, [1, 2, 4], [1, 2, 4]]);
  const e = flyttAlle(r, 3, f.valg);
  assert.deepEqual(baneneNaa(e).map(b => [b.bane, b.ider.length]), [[1, 5], [2, 5], [4, 5]]);
  assert.deepEqual([uspilte(e, 3).length, e.kamper.filter(k => k.bane === 3).length], [0, 1]);      // den spilte kampen står
  assert.equal(nyRating([e], rating).get(ut) !== rating(ut), true);
  // Neste runde: 15 spillere på tre baner med fem
  let g = e; for (const b of [1, 2, 4]) g = forst(g, b, 9);
  assert.ok(erFerdig(g));
  const neste = nesteNiva(S(16).filter(x => x.id !== ut), [g], [1, 2, 3, 4], { poeng: 15, rating });
  assert.deepEqual(banerI(neste).map(b => [b.bane, b.ider.length]), [[1, 5], [2, 5], [3, 5]]);
});

test('er det for få baner, venter resten og beholder plassen sin', () => {
  const r = lag(12, 3), ut = paa(r, 2).ider[0], { valg, spillere } = flytteliste(r, 2, ut, rating), e = flyttAlle(r, 2, valg);
  assert.deepEqual(Object.values(valg), [1, 3, null]);
  assert.deepEqual([paa(e, 2).ider, gjenstar(e, 2), uspilte(e, 2).length], [[spillere[2]], 3, 0]);
  const g = forst(forst(e, 1, 9), 3, 9), neste = nesteNiva(S(12).filter(x => x.id !== ut), [g], [1, 2, 3], { poeng: 15, rating });
  assert.deepEqual([alle(neste).length, banerI(neste).map(b => b.ider.length)], [11, [5, 5]]);
  // Ingen steder å gå: alle fire venter når banen stoppes
  const alene = flyttAlle(lag(4, 1), 1, { s00: null, s01: null, s02: null, s03: null });
  assert.deepEqual([paa(alene, 1).ider.length, erFerdig(alene)], [4, true]);
});

test('bytte inn fra venteplass og fra en bane med fem', () => {
  const r = forst(lag(11, 2), 1, 1), [ut] = paa(r, 1).ider, inn = r.hviler[0], e = byttInn(r, ut, inn);
  assert.deepEqual([e.hviler, paa(e, 1).ider.includes(inn), paa(e, 1).ider.includes(ut), paa(e, 1).ider.length], [[], true, false, 5]);
  const q = forst(lag(9, 2), 2, 1), fra5 = paa(q, 2).ider[1], g = byttInn(q, paa(q, 1).ider[0], fra5);
  assert.deepEqual([paa(g, 1).ider.includes(fra5), paa(g, 1).ider.length, paa(g, 2).ider.length], [true, 4, 4]);
});

test('nye går rett inn der det er plass, og fire som venter får en ledig bane', () => {
  const r = lag(12, 3), a = settInn(r, ['n1', 'n2']);
  assert.deepEqual(a.inn, { n1: 3, n2: 2 });
  const fullt = settInn(lag(10, 2), ['n1']);
  assert.deepEqual([fullt.inn, fullt.runde.kamper.length], [{}, 10]);
  const venter = lag(13, 2), b = settInn(venter, ['n1'], [7]);
  assert.deepEqual([venter.hviler.length, paa(b.runde, 7).ider.length, b.runde.hviler], [3, 4, []]);
  // Er de andre snart ferdige, blir det færre kamper på den nye banen
  assert.equal(uspilte(settInn(forst(forst(venter, 1, 4), 2, 4), ['n1'], [7]).runde, 7).length, 1);
  // Tre igjen etter en strøket bane blir fire igjen
  const tre = settBaner(lag(8, 2), { 2: paa(lag(8, 2), 2).ider.slice(1) }), c = settInn(tre, ['n1']);
  assert.deepEqual([c.inn, paa(c.runde, 2).ider.length, uspilte(c.runde, 2).length], [{ n1: 2 }, 4, 3]);
});

test('tilfeldige endringer: ingen spilt kamp forsvinner, og alle står ett sted', () => {
  const t = slump(31), velg = l => l[Math.floor(t() * l.length)];
  for (let runde = 0; runde < 600; runde++) {
    let r = lag(8 + Math.floor(t() * 18), 2 + Math.floor(t() * 4)), nr = 0; const borte = new Set();
    for (let i = 0; i < 12; i++) {
      const u = r.kamper.filter(k => !res(r, k)); if (!u.length) break;
      const k = velg(u), foer = r, fort = forKamp(r, k, { a: k.poeng - 1, b: 1 });
      r = { ...r, resultat: fort.resultat };
      const b = velg(baneneNaa(r)), x = velg(b.ider), handling = Math.floor(t() * 5);
      try {
        if (handling === 0) { const f = flytteliste(r, b.bane, x, rating); if (gjenstar(r, b.bane) && b.ider.length === 4) { r = flyttAlle(r, b.bane, f.valg); borte.add(x); } }
        if (handling === 1 && b.ider.length === 5) { r = settBaner(r, { [b.bane]: b.ider.filter(y => y !== x) }); borte.add(x); }
        if (handling === 2) r = settInn(r, [`n${nr++}`]).runde;
        if (handling === 3) r = byttPlass(r, x, velg(velg(baneneNaa(r)).ider));
        if (handling === 4) { const kan = flyttbare2(r, x); if (kan.length) r = flyttSpiller(r, x, velg(kan)); }
      } catch (e) { if (!e.vis && !/ferdig|få spillere/.test(e.message)) throw e; }
      for (const [n, y] of Object.entries(foer.resultat)) if (!y.strok) assert.deepEqual(r.resultat[n], y);
      const steder = [...baneneNaa(r).flatMap(y => y.ider), ...r.hviler];
      assert.equal(new Set(steder).size, steder.length);
      assert.ok([...borte].every(y => !steder.includes(y)));
      assert.equal(new Set(r.kamper.map(nokkel)).size, r.kamper.length);
      assert.ok(Object.keys(r.resultat).every(n => r.kamper.some(y => nokkel(y) === n)));
      for (const y of baneneNaa(r)) {
        for (const z of uspilte(r, y.bane)) assert.ok([...z.a, ...z.b, z.hviler].filter(Boolean).every(id => y.ider.includes(id)), 'bare de som er på banen spiller');
        assert.ok(y.ider.length <= 5);
      }
    }
    // Resten av runden spilles, og neste runde får med alle én gang
    for (const y of baneneNaa(r)) for (const z of uspilte(r, y.bane)) r = { ...r, resultat: { ...r.resultat, [nokkel(z)]: { a: 0, b: z.poeng } } };
    const med = [...baneneNaa(r).flatMap(y => y.ider), ...r.hviler], neste = nesteNiva(med.map(id => ({ id })), [r], [1, 2, 3, 4, 5], { poeng: 15, rating });
    assert.ok(erFerdig(r) && sluttresultat([r], rating).length > 0);
    if (med.length >= 4) assert.deepEqual(alle(neste).sort(), [...med].sort());
  }
});
const flyttbare2 = (r, x) => { const b = baneneNaa(r).find(y => y.ider.includes(x)); return b.ider.length === 5 ? baneneNaa(r).filter(y => y !== b && y.ider.length === 4 && gjenstar(r, y.bane)).map(y => y.bane) : []; };

test('poengforskjellen regnes etter hvor lang kampen var', () => {
  const r = { sone: 'niva', poeng: 15, format: 'poeng', kamper: [{ bane: 1, nr: 1, a: ['a', 'b'], b: ['c', 'd'], poeng: 15 }, { bane: 1, nr: 2, a: ['c', 'a'], b: ['b', 'd'], poeng: 9 }], resultat: { '1-1': { a: 9, b: 6 }, '1-2': { a: 7, b: 2 } } };
  assert.deepEqual(rangering(r, paa(r, 1), () => 1000).map(x => x.id), ['a', 'c', 'b', 'd']);
});

test('nye poeng gjelder bare kamper uten resultat', () => {
  const r = forst(lag(9, 2), 1, 1), e = { ...r, ...nyPoeng(r, 11) };
  assert.deepEqual([kampsum(e, e.kamper[0]), kampsum(e, e.kamper[1]), e.kamper.at(-1).poeng, e.kamper[1].fraPoeng, e.poeng], [15, 11, poengMedFem(11), 15, 11]);
  assert.deepEqual(e.summer.sort((a, b) => a - b), [7, 11, 15]);
  const s = { sone: 'sosial', nr: 2, poeng: 15, kamper: [{ bane: 4, a: ['a', 'b'], b: ['c', 'd'] }, { bane: 5, a: ['e', 'f'], b: ['g', 'h'] }], hviler: [], resultat: { 4: { a: 9, b: 6 } } }, t = { ...s, ...nyPoeng(s, 11) };
  assert.deepEqual([t.poeng, kampsum(t, t.kamper[0]), kampsum(t, t.kamper[1])], [15, 15, 11]);
  assert.equal(nyPoeng({ ...s, resultat: {} }, 11).poeng, 11);
  assert.throws(() => forKamp(t, t.kamper[1], { a: 9, b: 6 }), /11 til sammen/);
});

test('banene i bruk beholder nummeret når antallet endres', () => {
  const okt = { baner: 7, fordeling: { niva: 3, sosial: 2, teknikk: 0, test: 0 } }, r = forst(lag(12, 3), 2, 3);
  assert.deepEqual(nyeNumre(okt, { niva: 4, sosial: 2, teknikk: 1 }), { niva: [1, 2, 3, 6], sosial: [4, 5], teknikk: [7], test: [] });
  assert.deepEqual(banerUt('niva', [1, 2, 3], 1, r), [2]);                // ferdig bane først
  assert.deepEqual(banerUt('niva', [1, 2, 3], 1, lag(12, 3)), [3]);
  assert.deepEqual(banerUt('niva', [1, 2, 3, 6], 1, lag(12, 3)), [6]);    // ikke i bruk
  assert.deepEqual(banerUt('teknikk', [5, 6], 1, null, [{ ovelse: 'dink', baner: [{ bane: '6A', spillere: [] }] }]), [5]);
  const banenr = nyeNumre(okt, { niva: 2, sosial: 3 }, { niva: [2] });
  assert.deepEqual(banenr, { niva: [1, 3], sosial: [2, 4, 5], teknikk: [], test: [] });
  assert.deepEqual(nyeNumre({ ...okt, banenr }, { niva: 3, sosial: 3 }).niva, [1, 3, 6]);
});

test('Americano: stryke en bane, og ta i bruk en ledig når fire hviler', () => {
  const r = trekkRunde(S(12), [], [4, 5], 15, slump()), stopp = strykBaner(r, [5]);
  assert.deepEqual([r.hviler.length, stopp.resultat], [4, { 5: { strok: true } }]);
  const e = fyllAmericano(r, S(12), [], [4, 5, 6], 15, null, slump());
  assert.deepEqual([e.runde.kamper.map(k => k.bane), e.runde.hviler, Object.keys(e.inn).length], [[4, 5, 6], [], 4]);
  assert.equal(stilling([e.runde]).length, 12);
  const tre = fyllAmericano(trekkRunde(S(11), [], [4, 5], 15, slump()), S(11), [], [4, 5, 6], 15);
  assert.deepEqual([tre.inn, tre.runde.hviler.length], [{}, 3]);
  // Den nye og de tre som hviler er fire
  const ny = fyllAmericano(trekkRunde(S(11), [], [4, 5], 15, slump()), S(12), [], [4, 5, 6], 11);
  assert.deepEqual([ny.runde.kamper[2].poeng, ny.runde.hviler], [11, []]);
  // I Nivå Americano må de fire være i samme gruppe
  const g = [{ baner: 1, spillere: S(6).map(x => x.id) }, { baner: 1, spillere: S(12).slice(6).map(x => x.id) }];
  const delt = { ...r, kamper: [{ bane: 4, a: ['s00', 's01'], b: ['s02', 's03'] }, { bane: 5, a: ['s06', 's07'], b: ['s08', 's09'] }], hviler: ['s04', 's05', 's10', 's11'] };
  assert.deepEqual(fyllAmericano(delt, S(12), [], [4, 5, 6], 15, [{ ...g[0], baner: 2 }, g[1]]).inn, {});
});

test('kampnummeret vises i rekkefølge når kamper er laget på nytt', () => {
  const e = flyttSpiller(forst(lag(8, 2), 1, 1), 'ny', 1);
  assert.deepEqual(e.kamper.filter(k => k.bane === 1).map(k => kampnr(e, k)), [1, 2, 3, 4]);
});
