// Ren logikk for aktiviteten Ferdighetstest: hvem som tar testene sammen, og på hvilken halvdel. Ingen DOM og ingen database.
//
// En pickleballbane er delt i to halve, 6A (venstre) og 6B (høyre), som i Teknikk.
// Oppsettet er en liste med grupper: [{ bane: '6A', spillere: [id, id] }]. Vanligvis to og to.
// Er det oddetall, er de tre på én halvdel. Er det for få baner, må flere dele.
// Resultatene lagres som vanlige ferdighetstester med okt satt. Se tester.js.
import { halve } from './teknikk.js';

export const halvdel = bane => `${bane.endsWith('A') ? 'venstre' : 'høyre'} halvdel`;
export const banenr = bane => parseInt(bane, 10);

/** Par av dem som har valgt hverandre, og ellers to og to med så lik rating som mulig. Den siste blir med der ratingen passer best. */
export function lagPar(pameldte, rating) {
  const ider = new Set(pameldte.map(p => p.id)), tatt = new Set(), par = [];
  for (const { id, med = [] } of pameldte) {
    if (tatt.has(id) || med.length !== 1 || !ider.has(med[0]) || tatt.has(med[0])) continue;
    par.push([id, med[0]]);
    tatt.add(id).add(med[0]);
  }
  const resten = pameldte.map(p => p.id).filter(id => !tatt.has(id)).sort((a, b) => rating(b) - rating(a) || (a < b ? -1 : 1));
  if (resten.length === 1) {
    if (!par.length) return [];
    const snitt = g => g.reduce((s, x) => s + rating(x), 0) / g.length, r = rating(resten[0]);
    const naermest = [...par].sort((a, b) => Math.abs(snitt(a) - r) - Math.abs(snitt(b) - r))[0];
    naermest.push(resten[0]);
    return par;
  }
  let tre = -1;
  if (resten.length % 2) {
    // De tre som skal stå sammen, velges slik at forskjellene samlet blir minst.
    const sprik = i => resten.reduce((s, _, j) => (j % 2 === 0 && j < i ? s + rating(resten[j]) - rating(resten[j + 1]) : j % 2 && j > i + 2 ? s + rating(resten[j]) - rating(resten[j + 1]) : s), rating(resten[i]) - rating(resten[i + 2]));
    for (let i = 0; i + 2 < resten.length; i += 2) if (tre < 0 || sprik(i) < sprik(tre)) tre = i;
  }
  for (let i = 0; i < resten.length;) { const n = i === tre ? 3 : 2; par.push(resten.slice(i, i += n)); }
  return par;
}

/** { grupper } eller { feil }. */
export function settOppTest(pameldte, baner, rating) {
  const plasser = halve(baner);
  if (!plasser.length) return { feil: 'Ferdighetstest har ingen baner. Gå til Baner og poeng.' };
  if (pameldte.length < 2) return { feil: 'Det må være minst to spillere.' };
  // Rekkefølgen på banene følger navnet, så den ikke sier noe om nivå.
  const par = lagPar(pameldte, rating).map(g => g.sort()).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  while (par.length > plasser.length) {
    par.sort((a, b) => a.length - b.length);
    par.push([...par.shift(), ...par.shift()]);
  }
  return { grupper: par.map((spillere, i) => ({ bane: plasser[i], spillere })) };
}

/** Hvem som er kommet til eller gått siden banene ble satt opp. */
export function endretTest(grupper, pameldte) {
  const paBane = grupper.flatMap(g => g.spillere), med = pameldte.map(p => p.id);
  return { nye: med.filter(id => !paBane.includes(id)), borte: paBane.filter(id => !med.includes(id)) };
}

/** Tar ut dem som er gått og setter inn de nye. De som har en makker, blir stående. Gir tom liste når det er færre enn to igjen. */
export function oppdaterTest(grupper, pameldte, baner, rating) {
  const { nye, borte } = endretTest(grupper, pameldte);
  if (pameldte.length < 2) return [];
  const igjen = grupper.map(g => ({ ...g, spillere: g.spillere.filter(id => !borte.includes(id)) }));
  const ut = igjen.filter(g => g.spillere.length > 1);
  const alene = igjen.filter(g => g.spillere.length === 1), uten = [...alene.flatMap(g => g.spillere), ...nye];
  // Halvdelene til dem som sto igjen alene, brukes først.
  const ledig = [...alene.map(g => g.bane), ...halve(baner)].filter((b, i, l) => l.indexOf(b) === i && !ut.some(g => g.bane === b));
  const par = uten.length > 1 ? lagPar(pameldte.filter(p => uten.includes(p.id)), rating) : uten.map(id => [id]);
  for (const p of par) {
    if (p.length > 1 && ledig.length) ut.push({ bane: ledig.shift(), spillere: p });
    else [...ut].sort((a, b) => a.spillere.length - b.spillere.length)[0].spillere.push(...p);
  }
  return ut.sort((a, b) => banenr(a.bane) - banenr(b.bane) || (a.bane < b.bane ? -1 : 1));
}

export const byttTest = (grupper, x, y) => grupper.map(g => ({ ...g, spillere: g.spillere.map(id => (id === x ? y : id === y ? x : id)) }));

/** Siste resultat per test for én spiller: { drop: resultat }, bare for testene som er med i dag. */
export function tatt(resultater, id, tester) {
  const mine = resultater.filter(r => r.spiller === id && tester.includes(r.test)).sort((a, b) => a.tid - b.tid);
  return Object.fromEntries(mine.map(r => [r.test, r]));
}
/** krav er hvor mange av testene spilleren skal ta. */
export const erFerdigMed = (resultater, id, tester, krav = tester.length) => Object.keys(tatt(resultater, id, tester)).length >= krav;

/**
 * Testene i den rekkefølgen appen foreslår dem for gruppen: først det makkeren alt har tatt i dag, så de er like langt,
 * så tester færrest har tatt før, og til slutt den det er lengst siden de tok.
 * iDag(id, test) sier om den er tatt i kveld, og sist(id, test) gir datoen den ble tatt før det, eller null.
 */
export function foreslaRekke(tester, ider, meg, iDag, sist) {
  const vekt = t => {
    const datoer = ider.map(id => sist(id, t)).filter(Boolean).sort();
    return [ider.some(id => id !== meg && iDag(id, t)) ? 0 : 1, datoer.length, datoer.at(-1) ?? ''];
  };
  return tester.map((t, i) => [t, ...vekt(t), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2] || (a[3] < b[3] ? -1 : a[3] > b[3] ? 1 : a[4] - b[4])).map(x => x[0]);
}
