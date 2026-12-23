// Prøvemodus: brukes bare til Firebase er satt opp. Lagrer på enheten.
import { STARTRATING } from './konfig.js';
import { ryddNavn, navnTilId, sorterSpillere } from './navn.js';
import { brukerfeil } from './ui.js';

const NOKKEL = 'openplay_prove';
const PROVEPIN = '123456';
let spillere = {}, admin = false;
const spillerLyttere = new Set(), adminLyttere = new Set();

const synlige = () => sorterSpillere(Object.entries(spillere).filter(([, s]) => s.aktiv).map(([id, s]) => ({ id, ...s })));
function lagre() {
  try { localStorage.setItem(NOKKEL, JSON.stringify(spillere)); } catch { /* bare i minnet */ }
  spillerLyttere.forEach(cb => cb(synlige()));
}
function krevAdmin() { if (!admin) throw brukerfeil('Lås opp admin først.'); }

export async function start() {
  try { spillere = JSON.parse(localStorage.getItem(NOKKEL)) ?? {}; } catch { spillere = {}; }
}
export function lyttSpillere(cb) { spillerLyttere.add(cb); cb(synlige()); return () => spillerLyttere.delete(cb); }
export function lyttAdmin(cb) { adminLyttere.add(cb); cb(admin); return () => adminLyttere.delete(cb); }

export async function leggTilSpiller(navn) {
  const id = navnTilId(navn), finnes = spillere[id];
  if (finnes) throw brukerfeil(finnes.aktiv ? 'Navnet er allerede registrert.' : 'Dette navnet er fjernet. Snakk med admin.', { finnes: finnes.aktiv ? id : null });
  spillere[id] = { navn: ryddNavn(navn), startrating: STARTRATING, aktiv: true };
  lagre();
  return id;
}
export async function endreSpiller(id, felter) { krevAdmin(); spillere[id] = { ...spillere[id], ...felter }; lagre(); }
export async function fjernSpiller(id) { krevAdmin(); spillere[id].aktiv = false; lagre(); }
export async function laasOpp(pin) {
  if (pin !== PROVEPIN) throw brukerfeil('Feil PIN. I prøvemodus er den 123456.');
  admin = true; adminLyttere.forEach(cb => cb(true));
}
export async function laas() { admin = false; adminLyttere.forEach(cb => cb(false)); }
