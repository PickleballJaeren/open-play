// Ren logikk for det admin endrer mens en runde pågår: poeng per kamp og antall baner. Ingen DOM og ingen database.
// Hvem som står på banene i Nivåspill, endres i nivaspill.js.
import { SONER } from './pamelding.js';
import { numreI } from './autobaner.js';
import { res, nokkel, kampsum } from './runde.js';
import { poengMedFem, baneneNaa, gjenstar } from './nivaspill.js';
import { trekkRunde } from './americano.js';
import { gruppeAv, medNiva } from './nivagrupper.js';

/** Er det ført noe i runden, og er det noe igjen? */
export const noeSpilt = r => r.kamper.some(k => res(r, k));

/** Feltene som skrives når poengene endres med en gang. Bare kamper uten resultat får ny sum. */
export function nyPoeng(runde, poeng) {
  const sum = k => (k.hviler ? poengMedFem(poeng) : poeng);
  const kamper = runde.kamper.map(k => {
    const naa = kampsum(runde, k);
    return res(runde, k) ? { ...k, poeng: naa } : { ...k, poeng: sum(k), ...(naa !== sum(k) ? { fraPoeng: k.fraPoeng ?? naa } : {}) };
  });
  // I Americano bestemmer poeng på runden hvor mye det er verdt å hvile. Det skal følge flertallet, altså kampene som er spilt.
  const paaRunden = runde.sone === 'niva' || !noeSpilt(runde) ? poeng : runde.poeng;
  return { kamper, poeng: paaRunden, summer: [...new Set([...(runde.summer ?? []), ...kamper.map(k => k.poeng), poeng, ...(runde.sone === 'niva' ? [poengMedFem(poeng)] : [])])] };
}

/** Banene som tas bort først: de som ikke er i bruk, så de som er ferdige, så den nederste. */
export function banerUt(sone, numre, antall, runde, grupper) {
  if (antall <= 0) return [];
  const bruk = new Set((grupper ?? []).flatMap(g => (g.baner ? g.baner.map(b => parseInt(b.bane, 10)) : [parseInt(g.bane, 10)])));
  const verdi = nr => {
    if (!runde) return bruk.has(nr) ? 2 : 0;
    if (sone === 'niva') return !baneneNaa(runde).some(b => b.bane === nr) ? 0 : gjenstar(runde, nr) ? 2 : 1;
    const k = runde.kamper.find(x => x.bane === nr);
    return !k ? 0 : res(runde, k) ? 1 : 2;
  };
  return [...numre].sort((a, b) => verdi(a) - verdi(b) || b - a).slice(0, antall);
}

/** Banenumrene etter en endring. Banene som er i bruk, beholder nummeret sitt. ut: { sone: [nr] } er de som tas bort. */
export function nyeNumre(okt, f, ut = {}) {
  const naa = numreI(okt), nye = Object.fromEntries(SONER.map(({ id }) => [id, naa[id].filter(nr => !(ut[id] ?? []).includes(nr)).slice(0, f[id] ?? 0)]));
  const ledige = Array.from({ length: okt.baner }, (_, i) => i + 1).filter(nr => !Object.values(nye).flat().includes(nr));
  for (const { id } of SONER) while (nye[id].length < (f[id] ?? 0) && ledige.length) nye[id].push(ledige.shift());
  for (const { id } of SONER) nye[id].sort((a, b) => a - b);
  return nye;
}

/** Americano: kampene på disse banene strykes. De som alt er spilt, blir stående. */
export function strykBaner(runde, baner) {
  const strok = runde.kamper.filter(k => baner.includes(k.bane) && !res(runde, k)).map(k => [nokkel(k), { strok: true }]);
  return { ...runde, resultat: { ...runde.resultat, ...Object.fromEntries(strok) } };
}

/**
 * Americano: tar i bruk ledige baner når minst fire hviler eller er nye. pameldte er dem i Americano, tidligere er rundene før denne.
 * I Nivå Americano må de fire være i samme gruppe. Gir { runde, inn: { id: bane } }.
 */
export function fyllAmericano(runde, pameldte, tidligere, numre, poeng, grupper = null, tilfeldig = Math.random) {
  const brukt = runde.kamper.map(k => k.bane), ledige = numre.filter(nr => !brukt.includes(nr)), spiller = new Set(runde.kamper.flatMap(k => [...k.a, ...k.b])), inn = {};
  let kamper = [...runde.kamper], { hviler } = runde;
  for (const i of grupper ? grupper.keys() : [null]) {
    const med = pameldte.filter(p => !spiller.has(p.id) && (i === null || gruppeAv(grupper, p.id) === i)), er = new Set(med.map(p => p.id));
    const plass = i === null ? ledige.length : Math.max(0, grupper[i].baner - runde.kamper.filter(k => gruppeAv(grupper, k.a[0]) === i).length);
    const baner = ledige.splice(0, Math.min(plass, Math.floor(med.length / 4)));
    const ny = baner.length ? trekkRunde(i === null ? med.map(p => ({ ...p, med: (p.med ?? []).every(m => er.has(m)) ? p.med ?? [] : [] })) : medNiva(med, grupper), tidligere, baner, poeng, tilfeldig) : null;
    if (!ny) continue;
    for (const k of ny.kamper) { kamper.push({ ...k, ...(poeng === runde.poeng ? {} : { poeng }) }); [...k.a, ...k.b].forEach(id => { inn[id] = k.bane; }); }
  }
  hviler = hviler.filter(id => !(id in inn));
  return { runde: { ...runde, kamper: kamper.sort((a, b) => a.bane - b.bane), hviler }, inn };
}
