// Ren logikk for todelte treninger. Ingen DOM og ingen database.
//
// Hver del er en egen trening i databasen, med egne påmeldinger, baner, runder og resultater:
//   kveld  id-en til del 1, lik for begge delene
//   del    1 | 2
//   valg   'fri': spillerne velger selv. 'admin': admin bestemmer
// Bestemmer admin, er soner det han har bestemt. Er det én, gjelder den alle. Er det flere, fordeler
// han spillerne. Er listen tom, kommer planen senere.
//
// En påmelding kan da ha sone 'kommer': spilleren er med, men har ikke fått eller valgt aktivitet ennå.
// I del 2 lagres bare det noen velger selv. De andre fortsetter med det samme som i del 1.
import { SONER, OVELSER, finn, tell, medMakker, sonenavn, utenRating, TELLER_IKKE } from './pamelding.js';
import { dynamiskFeil } from './dynamisk.js';
import { testplan } from './tester.js';

export const KOMMER = 'kommer';
export const bestemt = o => o?.valg === 'admin';
const uten = { maate: null, ovelse: null, med: [] };
/** En vanlig påmelding til sonen, uten venn. */
export const standard = (sone, ovelse = null) => ({ ...uten, sone, maate: medMakker(sone) ? 'miks' : null, ovelse: sone === 'teknikk' ? ovelse : null });
const passer = (o, p) => o.soner.includes(p.sone) && (p.sone !== 'teknikk' || o.ovelser.includes(p.ovelse));
const kopi = ({ sone, maate, ovelse, med }) => ({ sone, maate, ovelse, med: med ?? [] });

/** Påmeldingene slik de gjelder når admin har bestemt. kart er { spillerId: påmelding }. */
export function fordelt(okt, kart) {
  if (!bestemt(okt)) return kart;
  const [ene, flere] = okt.soner;
  return Object.fromEntries(Object.entries(kart).map(([id, p]) => {
    if (ene && !flere) return [id, passer(okt, p) ? p : standard(ene, okt.ovelser[0])];
    return [id, passer(okt, p) ? p : { ...uten, sone: KOMMER }];
  }));
}

/** Har spilleren selv valgt noe til del 2 som fortsatt går an? */
export const egetValg = (okt2, p) => !!p && !bestemt(okt2) && p.sone !== KOMMER && passer(okt2, p);

/**
 * Hvem som gjør hva i del 2. pameldte er den ryddede listen fra del 1, og alle der er med på begge delene.
 * kart2 er det som er lagret for del 2. Uten eget valg fortsetter spilleren med det samme.
 * Var del 1 bestemt av admin, må han velge selv.
 */
export function del2(okt, okt2, pameldte, kart2) {
  const ut = {};
  for (const p of pameldte) {
    const eget = kart2[p.id];
    if (bestemt(okt2)) ut[p.id] = okt2.soner.length === 1 ? kopi(p) : eget ? kopi(eget) : { ...uten, sone: KOMMER };
    else ut[p.id] = egetValg(okt2, eget) ? kopi(eget) : !bestemt(okt) && passer(okt2, p) ? kopi(p) : { ...uten, sone: KOMMER };
  }
  return fordelt(okt2, ut);
}

/** De som er låst når noen velger venn til del 2: egne valg, faste par, og de som fortsetter med noe annet. */
export function laaste(pameldte2, kart2, okt2, sone = 'sosial') {
  return Object.fromEntries(pameldte2.filter(p => p.sone !== KOMMER && (egetValg(okt2, kart2[p.id]) || p.sone !== sone || p.med.length)).map(p => [p.id, kopi(p)]));
}

const startet = o => SONER.filter(s => o[s.id]).map(s => s.id);
export const erStartet = o => startet(o).length > 0;
const kanSpille = (o, n, s) => (s === 'teknikk' ? n.par > 0 : n[s] >= (s === 'test' ? 2 : 4)) && (!o.fordeling || o.fordeling[s] > 0);
/** Aktivitetene i del 1 som har nok spillere, men ikke er startet. */
export const ikkeStartet = (o, pameldte) => { const n = tell(pameldte); return o.soner.filter(s => !o[s] && kanSpille(o, n, s)); };

/**
 * Hvor langt kvelden er kommet: 'del1', 'pause', 'klar' (del 2 er i gang, men ingen spiller ennå) eller 'del2'.
 * null når treningen har bare én del.
 */
export function fase(okt, okt2, pameldte) {
  if (!okt) return null;
  if (okt.del === 2) return erStartet(okt) ? 'del2' : 'klar';
  if (!okt2) return null;
  const s = startet(okt);
  return s.length && s.every(x => okt[x].status === 'ferdig') && !ikkeStartet(okt, pameldte).length ? 'pause' : 'del1';
}

const og = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} og ${l.at(-1)}` : l[0] ?? '');
const navnene = o => SONER.filter(s => o.soner.includes(s.id)).map(s => sonenavn(s.id, o));
/** 'Nivåspill for alle', 'Velg selv' ... */
export function plantekst(o) {
  if (!bestemt(o)) return 'Velg selv';
  return !o.soner.length ? 'Ikke bestemt ennå' : o.soner.length === 1 ? `${navnene(o)[0]} for alle` : og(navnene(o));
}
/** Linjen under planen. Tom når det ikke er mer å si. Spillerne trenger ikke lese at admin har bestemt. */
export function planinfo(o) {
  if (!bestemt(o)) return '';
  if (!o.soner.length) return 'Planen kommer senere, og du ser den her.';
  if (o.soner.length > 1) return `Spillerne fordeles på aktivitetene${utenRating(o) ? '. Nivåspill teller ikke på ratingen' : ''}`;
  if (o.soner[0] === 'test') return testplan(o);
  if (etterTabell(o)) return avgjor(o);
  if (o.dynamisk && o.soner[0] === 'sosial') return 'Starter blandet og blir jevnere for hver runde';
  if (utenRating(o)) return TELLER_IKKE;
  return o.soner[0] === 'teknikk' ? finn(OVELSER, o.ovelser[0])?.navn ?? '' : '';
}
/** Endres denne, har planen endret seg på en måte spillerne bør få vite om. */
export const planmerke = o => (bestemt(o) ? `admin/${[...o.soner].sort()}/${o.soner.includes('teknikk') ? o.ovelser : ''}${o.soner.includes('test') ? `/${o.tester}/${o.antallTester ?? ''}` : ''}${o.soner.includes('sosial') && o.delt ? `/delt${o.felles ? '/felles' : ''}` : ''}${o.soner.includes('sosial') && o.dynamisk ? '/dynamisk' : ''}${etterTabell(o) ? '/del1' : ''}${o.utenRating && o.soner.includes('niva') ? '/utenrating' : ''}` : 'fri');

/** Bestemmer tabellen fra del 1 nivåene i denne delen? */
export const etterTabell = o => !!o?.delt && o.soner.includes('sosial') && o.etter === 'del1';
/** Det spillerne får vite om det. I Åpen Americano nevnes ikke nivåene. */
export const avgjor = o => `Tabellen i del 1 avgjør ${o.felles ? 'hvem du møter' : 'nivået ditt'}`;

/** null når delen er i orden, ellers en forklaring til admin. */
export function planfeil(o) {
  if (o.soner.includes('test') && !o.tester?.length) return 'Velg minst én test i Ferdighetstest.';
  if (o.dynamisk && dynamiskFeil(o.dynamisk)) return dynamiskFeil(o.dynamisk);
  if (!bestemt(o)) return !o.soner.length ? 'Velg minst én aktivitet.' : o.soner.includes('teknikk') && !o.ovelser.length ? 'Velg minst én kategori i Teknikk.' : null;
  return o.soner.includes('teknikk') && o.ovelser.length !== 1 ? 'Velg hvilken kategori alle skal gjøre i Teknikk.' : null;
}

/** Deler spillerne likt etter rating: de beste i Nivåspill, så Americano, så Teknikk og Ferdighetstest. Gir { spillerId: sone }. */
export function foreslaFordeling(ider, soner, rating) {
  const rekke = [...ider].sort((a, b) => rating(b) - rating(a) || (a < b ? -1 : 1)), valgt = SONER.map(s => s.id).filter(s => soner.includes(s)), ut = {};
  valgt.forEach((s, i) => {
    const igjen = valgt.length - i, likt = rekke.length / igjen;
    // Fire på hver bane i Nivåspill og Americano, og par i Teknikk.
    const n = igjen === 1 ? rekke.length : Math.min(rekke.length, Math.max(4, Math.round(likt / 4) * 4));
    rekke.splice(0, n).forEach(id => { ut[id] = s; });
  });
  return ut;
}
