// Det enheten husker for spilleren. Kan mangle (privat nettlesing), så alt er valgfritt.
import { KLUBB } from './konfig.js';
const NOKKEL = `openplay_spiller_${KLUBB.id}`;
const TRENING = `openplay_trening_${KLUBB.id}`;   // admin: forrige trening, som forslag til neste
export function hentMeg() { try { return localStorage.getItem(NOKKEL) || null; } catch { return null; } }
export function settMeg(id) { try { id ? localStorage.setItem(NOKKEL, id) : localStorage.removeItem(NOKKEL); } catch { /* valgfritt */ } }
export function hentForrige() { try { return JSON.parse(localStorage.getItem(TRENING)) ?? {}; } catch { return {}; } }
export function settForrige(t) { try { localStorage.setItem(TRENING, JSON.stringify(t)); } catch { /* valgfritt */ } }
const REKKER = `openplay_teknikk_${KLUBB.id}`;   // admin: sluttrekkefølgen i Teknikk mens den trykkes inn
let rekkerIMinnet = null;                        // når nettleseren ikke lar oss lagre
export function hentRekker(okt) {
  let r = rekkerIMinnet;
  try { r = JSON.parse(localStorage.getItem(REKKER)) ?? r; } catch { /* bruker minnet */ }
  return r?.okt === okt ? r.rekker : {};
}
export function settRekker(okt, rekker) {
  rekkerIMinnet = { okt, rekker };
  try { localStorage.setItem(REKKER, JSON.stringify(rekkerIMinnet)); } catch { /* bare i minnet */ }
}
const MAKKER = `openplay_makker_${KLUBB.id}`;    // hvem spilleren var satt opp med sist, for å si fra når det er endret
let makkerIMinnet = null;
export function hentMakker() { try { return JSON.parse(localStorage.getItem(MAKKER)); } catch { return makkerIMinnet; } }
export function settMakker(m) {
  makkerIMinnet = m;
  try { m ? localStorage.setItem(MAKKER, JSON.stringify(m)) : localStorage.removeItem(MAKKER); } catch { /* bare i minnet */ }
}
const PLAN = `openplay_plan_${KLUBB.id}`;        // planen for kvelden slik spilleren så den sist
let planIMinnet = null;
export function hentPlan() { try { return JSON.parse(localStorage.getItem(PLAN)); } catch { return planIMinnet; } }
export function settPlan(p) {
  planIMinnet = p;
  try { p ? localStorage.setItem(PLAN, JSON.stringify(p)) : localStorage.removeItem(PLAN); } catch { /* bare i minnet */ }
}
const TEST = `openplay_testutkast_${KLUBB.id}`;  // ferdighetstestene som tas nå, ett utkast per test
let testIMinnet = {};
const alleUtkast = () => { try { return JSON.parse(localStorage.getItem(TEST)) ?? testIMinnet; } catch { return testIMinnet; } };
export const hentTestutkast = id => alleUtkast()[id] ?? null;
/** t er null når testen er lagret. */
export function settTestutkast(id, t) {
  const { [id]: _, ...resten } = alleUtkast();
  testIMinnet = t ? { ...resten, [id]: t } : resten;
  try { localStorage.setItem(TEST, JSON.stringify(testIMinnet)); } catch { /* bare i minnet */ }
}
const TABELLER = `openplay_tvtabeller_${KLUBB.id}`;   // storskjermen: om den veksler til livetabellene
let tabellerIMinnet = true;
export function hentTabeller() { try { return localStorage.getItem(TABELLER) !== 'av'; } catch { return tabellerIMinnet; } }
export function settTabeller(pa) { tabellerIMinnet = pa; try { localStorage.setItem(TABELLER, pa ? 'pa' : 'av'); } catch { /* bare i minnet */ } }
