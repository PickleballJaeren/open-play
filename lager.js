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
