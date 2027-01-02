// Ren logikk for Nivå Americano: Sosial Americano der spillerne er delt i grupper på omtrent samme nivå. Ingen DOM og ingen database.
//
// Spillerne ser dem som Nivå 1, Nivå 2 og Nivå 3. I koden og databasen heter de grupper, som før.
// Treningen har delt: true, og grupper: [{ baner: 2, spillere: [id], styrke: [{ id, tall }] }], den sterkeste først.
// Er del 1 Sosial Americano, kan tabellen derfra bestemme nivåene i del 2: etter: 'del1', og tabell er lagret da del 2 startet (deltabell).
// styrke er nivåtallene da admin lagret, så telefonen som trekker neste runde kan lage jevne lag uten å lese mer.
// Gruppene deler banene til Americano mellom seg i rekkefølge. Alle er med i samme runde, men lagene trekkes i hver gruppe.
// Den som går, blir stående i gruppen sin, så poengene fortsatt er med i stillingen.
import { dynamiskTabell } from './dynamisk.js';
import { trekkRunde, stilling } from './americano.js';
import { allroundDouble } from './teknikk.js';
import { sisteTester, sorterTester } from './tester.js';
import { alle } from './runde.js';

export const MINST_TESTER = 2, MAKS_GRUPPER = 4;
export const gruppenavn = i => `Nivå ${i + 1}`;
export const gruppeAv = (grupper, id) => (grupper ?? []).findIndex(g => g.spillere.includes(id));
/** Påmeldte som ikke er satt i noen gruppe. */
export const utenGruppe = (grupper, pameldte) => pameldte.map(p => p.id).filter(id => gruppeAv(grupper, id) < 0);

/** Baner per nivå, helst minst to på hvert: 6 -> [2, 2, 2]. Med tre nivåer går den første ekstra banen til midten: 7 -> [2, 3, 2]. */
export function foreslaGruppebaner(baner, antall = baner >= 6 ? 3 : 2) {
  const n = Math.min(antall, baner);
  const rekke = n === 3 ? [1, 0, 2] : Array.from({ length: n }, (_, i) => i);
  return Array.from({ length: n }, (_, i) => Math.floor(baner / n) + (rekke.indexOf(i) < baner % n ? 1 : 0));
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

const middel = l => l.reduce((s, x) => s + x, 0) / l.length;
const spredning = l => Math.sqrt(middel(l.map(x => (x - middel(l)) ** 2)));
/**
 * Nivåtallet til hver spiller: Map id -> { tall, anslag }, eller uten spilleren når admin må plassere.
 * Allround uten Skinny Singles gjelder først. Mangler den, regnes snittet av testene om til samme skala, og er et anslag.
 * spillere er de påmeldte fra spillerlisten, og tester(id) gir testsnitt.
 */
export function nivatall(spillere, tester) {
  const a = new Map(spillere.map(s => [s.id, allroundDouble(s)]).filter(([, v]) => v !== null)), t = new Map(spillere.map(s => [s.id, tester(s.id)?.snitt ?? null]).filter(([, v]) => v !== null));
  // Skalaen finnes av dem som har begge deler. Er det ingen, er en vanlig spiller på 1000.
  const begge = [...a.keys()].filter(id => t.has(id)), fra = begge.length ? begge : [...t.keys()];
  const midtT = fra.length ? middel(fra.map(id => t.get(id))) : 0, midtA = begge.length ? middel(begge.map(id => a.get(id))) : 1000;
  const sT = t.size > 3 ? spredning([...t.values()]) : 0, sA = a.size > 3 ? spredning([...a.values()]) : 0, trinn = sT && sA ? Math.min(150, Math.max(20, sA / sT)) : 50;
  return new Map(spillere.flatMap(({ id }) => (a.has(id) ? [[id, { tall: a.get(id), anslag: false }]] : t.has(id) ? [[id, { tall: Math.round(midtA + (t.get(id) - midtT) * trinn), anslag: true }]] : [])));
}

/**
 * Tabellen fra del 1, slik den lagres på del 2 når den starter: [{ id, poeng, runder }]. runder er hvor mange runder spilleren var med på, også de han hvilte.
 * Tom når ingen kamp er spilt.
 */
export function deltabell(runder) {
  const med = new Map(runder.flatMap(alle).map(id => [id, runder.filter(r => alle(r).includes(id)).length])), liste = stilling(runder);
  return liste.some(x => x.kamper) ? liste.map(({ id, poeng }) => ({ id, poeng, runder: med.get(id) })) : [];
}
/**
 * Nivåtallet når tabellen fra del 1 bestemmer: Map id -> { tall, poeng, runder, av }. allround er nivatall, og avgjør mellom dem som har like mange poeng.
 * De som ikke er i tabellen, må admin plassere. av er antall runder i del 1.
 */
export function tabelltall(tabell, ider, allround) {
  const av = Math.max(0, ...tabell.map(x => x.runder)), a = id => allround.get(id)?.tall ?? 0;
  const rekke = tabell.filter(x => ider.includes(x.id)).sort((x, y) => y.poeng - x.poeng || a(y.id) - a(x.id) || (x.id < y.id ? -1 : 1));
  // Brøken er alltid mindre enn ett poeng, så den bare skiller dem som står likt.
  return new Map(rekke.map((x, i) => [x.id, { tall: x.poeng + 0.9 * (rekke.length - i) / rekke.length, poeng: x.poeng, runder: x.runder, av, anslag: false }]));
}

/** Gruppene med nivåtallene slik de er nå, klare til å lagres. */
export const medStyrke = (grupper, tall) => grupper.map(g => ({ ...g, styrke: g.spillere.filter(id => tall.has(id)).map(id => ({ id, tall: tall.get(id).tall })) }));
const styrkeAv = grupper => new Map((grupper ?? []).flatMap(g => g.styrke ?? []).map(x => [x.id, x.tall]));
/** De påmeldte alene, med styrken sin. */
export const medNiva = (pameldte, grupper) => { const s = styrkeAv(grupper); return pameldte.map(p => ({ ...p, med: [], ...(s.has(p.id) ? { styrke: s.get(p.id) } : {}) })); };

/**
 * Én spiller mer (steg 1) eller mindre (steg -1) på nivå i. Den nærmest grensen flyttes: nivå i får den beste fra nivået under,
 * eller gir fra seg den svakeste. Det nederste bytter med nivået over. De uten nivåtall står, for dem har admin plassert. Gir null når det ikke går.
 */
export function flyttGrense(grupper, i, steg, tall) {
  const j = i < grupper.length - 1 ? i + 1 : i - 1, fra = steg > 0 ? j : i, til = steg > 0 ? i : j;
  if (!grupper[j]) return null;
  const rekke = grupper[fra].spillere.filter(id => tall.has(id)).sort((a, b) => tall.get(b).tall - tall.get(a).tall), id = til < fra ? rekke[0] : rekke.at(-1);
  return id ? flyttTil(grupper, id, til) : null;
}
/** Hvor mange på nivået som venter hver runde. */
export const venter = (antall, baner) => antall - 4 * Math.min(baner, Math.floor(antall / 4));
const NAER = 10;
/** Der det er så jevnt at admin bør se på det selv: [{ i, over, under }], mellom nivå i og i + 1. */
export function naerGrensen(grupper, tall, naer = NAER) {
  const verdi = id => tall.get(id).poeng ?? tall.get(id).tall;
  const rekke = g => g.spillere.filter(id => tall.has(id)).sort((a, b) => tall.get(b).tall - tall.get(a).tall);
  return grupper.slice(0, -1).map((g, i) => ({ i, over: rekke(g).at(-1), under: rekke(grupper[i + 1])[0] })).filter(({ over, under }) => over && under && Math.abs(verdi(over) - verdi(under)) <= naer);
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
  if (!grupper?.length) return 'Nivåene er ikke satt opp. Gå til Baner og poeng.';
  const med = new Set(pameldte.map(p => p.id)), antall = grupper.map(g => g.spillere.filter(id => med.has(id)).length);
  if (!antall.some(Boolean)) return 'Spillerne er ikke delt i nivåer ennå. Gå til Nivåene.';
  if (startet) return antall.some(n => n > 3) ? null : 'Ingen av nivåene har fire spillere.';
  const uten = utenGruppe(grupper, pameldte).length, liten = antall.findIndex(n => n && n < 4);
  if (uten) return `${uten} ${uten === 1 ? 'spiller er' : 'spillere er'} ikke plassert på et nivå.`;
  return liten < 0 ? null : `${gruppenavn(liten)} har bare ${antall[liten]} ${antall[liten] === 1 ? 'spiller' : 'spillere'}, og må ha minst fire.`;
}

/** Neste runde, trukket for seg i hver gruppe. Er en gruppe blitt for liten, hviler den til admin flytter noen. */
export function trekkGrupper(pameldte, runder, baner, poeng, grupper, tilfeldig = Math.random) {
  const numre = gruppebaner(baner, grupper), kamper = [], hviler = [];
  grupper.forEach((g, i) => {
    const her = medNiva(pameldte.filter(p => g.spillere.includes(p.id)), grupper), er = new Set(her.map(p => p.id));
    if (!her.length) return;
    // Bare det som er spilt av dem som er i gruppen nå, avgjør hvem de møter og hvem som hviler.
    const for_ = runder.map(r => ({ ...r, kamper: r.kamper.filter(k => [...k.a, ...k.b].some(id => er.has(id))), hviler: r.hviler.filter(id => er.has(id)) }));
    const r = trekkRunde(her, for_, numre[i], poeng, tilfeldig);
    if (r) { kamper.push(...r.kamper); hviler.push(...r.hviler); } else hviler.push(...er);
  });
  if (!kamper.length) return null;
  // delt viser databasereglene at runden er trukket per gruppe, så en telefon med gammel versjon ikke blander gruppene.
  return { sone: 'sosial', ball: true, delt: true, nr: (runder.at(-1)?.nr ?? 0) + 1, poeng, kamper: kamper.sort((a, b) => a.bane - b.bane), hviler, resultat: {}, sist: null };
}

/** Stillingen i hver gruppe: [{ navn, liste }]. Er noen uten gruppe, står de for seg til slutt. */
export function gruppestilling(runder, grupper) {
  const samlet = stilling(runder), del = (navn, liste) => ({ navn, liste: liste.map(x => ({ ...x, plass: liste.findIndex(y => y.poeng === x.poeng) + 1 })) });
  const ut = (grupper ?? []).map((g, i) => del(gruppenavn(i), samlet.filter(x => g.spillere.includes(x.id))));
  return [...ut, del('Uten nivå', samlet.filter(x => gruppeAv(grupper, x.id) < 0))].filter(x => x.liste.length);
}
/** Ser spillerne nivåene? I Åpen Americano (felles) er alle med i samme tabell, og bare admin ser hvem som er på hvilket nivå. */
export const visNiva = okt => !!okt?.delt && !okt.felles;
/** Stillingen i Americano som én eller flere lister: [{ navn, liste }]. navn er null når alle er med i samme tabell. */
export const stillinger = (runder, okt) => (okt?.dynamisk ? [{ navn: null, liste: dynamiskTabell(runder) }] : visNiva(okt) ? gruppestilling(runder, okt.grupper) : [{ navn: null, liste: stilling(runder) }]);
