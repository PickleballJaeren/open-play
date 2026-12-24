// Ren logikk for Nivå Americano: Sosial Americano der spillerne er delt i grupper på omtrent samme nivå. Ingen DOM og ingen database.
//
// Treningen har delt: true, og grupper: [{ baner: 3, spillere: [id] }], den sterkeste gruppen først.
// Gruppene deler banene til Americano mellom seg i rekkefølge. Alle er med i samme runde, men lagene trekkes i hver gruppe.
// Den som går, blir stående i gruppen sin, så poengene fortsatt er med i stillingen.
import { trekkRunde, stilling } from './americano.js';
import { sisteTester, sorterTester } from './tester.js';

export const MINST_TESTER = 2, MAKS_GRUPPER = 4;
export const gruppenavn = i => `Gruppe ${i + 1}`;
export const gruppeAv = (grupper, id) => (grupper ?? []).findIndex(g => g.spillere.includes(id));
/** Påmeldte som ikke er satt i noen gruppe. */
export const utenGruppe = (grupper, pameldte) => pameldte.map(p => p.id).filter(id => gruppeAv(grupper, id) < 0);

/** Baner per gruppe, helst minst to på hver: 7 -> [3, 2, 2]. */
export function foreslaGruppebaner(baner, antall = baner >= 6 ? 3 : 2) {
  const n = Math.min(antall, baner);
  return Array.from({ length: n }, (_, i) => Math.floor(baner / n) + (i < baner % n ? 1 : 0));
}

/** Hvor mange spillere hver gruppe bør ha: fire per bane, og de som blir til overs, der det er flest å bytte på å hvile med. */
export function storrelser(antall, baner) {
  const fire = baner.map(() => 0), ekstra = baner.map(() => 0);
  const minst = (verdi, kan) => baner.map((_, i) => i).filter(kan).sort((a, b) => verdi(a) - verdi(b) || baner[b] - baner[a] || a - b)[0];
  let igjen = antall;
  for (; igjen >= 4; igjen -= 4) {
    const i = minst(x => fire[x] / baner[x], x => fire[x] < baner[x]);
    if (i === undefined) break;
    fire[i]++;
  }
  for (; igjen > 0; igjen--) {
    const i = minst(x => ekstra[x] / fire[x], x => fire[x] > 0) ?? 0;
    ekstra[i]++;
  }
  return baner.map((_, i) => fire[i] * 4 + ekstra[i]);
}

/** Snittet av siste resultat i hver test: { antall, snitt }. snitt er null når færre enn to tester er tatt. */
export function testsnitt(tester) {
  const v = Object.values(sisteTester(sorterTester(tester))).map(r => r.verdi);
  return { antall: v.length, snitt: v.length < MINST_TESTER ? null : Math.round(v.reduce((s, x) => s + x, 0) / v.length * 10) / 10 };
}

/**
 * Fyller gruppene etter snittet, best først. De uten snitt plasseres av admin, og plassene deres holdes av i alle gruppene,
 * så de som er testet ikke skyves opp i en for sterk gruppe. Gir én liste med id-er per gruppe.
 */
export function foreslaGrupper(ider, snitt, baner) {
  const med = ider.filter(id => snitt(id) !== null).sort((a, b) => snitt(b) - snitt(a) || (a < b ? -1 : 1));
  const andel = storrelser(ider.length, baner).map(n => (ider.length ? n * med.length / ider.length : 0)), antall = andel.map(Math.floor);
  for (let igjen = med.length - antall.reduce((s, x) => s + x, 0); igjen > 0; igjen--) antall[andel.map((a, i) => [a - antall[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1])[0][1]]++;
  let fra = 0;
  return antall.map(n => med.slice(fra, fra += n));
}

/** Flytter en spiller til gruppe i, eller ut av gruppene når i er null. */
export const flyttTil = (grupper, id, i) => grupper.map((g, j) => ({ ...g, spillere: [...g.spillere.filter(x => x !== id), ...(j === i ? [id] : [])] }));

/** Banenumrene til hver gruppe: [[1, 2, 3], [4, 5]] */
export function gruppebaner(baner, grupper) {
  let fra = 0;
  return grupper.map(g => baner.slice(fra, fra += g.baner));
}

/** Hvorfor det ikke kan settes opp en runde, eller null. Før start må alle ha gruppe, og ingen gruppe kan være for liten. */
export function gruppehindring(grupper, pameldte, startet) {
  if (!grupper?.length) return 'Gruppene er ikke satt opp. Gå til Fordel baner.';
  const med = new Set(pameldte.map(p => p.id)), antall = grupper.map(g => g.spillere.filter(id => med.has(id)).length);
  if (!antall.some(Boolean)) return 'Spillerne er ikke delt i grupper ennå. Gå til Gruppene.';
  if (startet) return antall.some(n => n > 3) ? null : 'Ingen av gruppene har fire spillere.';
  const uten = utenGruppe(grupper, pameldte).length, liten = antall.findIndex(n => n && n < 4);
  if (uten) return `${uten} ${uten === 1 ? 'spiller er' : 'spillere er'} ikke plassert i en gruppe.`;
  return liten < 0 ? null : `${gruppenavn(liten)} har bare ${antall[liten]} ${antall[liten] === 1 ? 'spiller' : 'spillere'}, og må ha minst fire.`;
}

/** Neste runde, trukket for seg i hver gruppe. Er en gruppe blitt for liten, hviler den til admin flytter noen. */
export function trekkGrupper(pameldte, runder, baner, poeng, grupper, tilfeldig = Math.random) {
  const numre = gruppebaner(baner, grupper), kamper = [], hviler = [];
  grupper.forEach((g, i) => {
    const her = pameldte.filter(p => g.spillere.includes(p.id)).map(p => ({ ...p, med: [] })), er = new Set(her.map(p => p.id));
    if (!her.length) return;
    // Bare det som er spilt av dem som er i gruppen nå, avgjør hvem de møter og hvem som hviler.
    const for_ = runder.map(r => ({ ...r, kamper: r.kamper.filter(k => [...k.a, ...k.b].some(id => er.has(id))), hviler: r.hviler.filter(id => er.has(id)) }));
    const r = trekkRunde(her, for_, numre[i], poeng, tilfeldig);
    if (r) { kamper.push(...r.kamper); hviler.push(...r.hviler); } else hviler.push(...er);
  });
  if (!kamper.length) return null;
  // delt viser databasereglene at runden er trukket per gruppe, så en telefon med gammel versjon ikke blander gruppene.
  return { sone: 'sosial', delt: true, nr: (runder.at(-1)?.nr ?? 0) + 1, poeng, kamper: kamper.sort((a, b) => a.bane - b.bane), hviler, resultat: {}, sist: null };
}

/** Stillingen i hver gruppe: [{ navn, liste }]. Er noen uten gruppe, står de for seg til slutt. */
export function gruppestilling(runder, grupper) {
  const alle = stilling(runder), del = (navn, liste) => ({ navn, liste: liste.map(x => ({ ...x, plass: liste.findIndex(y => y.poeng === x.poeng) + 1 })) });
  const ut = (grupper ?? []).map((g, i) => del(gruppenavn(i), alle.filter(x => g.spillere.includes(x.id))));
  return [...ut, del('Uten gruppe', alle.filter(x => gruppeAv(grupper, x.id) < 0))].filter(x => x.liste.length);
}
/** Stillingen i Americano som én eller flere lister: [{ navn, liste }]. navn er null når alle spiller mot alle. */
export const stillinger = (runder, okt) => (okt?.delt ? gruppestilling(runder, okt.grupper) : [{ navn: null, liste: stilling(runder) }]);
