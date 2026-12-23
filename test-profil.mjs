import test from 'node:test';
import assert from 'node:assert/strict';
import { nivaprofil, punkter, skala, teknikkprofil, utvikling, sorterHistorikk } from './profil.js';

const k = (med, f, i) => ({ med, mot: ['x', 'y'], for: f, imot: i });
const o = (dato, fra, til, plass, antall, kamper) => ({ sone: 'niva', dato, fra, til, plass, antall, kamper });

test('tallene i Nivåspill', () => {
  assert.equal(nivaprofil([]), null);
  const p = nivaprofil([
    o('2027-01-07', 1000, 1010, 4, 12, [k('a', 9, 6), k('a', 9, 6), k('b', 9, 6)]),
    o('2027-01-14', 1010, 1005, 4, 16, [k('a', 6, 9), k('b', 9, 6), k('c', 5, 5)]),
  ]);
  assert.deepEqual([p.kamper, p.vunnet, p.endring, p.bestePlass.antall], [6, 67, -5, 16]);
  assert.deepEqual(p.sisteFem, ['V', 'V', 'T', 'V', 'U']);
  assert.deepEqual(p.makker, { id: 'a', vant: 2, kamper: 3 });
  assert.equal(nivaprofil([o('2027-01-07', 1000, 990, 1, 4, [k('a', 1, 9)])]).makker, null);
});
test('historikken sorteres på dato og så på når den ble lagret', () => {
  assert.deepEqual(sorterHistorikk([{ dato: '2027-01-14' }, { dato: '2027-01-07', tid: 5 }, { dato: '2027-01-07', tid: 2 }]).map(x => x.tid), [2, 5, undefined]);
});
test('grafen', () => {
  const okter = Array.from({ length: 12 }, (_, i) => ({ fra: 1000 + i, til: 1001 + i, dato: `d${i}` }));
  const p = punkter(okter);
  assert.deepEqual([p.length, p[0].v, p.at(-1).v], [11, 1002, 1012]);
  assert.deepEqual(punkter([]), []);
  assert.deepEqual(skala([1000, 1010]), { min: 980, maks: 1040, merker: [980, 1000, 1020, 1040] });
  for (const v of [[1000], [900, 1300], [1000, 1041], [995, 1033], [1, 2400]]) {
    const s = skala(v);
    assert.ok(s.min <= Math.min(...v) && s.maks >= Math.max(...v) && s.merker.length <= 6 && s.merker.at(-1) === s.maks, JSON.stringify([v, s]));
  }
});
test('styrker og potensial', () => {
  const u = utvikling({ soft: 1071, power: 1048, defense: 1038, singles: 1027 }, 1046);
  assert.deepEqual([u.styrker.map(x => x.id), u.potensial.id, u.ovelser.map(x => x.id)], [['soft', 'power'], 'defense', ['drop']]);
  assert.deepEqual(utvikling({ singles: 990 }, null).potensial, null);
  assert.deepEqual(utvikling({ soft: 1000, power: 1000 }, null).styrker.length, 1);
  assert.equal(teknikkprofil({}, []), null);
  const t = teknikkprofil({ teknikk: { rating: { power: 1020 } } }, [{ sone: 'teknikk', ovelse: 'reset', start: '6A', fra: 1000, til: 1020 }, o('x', 1, 2, 1, 4, [])]);
  assert.deepEqual([t.okter.length, t.allround, t.kategorier.map(x => x.okter.length)], [1, null, [0, 1, 0, 0]]);
});
