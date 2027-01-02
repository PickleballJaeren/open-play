// Ren logikk for den automatiske banefordelingen. Ingen DOM og ingen database.
//
// Så lenge admin ikke har bestemt banene selv, og ingen aktivitet har startet, er fordeling null i databasen.
// Da regner hver telefon ut det samme forslaget fra påmeldingen, uten å lese eller lagre noe.
// Når den første aktiviteten starter, lagres fordelingen (laasBaner), så ingen baner flytter seg etterpå.
import { SONER, tell, foreslaBaner, sonestatus, banenumre } from './pamelding.js';
import { foreslaGruppebaner } from './nivagrupper.js';

const startet = okt => SONER.some(s => okt[s.id]);

/** Banenumrene til hver aktivitet. banenr finnes når admin har endret antallet underveis, så ingen bane i bruk bytter nummer. */
export const numreI = okt => (okt?.fordeling && okt.banenr ? { ...banenumre(null), ...okt.banenr } : banenumre(okt?.fordeling));

/** Treningen med banene som gjelder nå. auto er true når appen har fordelt dem. */
export function medAutoBaner(okt, pameldte) {
  if (!okt || okt.fordeling || !pameldte || startet(okt)) return okt;
  const fordeling = foreslaBaner(tell(pameldte), okt.baner), ny = { ...okt, fordeling, auto: true };
  if (!okt.delt || !okt.soner.includes('sosial')) return ny;
  // Gruppene i Nivå Americano deler banene på nytt når antallet endres. Er det like mange grupper, beholder de spillerne sine.
  const g = okt.grupper ?? [];
  if (g.length && g.reduce((s, x) => s + x.baner, 0) === fordeling.sosial) return ny;
  const baner = foreslaGruppebaner(fordeling.sosial);
  return { ...ny, grupper: baner.map((b, i) => ({ ...(baner.length === g.length ? g[i] : { spillere: [] }), baner: b })) };
}

/** Feltene som lagres når den første aktiviteten starter. Tomt når banene alt er bestemt. */
export const laasBaner = okt => (okt.auto ? { fordeling: okt.fordeling, ...(okt.delt && okt.grupper ? { grupper: okt.grupper } : {}) } : {});

/** Banenumrene spillerne kan se. Før påmeldingen er stengt, kan de endre seg, og da vises ingen. */
export const synligeBaner = okt => (okt.apen && !startet(okt) ? banenumre(null) : numreI(okt));

/** Hva som ikke passer i banene admin har satt opp selv, én linje per aktivitet: [{ sone, tekst }]. Tom når alt er i orden. */
export function banefeil(okt, pameldte) {
  if (!passerIkke(okt, pameldte)) return [];
  const n = tell(pameldte);
  return SONER.filter(({ id }) => okt.soner.includes(id)).map(({ id }) => ({ sone: id, ...sonestatus(id, n, okt.fordeling[id] ?? 0) })).filter(x => !x.ok).map(({ sone, tekst }) => ({ sone, tekst }));
}

/** Har admin bestemt baner som ikke lenger passer, der det automatiske forslaget er bedre? */
export function passerIkke(okt, pameldte) {
  if (okt.auto || !okt.fordeling || startet(okt)) return false;
  const n = tell(pameldte), forslag = foreslaBaner(n, okt.baner);
  return SONER.some(({ id }) => n[id] && !sonestatus(id, n, okt.fordeling[id] ?? 0).ok && (okt.fordeling[id] ?? 0) !== forslag[id])
    || SONER.some(({ id }) => !n[id] && okt.fordeling[id]);
}
