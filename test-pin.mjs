import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { GRENSER, gyldigPin, likPin, tellForsok } = createRequire(import.meta.url)('./server-pin.js');

test('bare seks siffer godtas', () => {
  assert.ok(gyldigPin('012345'));
  for (const p of ['12345', '1234567', '12345a', 123456, null, undefined, ['123456']]) assert.ok(!gyldigPin(p));
  assert.ok(likPin('012345', '012345'));
  assert.ok(!likPin('012345', '012346'));
});
test('sperrer etter for mange forsøk og åpner igjen', () => {
  let s, t = 1_000_000;
  for (let i = 0; i < GRENSER.nett.maks; i++) { const r = tellForsok(s, GRENSER.nett, t + i); assert.ok(!r.sperret); s = r.ny; }
  const r = tellForsok(s, GRENSER.nett, t + 1000);
  assert.ok(r.sperret);
  assert.equal(r.ventMs, GRENSER.nett.vinduMs - 1000);
  assert.deepEqual(tellForsok(s, GRENSER.nett, t + GRENSER.nett.vinduMs).ny, { start: t + GRENSER.nett.vinduMs, antall: 1 });
});
