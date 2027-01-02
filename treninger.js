// Ren logikk for flere treninger samtidig, og for å kopiere tidligere treninger. Ingen DOM og ingen database.
import { lokalDato, nesteDato, dagens } from './pamelding.js';
import { TESTER } from './tester.js';
import { planDynamisk } from './dynamisk.js';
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

// ---------- Kopiere tidligere treninger ----------
const tilDato = d => { const [a, m, dag] = d.split('-').map(Number); return new Date(a, m - 1, dag, 12); };
/** Så lenge står resultatet på forsiden etter treningen. */
const RESULTATTID = 2 * 3600e3;
/** Når resultatet skal bort fra forsiden. Del 1 følger tidspunktet hele kvelden ble avsluttet. 0 når det ikke er kjent. */
export const resultatTil = (o, okter) => {
  const kveld = x => x.kveld ?? x.id, tid = Math.max(0, ...okter.filter(x => kveld(x) === kveld(o)).map(x => x.avsluttet ?? 0));
  return tid ? tid + RESULTATTID : 0;
};
/** Er treningen glemt, regnes de to timene fra tiden den skulle slutte. */
export const glemtFra = o => new Date(`${o.til < o.fra ? plussDager(o.dato, 1) : o.dato}T${o.til}`).getTime() + RESULTATTID;
export const plussDager = (dato, n) => { const d = tilDato(dato); d.setDate(d.getDate() + n); return lokalDato(d); };
/** Ingen aktivitet er valgt. Da melder spillerne seg på med «Jeg kommer». */
export const tomPlan = () => ({ valg: 'admin', soner: [], delt: false, ovelser: [], tester: [] });
/** Det admin har valgt for en del, uten det som hører til kvelden den ble spilt. */
const planAv = o => ({
  valg: o.valg ?? 'fri', soner: o.soner, delt: !!o.delt && o.soner.includes('sosial'), ...(o.delt && o.felles && o.soner.includes('sosial') ? { felles: true } : {}), ovelser: o.soner.includes('teknikk') ? o.ovelser : [],
  tester: o.soner.includes('test') ? o.tester ?? [] : [], ...(o.soner.includes('test') ? { antallTester: o.antallTester ?? TESTER.length } : {}),
  ...(o.dynamisk && o.soner.includes('sosial') ? { dynamisk: planDynamisk(o.dynamisk) } : {}),
});

/**
 * Kopier av de siste treningene, den siste først, klare til å legges ut. okter er alle treningene, både åpne og avsluttede.
 * Hver ukedag og hvert klokkeslett er med én gang, og kopien får neste ledige dato på samme ukedag.
 * Er neste gang alt lagt ut, kommer den etter de andre. dager er det som alt står i listen, og foreslås ikke på nytt.
 */
export function kopier(okter, idag, dager = []) {
  const opptatt = new Set([...okter, ...dager].map(o => o.dato + o.fra)), plasser = new Map(), iListen = new Set(dager.filter(d => d.kopiAv).map(d => d.kopiAv + d.kopiFra));
  const tid = o => ((tilDato(o.dato).getDay() + 6) % 7) + o.fra;
  // Det som er spilt, går foran det som ligger ute, men ikke har vært ennå.
  const rekke = samleKvelder(okter.map(dagens)).reverse().sort((a, b) => (b.okt.dato <= idag) - (a.okt.dato <= idag));
  for (const k of rekke) if (!plasser.has(tid(k.okt))) plasser.set(tid(k.okt), k);
  return [...plasser.values()].filter(({ okt }) => !iListen.has(okt.dato + okt.fra)).map(({ okt, okt2 }) => {
    let dato = nesteDato(okt.dato, idag), utsatt = false;
    while (opptatt.has(dato + okt.fra)) { dato = plussDager(dato, 7); utsatt = true; }
    return { utsatt, d: { dato, fra: okt.fra, til: okt.til, baner: okt.baner, to: !!okt2, en: planAv(okt), tto: okt2 ? { ...planAv(okt2), etter: okt2.etter ?? 'allround' } : null, valgSist: okt.valg ?? 'fri', kopiAv: okt.dato, kopiFra: okt.fra, med: true } };
  }).sort((a, b) => a.utsatt - b.utsatt).map(x => x.d);
}
/** Første dag fra i dag som ikke er i bruk. */
export function ledigDag(idag, brukt) { let d = idag; while (brukt.includes(d)) d = plussDager(d, 1); return d; }
