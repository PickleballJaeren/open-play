// Prøvemodus: brukes bare til Firebase er satt opp. Lagrer på enheten.
import { STARTRATING } from './konfig.js';
import { ryddNavn, navnTilId, sorterSpillere } from './navn.js';
import { endringer } from './pamelding.js';
import { brukerfeil } from './feil.js';

const NOKKEL = 'openplay_prove';
const PROVEPIN = '123456';
let spillere = {}, okt = null, pameldinger = {}, admin = false;
const spillerLyttere = new Set(), adminLyttere = new Set(), oktLyttere = new Set(), pameldteLyttere = new Set();

const synlige = () => sorterSpillere(Object.entries(spillere).filter(([, s]) => s.aktiv).map(([id, s]) => ({ id, ...s })));
function lagre() {
  try { localStorage.setItem(NOKKEL, JSON.stringify(spillere)); } catch { /* bare i minnet */ }
  spillerLyttere.forEach(cb => cb(synlige()));
}
function lagreTrening() {
  try { localStorage.setItem(`${NOKKEL}_trening`, JSON.stringify({ okt, pameldinger })); } catch { /* bare i minnet */ }
  oktLyttere.forEach(cb => cb(okt));
  pameldteLyttere.forEach(cb => cb({ ...pameldinger }));
}
function krevAdmin() { if (!admin) throw brukerfeil('Lås opp admin først.'); }

export async function start() {
  try { spillere = JSON.parse(localStorage.getItem(NOKKEL)) ?? {}; } catch { spillere = {}; }
  try { ({ okt, pameldinger } = JSON.parse(localStorage.getItem(`${NOKKEL}_trening`))); } catch { /* ingen trening */ }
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
export function lyttOkt(cb) { oktLyttere.add(cb); cb(okt); return () => oktLyttere.delete(cb); }
export function lyttPameldinger(oktId, cb) { pameldteLyttere.add(cb); cb({ ...pameldinger }); return () => pameldteLyttere.delete(cb); }
export async function lagreOkt(id, felter) {
  krevAdmin();
  if (!id) pameldinger = {};
  okt = id ? { ...okt, ...felter } : { id: `okt-${Date.now()}`, apen: true, aktiv: true, ...felter };
  if (!okt.aktiv) okt = null;
  lagreTrening();
}
export async function meldPa(oktId, id, valg, navn) {
  if (okt?.id !== oktId) throw brukerfeil('Treningen er avsluttet.');
  if (!okt.apen && !admin) throw brukerfeil('Påmeldingen er stengt. Snakk med admin.');
  for (const [hvem, p] of Object.entries(endringer(pameldinger, id, valg, navn))) {
    if (p) pameldinger[hvem] = p; else delete pameldinger[hvem];
  }
  lagreTrening();
}
export async function laasOpp(pin) {
  if (pin !== PROVEPIN) throw brukerfeil('Feil PIN. I prøvemodus er den 123456.');
  admin = true; adminLyttere.forEach(cb => cb(true));
}
export async function laas() { admin = false; adminLyttere.forEach(cb => cb(false)); }
