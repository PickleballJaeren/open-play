import test from 'node:test';
import assert from 'node:assert/strict';
import { OVELSER } from './pamelding.js';
import { BANK, iKategori, medIKveld, valgbare, lagUtelatt, plass } from './ovelsesbank.js';
import { ovelsestegninger } from './ovelsestegning.js';

const okt = { ovelser: ['volley', 'singles'] };

test('hver øvelse har kategori, regler og tegning', () => {
  assert.equal(new Set(BANK.map(x => x.id)).size, BANK.length);
  assert.deepEqual(OVELSER.map(k => iKategori(k.id).length), [4, 4, 3, 1, 1]);
  for (const x of BANK) {
    assert.ok(x.navn && x.kort && x.vinn && x.steg.length >= 3, x.id);
    assert.doesNotMatch(ovelsestegninger[x.id](), /undefined|NaN/, x.id);
  }
});

test('alle øvelsene er med til admin krysser noen bort', () => {
  assert.equal(medIKveld(okt, 'volley').length, 3);
  assert.deepEqual(medIKveld({ ...okt, utelatt: ['volley-drive'] }, 'volley').map(x => x.id), ['volley-rally', 'volley-reset']);
  assert.deepEqual(valgbare(okt).map(k => k.id), ['volley']);
});

test('det admin krysser av, lagres som det som er utelatt', () => {
  assert.deepEqual(lagUtelatt(okt, ['volley-rally', 'volley-reset']), { utelatt: ['volley-drive'] });
  assert.deepEqual(lagUtelatt({ ...okt, utelatt: ['dink-fri', 'volley-rally'] }, iKategori('volley').map(x => x.id)), { utelatt: ['dink-fri'] });
  assert.match(lagUtelatt(okt, []).feil, /Volley/);
});

test('neste øvelse følger kveldens rekke', () => {
  const uten = { ...okt, utelatt: ['volley-drive'] };
  assert.deepEqual([plass('volley-rally', uten).neste.id, plass('volley-reset', uten).nr, plass('volley-reset', uten).neste], ['volley-reset', 2, null]);
  assert.equal(plass('volley-drive', uten).antall, 3);
  assert.equal(plass('dink-rett', null).antall, 4);
});
