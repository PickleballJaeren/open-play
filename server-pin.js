// Regler for PIN-sjekken. Ren logikk, så den kan testes uten Firebase.
const { createHash, timingSafeEqual } = require('node:crypto');

// En PIN med seks siffer har en million muligheter. Med høyst 30 feil i timen
// for hele klubben tar det flere år å gjette seg fram, også med mange enheter.
const GRENSER = {
  nett:  { maks: 8,  vinduMs: 15 * 60 * 1000 },
  klubb: { maks: 30, vinduMs: 60 * 60 * 1000 },
};
const ADMIN_VARER_MS = 30 * 24 * 60 * 60 * 1000;

const hash = v => createHash('sha256').update(String(v)).digest();

function gyldigPin(pin) { return typeof pin === 'string' && /^\d{6}$/.test(pin); }
function likPin(a, b) { return timingSafeEqual(hash(a), hash(b)); }

/** Teller ett forsøk. Gammelt vindu nullstilles. */
function tellForsok(lagret, grense, naa) {
  const iVindu = lagret && naa - lagret.start < grense.vinduMs;
  const start = iVindu ? lagret.start : naa;
  const antall = iVindu ? lagret.antall : 0;
  if (antall >= grense.maks) return { sperret: true, ventMs: start + grense.vinduMs - naa };
  return { sperret: false, ny: { start, antall: antall + 1 } };
}

module.exports = { GRENSER, ADMIN_VARER_MS, hash, gyldigPin, likPin, tellForsok };
