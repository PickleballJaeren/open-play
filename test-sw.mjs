// Passer på at alt appen trenger, blir lagret på telefonen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const les = f => readFileSync(new URL(f, import.meta.url), 'utf8');
const sw = les('sw.js');
const skall = [...sw.slice(sw.indexOf('SKALL = ['), sw.indexOf('];', sw.indexOf('SKALL = ['))).matchAll(/'([^']+)'/g)].map(m => m[1]);
const filer = readdirSync(new URL('.', import.meta.url));

test('alle filene i listen finnes, og ingen står to ganger', () => {
  for (const f of skall.filter(f => f !== './')) assert.ok(existsSync(new URL(f, import.meta.url)), `${f} mangler i repoet`);
  assert.equal(new Set(skall).size, skall.length);
});
test('alle filene nettleseren trenger, står i listen', () => {
  const trengs = filer.filter(f => (/\.(js|css|woff2)$/.test(f) && !/^(sw|server|server-pin)\.js$/.test(f)));
  assert.deepEqual(trengs.filter(f => !skall.includes(f)), []);
});
test('alt som importeres, finnes', () => {
  for (const f of filer.filter(f => f.endsWith('.js') && !f.startsWith('server')))
    for (const [, til] of les(f).matchAll(/(?:from|import\() ?'\.\/([^']+)'/g)) assert.ok(filer.includes(til), `${f} trenger ${til}`);
});
test('Firebase-biblioteket har samme versjon begge steder', () => {
  const versjoner = t => [...new Set([...t.matchAll(/firebasejs\/([\d.]+)\//g)].map(m => m[1]))];
  assert.deepEqual(versjoner(sw), versjoner(les('data-firebase.js')));
  assert.equal(versjoner(sw).length, 1);
  const deler = [...les('data-firebase.js').matchAll(/firebase-(\w+)\.js'/g)].map(m => m[1]);
  for (const d of deler) assert.ok(sw.match(/BIBLIOTEK = \[([^\]]+)/)[1].includes(`'${d}'`), `firebase-${d}.js mangler`);
});
test('VERSJON står slik at GitHub kan merke utgaven', () => assert.match(sw, /^const VERSJON = \d+;$/m));
