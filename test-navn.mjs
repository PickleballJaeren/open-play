import test from 'node:test';
import assert from 'node:assert/strict';
import { ryddNavn, navnefeil, navnTilId, sokSpillere, kortenavn, lignendeSpillere, sorterSpillere } from './navn.js';

const S = ['Åse Ovedal', 'Dina Hagen', 'Johan Berg', 'Kari Moen', 'Anne-Lise Dahl'].map(navn => ({ id: navnTilId(navn), navn }));

test('samme navn gir samme id uansett skrivemåte', () => {
  assert.equal(navnTilId('  dina   HAGEN '), navnTilId('Dina Hagen'));
  assert.equal(navnTilId('A\u030Ase Ovedal'), 'åse-ovedal');
  assert.notEqual(navnTilId('Kari Moen'), navnTilId('Kari Moe'));
  assert.ok(!navnTilId('../a/b').includes('/'));
});
test('navn kontrolleres', () => {
  for (const n of ['Dina Hagen', "Liam O'Brien", 'Anne-Lise Dahl', 'Kari M.', 'Øystein Ås']) assert.equal(navnefeil(n), null, n);
  for (const n of ['', ' ', 'A', '<b>x</b>', 'x'.repeat(41), '///', '- -']) assert.ok(navnefeil(n), n);
  assert.equal(ryddNavn('  A   B '), 'A B');
});
test('søk treffer starten av hvert navn', () => {
  assert.deepEqual(sokSpillere(S, 'ha').map(s => s.navn), ['Dina Hagen']);
  assert.deepEqual(sokSpillere(S, 'lise').map(s => s.navn), ['Anne-Lise Dahl']);
  assert.equal(sokSpillere(S, '').length, S.length);
});
test('korte navn er alltid ulike', () => {
  const k = kortenavn(['Dina Hagen', 'Kari Moen', 'Kari Berg', 'Ola Dahl', 'Ola Dale', 'Ola Nes', 'Per']);
  assert.deepEqual([...k.values()], ['Dina', 'Kari M.', 'Kari B.', 'Ola Dahl', 'Ola Dale', 'Ola N.', 'Per']);
  assert.equal(kortenavn(['Kari Moen', 'Kari Moen']).get('Kari Moen'), 'Kari');
});
test('like fornavn og norsk sortering', () => {
  assert.deepEqual(lignendeSpillere(S, 'kari').map(s => s.navn), ['Kari Moen']);
  assert.deepEqual(lignendeSpillere(S, ''), []);
  assert.equal(sorterSpillere(S).at(-1).navn, 'Åse Ovedal');
});
