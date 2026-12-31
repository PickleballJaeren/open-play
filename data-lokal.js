// Prøvemodus: brukes bare til Firebase er satt opp. Lagrer på enheten.
import { STARTRATING } from './konfig.js';
import { ryddNavn, navnTilId, sorterSpillere } from './navn.js';
import { endringer } from './pamelding.js';
import { erFerdig } from './runde.js';
import { endredeFelter, nyttMerke } from './rydd.js';
import { brukerfeil } from './feil.js';

const NOKKEL = 'openplay_prove';
const PROVEPIN = '123456';
let spillere = {}, treninger = {}, admin = false;   // treninger: { id: { okt, pameldinger, runder } }
const testLyttere = new Set(), spillerLyttere = new Set(), adminLyttere = new Set(), oktLyttere = new Set(), pameldteLyttere = new Map(), rundeLyttere = new Map();

const synlige = () => sorterSpillere(Object.entries(spillere).map(([id, s]) => ({ id, ...s })));
function lagre() {
  try { localStorage.setItem(NOKKEL, JSON.stringify(spillere)); } catch { /* bare i minnet */ }
  spillerLyttere.forEach(cb => cb(synlige()));
}
function lagreTrening() {
  try { localStorage.setItem(`${NOKKEL}_trening`, JSON.stringify({ treninger })); } catch { /* bare i minnet */ }
  siFra();
}
const alleOkter = () => Object.values(treninger).map(t => t.okt);
function siFra() {
  oktLyttere.forEach(cb => cb(alleOkter()));
  [...pameldteLyttere].forEach(([cb, id]) => { if (treninger[id]) cb({ ...treninger[id].pameldinger }); });
  [...rundeLyttere].forEach(([cb, id]) => { if (treninger[id]) cb([...treninger[id].runder]); });
}
function lesTrening() {
  try {
    const l = JSON.parse(localStorage.getItem(`${NOKKEL}_trening`)) ?? {};
    // Før versjon 28 var det bare plass til én trening.
    treninger = l.treninger ?? Object.fromEntries([[l.okt, l.pameldinger, l.runder], [l.okt2, l.pameldinger2, []]].filter(([o]) => o).map(([okt, pameldinger = {}, runder = []]) => [okt.id, { okt, pameldinger, runder }]));
  } catch { /* ingen trening */ }
}
function trening(id) {
  if (!treninger[id]) throw brukerfeil('Treningen er avsluttet.');
  return treninger[id];
}
// Flere faner i samme nettleser følger hverandre, så flere spillere kan prøves samtidig.
addEventListener('storage', e => {
  if (e.key === `${NOKKEL}_trening`) { lesTrening(); siFra(); }
  if (e.key === `${NOKKEL}_tester`) testLyttere.forEach(f => f());
  if (e.key === NOKKEL) { lesSpillere(); spillerLyttere.forEach(cb => cb(synlige())); }
});
function lesSpillere() { try { spillere = JSON.parse(localStorage.getItem(NOKKEL)) ?? {}; } catch { spillere = {}; } }
function krevAdmin() { if (!admin) throw brukerfeil('Lås opp admin først.'); }

export async function start() {
  lesSpillere();
  lesTrening();
}
export function lyttSpillere(cb) { spillerLyttere.add(cb); cb(synlige()); return () => spillerLyttere.delete(cb); }
export function lyttAdmin(cb) { adminLyttere.add(cb); cb(admin); return () => adminLyttere.delete(cb); }

export async function leggTilSpiller(navn) {
  const id = navnTilId(navn), finnes = spillere[id];
  if (finnes) throw brukerfeil(finnes.aktiv ? 'Navnet er allerede registrert.' : 'Dette navnet er fjernet. Admin kan hente det tilbake under Spillere.', { finnes: finnes.aktiv ? id : null });
  spillere[id] = { navn: ryddNavn(navn), startrating: STARTRATING, aktiv: true };
  lagre();
  return id;
}
export async function endreSpiller(id, felter) { krevAdmin(); spillere[id] = { ...spillere[id], ...felter }; lagre(); }
export async function fjernSpiller(id) { krevAdmin(); spillere[id].aktiv = false; lagre(); }
const les = navn => { try { return JSON.parse(localStorage.getItem(`${NOKKEL}_${navn}`)) ?? {}; } catch { return {}; } };
const skriv = (navn, verdi) => { try { localStorage.setItem(`${NOKKEL}_${navn}`, JSON.stringify(verdi)); } catch { /* valgfritt */ } };
export async function slettSpiller(id) {
  krevAdmin();
  const merke = nyttMerke(), bytt = d => ({ ...d, ...endredeFelter(d, id, merke) });
  skriv('historikk', Object.fromEntries(Object.entries(les('historikk')).filter(([, r]) => r.spiller !== id).map(([k, r]) => [k, bytt(r)])));
  skriv('arkiv', Object.fromEntries(Object.entries(les('arkiv')).map(([k, a]) => [k, { okt: bytt(a.okt), runder: a.runder.map(bytt) }])));
  skriv('tester', Object.fromEntries(Object.entries(les('tester')).filter(([, r]) => r.spiller !== id)));
  delete spillere[id];
  lagre();
}
export async function settRating(id, { niva, teknikk = {} }) {
  krevAdmin();
  const s = spillere[id];
  if (niva !== undefined) s.rating = niva;
  if (Object.keys(teknikk).length) s.teknikk = { rating: { ...s.teknikk?.rating, ...teknikk }, antall: { ...s.teknikk?.antall } };
  lagre();
}
export async function nullstillRating(id, soner, medHistorikk) {
  krevAdmin();
  if (medHistorikk) skriv('historikk', Object.fromEntries(Object.entries(les('historikk')).filter(([, r]) => !soner.includes(r.sone) || (id && r.spiller !== id))));
  for (const [k, s] of Object.entries(spillere)) {
    if (id && k !== id) continue;
    if (soner.includes('niva')) delete s.rating;
    if (soner.includes('teknikk')) delete s.teknikk;
  }
  lagre();
}
export async function hentArkiv() { return Object.values(les('arkiv')).map(a => a.okt); }
export async function hentSiden(dato) { return [...Object.values(les('arkiv')).map(a => a.okt), ...Object.values(les('trening').treninger ?? {}).map(t => t.okt)].filter(o => o.dato >= dato); }
export async function hentRunder(id) { return les('arkiv')[id]?.runder ?? []; }
export async function slettTrening(id) {
  krevAdmin();
  const { [id]: _, ...resten } = les('arkiv');
  skriv('arkiv', resten);
  skriv('historikk', Object.fromEntries(Object.entries(les('historikk')).filter(([, r]) => r.okt !== id)));
}
export function lyttOkter(cb) { oktLyttere.add(cb); cb(alleOkter()); return () => oktLyttere.delete(cb); }
export function lyttPameldinger(oktId, cb) { pameldteLyttere.set(cb, oktId); cb({ ...treninger[oktId]?.pameldinger }); return () => pameldteLyttere.delete(cb); }
let teller = 0;
function endreOkt(id, felter) {
  if (!id) { id = `okt-${Date.now()}-${teller++}`; treninger[id] = { okt: { id, apen: true, aktiv: true }, pameldinger: {}, runder: [] }; }
  const t = trening(id);
  t.okt = { ...t.okt, ...felter };
  if (!t.okt.aktiv) { skriv('arkiv', { ...les('arkiv'), [id]: { okt: t.okt, runder: t.runder } }); delete treninger[id]; }
  return id;
}
export async function lagreOkt(id, felter) { krevAdmin(); endreOkt(id, felter); lagreTrening(); }
export async function lagreDeler(id, felter, id2, felter2) {
  krevAdmin();
  const en = endreOkt(id, felter);
  if (felter2 && id2) endreOkt(id2, felter2);
  else if (felter2) { endreOkt(en, { kveld: en, del: 1 }); endreOkt(null, { ...felter2, kveld: en, del: 2 }); }
  else if (id2) delete treninger[id2];
  lagreTrening();
}
export async function fordelSpillere(oktId, kart) {
  krevAdmin();
  const til = trening(oktId).pameldinger;
  for (const [id, p] of Object.entries(kart)) if (p) til[id] = { ...til[id], ...p }; else delete til[id];
  lagreTrening();
}
export async function startDel2(id, id2, kart, felter) {
  await fordelSpillere(id2, kart);
  endreOkt(id2, { ...felter, apen: false });
  endreOkt(id, { aktiv: false, apen: false });
  lagreTrening();
}
export function lyttRunder(oktId, cb) { rundeLyttere.set(cb, oktId); cb([...(treninger[oktId]?.runder ?? [])]); return () => rundeLyttere.delete(cb); }
export async function startSone(oktId, runde, felter = {}) {
  krevAdmin();
  const t = trening(oktId);
  if (t.okt[runde.sone]) throw brukerfeil('Aktiviteten er alt startet.');
  t.okt = { ...t.okt, ...felter, apen: false, [runde.sone]: { status: 'spiller', siste: false } };
  t.runder.push({ ...runde, opprettet: Date.now(), id: `${runde.sone}-${runde.nr}` });
  lagreTrening();
}
export async function nesteRunde(oktId, runde) {
  lesTrening();
  const { okt, runder = [] } = treninger[oktId] ?? {}, forrige = runder.find(r => r.sone === runde.sone && r.nr === runde.nr - 1);
  if (runder.some(r => r.sone === runde.sone && r.nr === runde.nr) || okt?.[runde.sone]?.status !== 'spiller' || !forrige || !erFerdig(forrige)) return;
  runder.push({ ...runde, opprettet: Date.now(), id: `${runde.sone}-${runde.nr}` });
  lagreTrening();
}
export async function endreRunde(oktId, id, endring) {
  lesTrening();
  const t = trening(oktId);
  t.runder = t.runder.map(r => (r.id === id ? { ...r, ...endring(r) } : r));
  lagreTrening();
}
const historikk = () => { try { return JSON.parse(localStorage.getItem(`${NOKKEL}_historikk`)) ?? {}; } catch { return {}; } };
function lagreHistorikk(okt, sone, liste) {
  const h = Object.fromEntries(Object.entries(historikk()).filter(([, r]) => r.okt !== okt.id || r.sone !== sone));
  liste.forEach(({ id, ...r }) => { h[`${okt.id}-${sone}-${id}`] = { ...r, spiller: id, okt: okt.id, dato: okt.dato, sone, tid: Date.now() }; });
  try { localStorage.setItem(`${NOKKEL}_historikk`, JSON.stringify(h)); } catch { /* valgfritt */ }
}
export async function hentHistorikk(id) { return Object.values(historikk()).filter(r => r.spiller === id); }
export async function avsluttSone(oktId, sone, tomRunde, resultat = null) {
  krevAdmin();
  const t = trening(oktId);
  t.runder = t.runder.filter(r => r.id !== tomRunde);
  const uten = sone === 'niva' && !!t.okt.utenRating;
  const liste = resultat?.map(({ id, plass, fra, til }) => ({ id, plass, fra, til: uten ? fra : til, ny: spillere[id].rating === undefined }));
  t.okt = { ...t.okt, [sone]: { status: 'ferdig', siste: false, ...(liste ? { resultat: liste } : {}), ...(uten ? { utenRating: true } : {}) } };
  if (!uten) liste?.forEach(r => { spillere[r.id] = { ...spillere[r.id], rating: r.til }; });
  if (resultat && !uten) lagreHistorikk(t.okt, sone, resultat.map(r => ({ ...r, antall: resultat.length })));
  lagre();
  lagreTrening();
}
export async function avsluttTeknikk(oktId, ider, beregn) {
  krevAdmin();
  const liste = beregn(id => spillere[id]), t = trening(oktId);
  t.okt = { ...t.okt, teknikk: { ...t.okt.teknikk, status: 'ferdig', resultat: liste.map(({ teknikk, ...r }) => r) } };
  liste.forEach(r => { spillere[r.id] = { ...spillere[r.id], teknikk: r.teknikk ?? undefined }; });
  lagreHistorikk(t.okt, 'teknikk', liste.map(({ teknikk, foer, vei, ...r }) => r));
  lagre();
  lagreTrening();
}
export async function gjenapneSone(oktId, sone) {
  krevAdmin();
  const t = trening(oktId), { resultat = [], utenRating: uten, ...status } = t.okt[sone];
  lagreHistorikk(t.okt, sone, []);
  if (!uten) resultat.forEach(r => { spillere[r.id] = { ...spillere[r.id], ...(sone === 'teknikk' ? { teknikk: r.foer ?? undefined } : { rating: r.ny ? undefined : r.fra }) }; });
  t.okt = { ...t.okt, [sone]: { ...status, status: 'spiller', siste: true } };
  lagre();
  lagreTrening();
}
export async function avbrytSone(oktId, sone) {
  krevAdmin();
  const t = trening(oktId);
  t.runder = t.runder.filter(r => r.sone !== sone);
  t.okt = { ...t.okt, [sone]: null };
  lagreTrening();
}
export async function meldPa(oktId, id, valg, navn) {
  const { okt: o, pameldinger: kart } = trening(oktId);
  if (!o.apen && !admin) throw brukerfeil('Påmeldingen er stengt. Snakk med admin.');
  for (const [hvem, p] of Object.entries(endringer(kart, id, valg, navn, admin))) {
    if (p) kart[hvem] = p; else delete kart[hvem];
  }
  lagreTrening();
}
export async function meldPaFlere(oktId, ider, valg) {
  krevAdmin();
  const { pameldinger } = trening(oktId), nye = ider.filter(id => !pameldinger[id]);
  nye.forEach(id => { pameldinger[id] = { ...valg, med: [] }; });
  lagreTrening();
  return nye.length;
}
export async function hentTester(id) { return Object.entries(les('tester')).filter(([, r]) => r.spiller === id).map(([k, r]) => ({ ...r, id: k, min: r.selv })); }
export async function hentTesterFor(ider) { return Object.values(les('tester')).filter(r => ider.includes(r.spiller)); }
const okttester = (okt, ider) => Object.entries(les('tester')).filter(([, r]) => r.okt === okt && (!ider || ider.includes(r.spiller))).map(([k, r]) => ({ ...r, id: k, min: r.selv }));
export function lyttTester(oktId, ider, cb) { const f = () => cb(okttester(oktId, ider)); testLyttere.add(f); f(); return () => testLyttere.delete(f); }
export async function lagreTester(liste) {
  if (liste.some(r => !r.selv)) krevAdmin();
  skriv('tester', { ...les('tester'), ...Object.fromEntries(liste.map((r, i) => [`t${Date.now()}-${i}`, { ...r, tid: Date.now() }])) });
  testLyttere.forEach(f => f());
}
export async function slettTest(id) { const { [id]: _, ...resten } = les('tester'); skriv('tester', resten); testLyttere.forEach(f => f()); }
export async function hentTestgrenser() { return les('testkategorier').grenser ?? null; }
export async function hentOppsett() { return les('oppsett').liste ?? []; }
export async function lagreOppsett(liste) { krevAdmin(); skriv('oppsett', { liste }); }
export async function lagreTestgrenser(g) { krevAdmin(); skriv('testkategorier', { grenser: g }); }
export async function laasOpp(pin) {
  if (pin !== PROVEPIN) throw brukerfeil('Feil PIN. I prøvemodus er den 123456.');
  admin = true; adminLyttere.forEach(cb => cb(true));
}
export async function laas() { admin = false; adminLyttere.forEach(cb => cb(false)); }
