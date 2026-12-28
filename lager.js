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
/** Et lite kart per trening, der bare de siste beholdes. Brukes når spilleren er med på flere treninger samtidig. */
function kartlager(nokkel) {
  let minne = {};
  const alle = () => { try { return JSON.parse(localStorage.getItem(nokkel)) ?? minne; } catch { return minne; } };
  return {
    hent: id => alle()[id] ?? null,
    sett(id, v) {
      const { [id]: _, ...resten } = alle();
      minne = Object.fromEntries(Object.entries(v ? { ...resten, [id]: v } : resten).slice(-12));
      try { localStorage.setItem(nokkel, JSON.stringify(minne)); } catch { /* bare i minnet */ }
    },
  };
}
// Hvem spilleren var satt opp med sist, for å si fra når det er endret
export const { hent: hentMakker, sett: settMakker } = kartlager(`openplay_makker_${KLUBB.id}`);
// Planen for kvelden slik spilleren så den sist
export const { hent: hentPlan, sett: settPlan } = kartlager(`openplay_plan_${KLUBB.id}`);
const VALGT = `openplay_valgt_${KLUBB.id}`;      // treningen som er åpnet i dette vinduet, når det er flere
let valgtIMinnet = null;
export function hentValgt() { try { return sessionStorage.getItem(VALGT); } catch { return valgtIMinnet; } }
export function settValgt(id) { valgtIMinnet = id; try { id ? sessionStorage.setItem(VALGT, id) : sessionStorage.removeItem(VALGT); } catch { /* bare i minnet */ } }
const UKE = `openplay_uke_${KLUBB.id}`;          // admin: dagene som er under arbeid, til de er lagt ut
let ukeIMinnet = null;
export function hentUke() { try { return JSON.parse(localStorage.getItem(UKE)); } catch { return ukeIMinnet; } }
export function settUke(u) { ukeIMinnet = u; try { u ? localStorage.setItem(UKE, JSON.stringify(u)) : localStorage.removeItem(UKE); } catch { /* bare i minnet */ } }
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
