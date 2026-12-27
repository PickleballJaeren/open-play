// Ren logikk for flere treninger samtidig, og for å legge ut en uke. Ingen DOM og ingen database.
import { SONER, lokalDato, sonenavn } from './pamelding.js';
import { erStartet } from './deler.js';

/** Datoen i dag. En trening som varer over midnatt, hører til kvelden før, så dagen skifter klokken seks. */
export const treningsdag = naa => lokalDato(new Date(naa.getTime() - 6 * 3600e3));

/**
 * Treningene som er åpne, eldste først: [{ id, okt, okt2 }]. De to delene av en kveld hører sammen,
 * og id er den samme hele kvelden, også etter at del 1 er avsluttet.
 */
export function samleKvelder(okter) {
  const nokkel = o => `${o.dato}${o.fra}${o.kveld ?? o.id}${o.del ?? 1}`, ut = new Map();
  for (const o of [...okter].sort((a, b) => (nokkel(a) < nokkel(b) ? -1 : 1))) {
    const id = o.kveld ?? o.id, k = ut.get(id);
    if (!k) ut.set(id, { id, okt: o, okt2: null });
    else if (o.del === 2) k.okt2 = o;
  }
  return [...ut.values()];
}

/** Kvelden er i gang fra den første aktiviteten er startet, også i pausen og før noen spiller i del 2. */
export const erIGang = o => erStartet(o) || o.del === 2;
/** Treningen skjermene gjelder: den som er valgt, ellers den som er i gang, ellers den neste. */
export function velgKveld(kvelder, valgt, idag) {
  const nye = kvelder.filter(k => k.okt.dato >= idag);
  return kvelder.find(k => k.id === valgt) ?? nye.find(k => erIGang(k.okt)) ?? nye[0] ?? kvelder.at(-1) ?? null;
}
export const erGammel = (k, idag) => k.okt.dato < idag;
/** En annen trening som er startet, men ikke avsluttet. Så lenge den er det, kan ingen ny startes, for ratingene bygger på hverandre. */
export const annenStartet = (kvelder, id) => kvelder.find(k => k.id !== id && erIGang(k.okt)) ?? null;

// ---------- Uken ----------
const tilDato = d => { const [a, m, dag] = d.split('-').map(Number); return new Date(a, m - 1, dag, 12); };
export const plussDager = (dato, n) => { const d = tilDato(dato); d.setDate(d.getDate() + n); return lokalDato(d); };
/** 0 er mandag. */
export const ukedag = dato => (tilDato(dato).getDay() + 6) % 7;
export const mandagI = dato => plussDager(dato, -ukedag(dato));
export function ukenummer(dato) {
  const torsdag = tilDato(plussDager(mandagI(dato), 3)), forste = new Date(torsdag.getFullYear(), 0, 1, 12);
  return 1 + Math.floor(Math.round((torsdag - forste) / 864e5) / 7);
}
/** Uken admin sannsynligvis vil legge ut: neste uke fra fredag av, eller når det alt ligger treninger ute denne uken. */
export function foreslaUke(idag, ute) {
  const denne = mandagI(idag), neste = plussDager(denne, 7);
  return ukedag(idag) >= 4 || ute.some(o => o.dato >= idag && mandagI(o.dato) === denne) ? neste : denne;
}

const aktiviteter = o => SONER.filter(s => o[s.id] || o.soner?.includes(s.id)).map(s => sonenavn(s.id, o));
/** Ingen aktivitet er valgt. Da melder spillerne seg på med «Jeg kommer». */
export const tomPlan = () => ({ valg: 'admin', soner: [], delt: false, ovelser: [], tester: [] });

/**
 * Forslag til en uke: samme ukedager, tider og baner som den siste uken før den med treninger.
 * okter er alle treningene, både åpne og avsluttede. Dager som har vært, eller som alt ligger ute, er ikke med.
 */
export function ukeforslag(okter, mandag, idag) {
  const kvelder = samleKvelder(okter.filter(o => mandagI(o.dato) < mandag));
  const siste = kvelder.map(k => mandagI(k.okt.dato)).sort().at(-1);
  return kvelder.filter(k => mandagI(k.okt.dato) === siste).map(({ okt, okt2 }) => ({
    dato: plussDager(mandag, ukedag(okt.dato)), fra: okt.fra, til: okt.til, baner: okt.baner, to: !!okt2,
    en: tomPlan(), tto: okt2 ? tomPlan() : null, urort: true, valgSist: okt.valg ?? 'fri',
    sist: [...new Set([okt, okt2].filter(Boolean).flatMap(aktiviteter))].join(', '),
  })).filter(d => d.dato >= idag && !okter.some(o => o.aktiv && o.dato === d.dato && o.fra === d.fra));
}
/** Første dag i uken som ikke har vært og ikke er i bruk, ellers den siste. */
export function ledigDag(mandag, idag, brukt) {
  const dager = Array.from({ length: 7 }, (_, i) => plussDager(mandag, i)).filter(d => d >= idag);
  return dager.find(d => !brukt.includes(d)) ?? dager.at(-1) ?? idag;
}
