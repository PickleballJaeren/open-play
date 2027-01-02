// Ren logikk for trening, påmelding og banefordeling. Ingen DOM og ingen database.
//
// En påmelding: { sone, maate, ovelse, med }
//   sone    'niva' | 'sosial' | 'teknikk' | 'test', eller 'kommer' når den ikke er bestemt ennå (se deler.js)
//   maate   sosial: 'miks' | 'venn' | 'fire'. test: 'miks' (appen finner makker) | 'venn'
//   ovelse  bare teknikk
//   med     de andre i paret eller gruppen (0, 1 eller 3 spiller-id-er)
import { brukerfeil } from './feil.js';
import { nyTest } from './tester.js';

// Rekkefølgen er også rekkefølgen på banene: Nivåspill får de laveste numrene.
export const SONER = [
  { id: 'niva', navn: 'Nivåspill', tekst: 'Møt spillere på ditt nivå, med opprykk og nedrykk mellom banene. Gir rating.' },
  { id: 'sosial', navn: 'Sosial Americano', tekst: 'Spill med venner eller bli kjent med nye. Poengene teller bare den kvelden.' },
  { id: 'teknikk', navn: 'Teknikk', tekst: 'Øv på én ferdighet mot en motspiller. Gir rating i kategorien.' },
  { id: 'test', navn: 'Ferdighetstest', tekst: 'To og to tar testene sammen. Resultatet kommer i Min utvikling, og påvirker ikke ratingen.' },
];
/** Navnet på aktiviteten i denne treningen. Er Americano delt i nivåer, heter den Nivå Americano (nivagrupper.js), eller Åpen Americano når alle er med i samme tabell. */
export const sonenavn = (sone, okt) => (sone === 'sosial' && okt?.dynamisk ? 'Dynamisk Americano' : sone === 'sosial' && okt?.delt ? (okt.felles ? 'Åpen Americano' : 'Nivå Americano') : finn(SONER, sone).navn);
/** I Nivå Americano og Dynamisk Americano er alle påmeldt alene, for der bestemmer appen hvem som spiller sammen. */
export const alene = okt => !!(okt?.delt || okt?.dynamisk);
/** Teller ikke Nivåspill på ratingen? Når det er avsluttet, gjelder det som ble lagret da. */
export const utenRating = okt => !!(okt?.niva?.status === 'ferdig' ? okt.niva.utenRating : okt?.utenRating && okt.soner.includes('niva'));
export const TELLER_IKKE = 'Teller ikke på ratingen';
export const sonetekst = (sone, okt) => (sone === 'niva' && utenRating(okt) ? finn(SONER, sone).tekst.replace('Gir rating', TELLER_IKKE)
  : sone === 'sosial' && okt?.dynamisk ? 'Starter blandet og blir jevnere for hver runde. Vinneren kåres i finalerundene. Du melder deg på alene.'
  : sone === 'sosial' && okt?.delt && okt.felles ? 'Du møter spillere som er omtrent like gode som deg. Alle kjemper om å vinne kvelden. Du melder deg på alene.'
  : sone === 'sosial' && okt?.delt ? 'Americano mot spillere på omtrent ditt eget nivå. Du melder deg på alene, og får ny makker i hver kamp.' : finn(SONER, sone).tekst);
/** Aktivitetene der du kan velge hvem du er sammen med. */
export const medMakker = sone => sone === 'sosial' || sone === 'test';
export const MAATER = [
  { id: 'miks', navn: 'Miks meg', tekst: 'Ny partner og nye motstandere i hver kamp.', andre: 0 },
  { id: 'venn', navn: 'Spill med en venn', tekst: 'Dere er faste partnere og møter nye motstandere.', andre: 1 },
  { id: 'fire', navn: 'Spill fast med fire', tekst: 'Dere fire har samme bane hele økten.', andre: 3 },
];
// Kategoriene i Teknikk. Øvelsene i hver kategori ligger i ovelsesbank.js. Testen som måler ferdigheten, har sitt eget navn (tester.js).
// I koden og databasen heter kategorien «ovelse», fordi den gjorde det før øvelsesbanken kom.
// kat er navnet på ratingen i databasen. De fire første er fra før versjon 14, så ratingen spillerne har, følger med.
// gamle er kategorier som er slått sammen i denne. De finnes i gamle treninger og resultater.
export const OVELSER = [
  { id: 'drop', kat: 'defense', navn: '3rd Shot Drop' },
  { id: 'dink', kat: 'soft', navn: 'Dink' },
  { id: 'volley', kat: 'power', navn: 'Volley', gamle: { reset: 'Volley Reset', drive: 'Volley Drive' } },
  { id: 'grunnslag', kat: 'grunnslag', navn: 'Grunnslag' },
  { id: 'singles', kat: 'singles', navn: 'Skinny Singles' },
];
/** Ratingene i Teknikk, én per øvelse. */
export const KATEGORIER = OVELSER.map(o => ({ id: o.kat, navn: o.navn }));
/** Finner på id. En gammel øvelse gir den nye, men med det gamle navnet. */
export function finn(liste, id) {
  const x = liste.find(y => y.id === id);
  if (x) return x;
  const ny = liste.find(y => y.gamle?.[id]);
  return ny && { ...ny, id, navn: ny.gamle[id] };
}

const nyOvelse = id => OVELSER.find(o => o.gamle?.[id])?.id ?? id;
const unike = (liste, ny) => [...new Set(liste.map(ny))];
/** En trening eller påmelding laget før versjon 14, med dagens øvelser og tester. */
export const dagens = o => o && { ...o, ...(o.ovelser ? { ovelser: unike(o.ovelser, nyOvelse) } : {}), ...(o.tester ? { tester: unike(o.tester, nyTest) } : {}), ...(o.ovelse ? { ovelse: nyOvelse(o.ovelse) } : {}) };
export const dagensKart = kart => kart && Object.fromEntries(Object.entries(kart).map(([id, p]) => [id, dagens(p)]));

// ---------- Treningen ----------

/** null når dato, tid og baner er i orden, ellers en forklaring til admin. Aktivitetene sjekkes av planfeil i deler.js. */
export function treningsfeil(t, idag) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t.dato)) return 'Velg en dato.';
  if (t.dato < idag) return 'Datoen har vært.';
  if (!/^\d{2}:\d{2}$/.test(t.fra) || !/^\d{2}:\d{2}$/.test(t.til)) return 'Fyll inn når treningen starter og slutter.';
  if (t.til <= t.fra) return 'Treningen må slutte etter at den starter.';
  if (!Number.isInteger(t.baner) || t.baner < 1 || t.baner > 20) return 'Antall baner må være mellom 1 og 20.';
  return null;
}

/** Hindrer at admin fjerner noe spillere alt har meldt seg på. */
export function ibruk(t, pameldte) {
  for (const s of SONER) {
    const n = pameldte.filter(p => p.sone === s.id).length;
    if (n && !t.soner.includes(s.id)) return `${n} er påmeldt ${s.navn}. Flytt dem først.`;
  }
  for (const o of OVELSER) {
    const n = pameldte.filter(p => p.ovelse === o.id).length;
    if (n && !t.ovelser.includes(o.id)) return `${n} er påmeldt ${o.navn}. Flytt dem først.`;
  }
  return null;
}

export const lokalDato = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** '2027-01-07' -> 'Torsdag 7. januar' */
export function datotekst(dato) {
  const [a, m, d] = dato.split('-').map(Number);
  const t = new Date(a, m - 1, d, 12).toLocaleDateString('nb-NO', { weekday: 'long', day: 'numeric', month: 'long' });
  return t[0].toUpperCase() + t.slice(1);
}
export const klokke = t => t.replace(':', '.');

/** Samme ukedag som sist, første gang den ikke har vært. */
export function nesteDato(sist, idag) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(sist ?? '')) return idag;
  const [a, m, d] = sist.split('-').map(Number), dag = new Date(a, m - 1, d + 7, 12);
  while (lokalDato(dag) < idag) dag.setDate(dag.getDate() + 7);
  return lokalDato(dag);
}

// ---------- Påmelding ----------

const miks = p => ({ ...p, maate: 'miks', med: [] });

/**
 * Gjør rådataene klare til bruk: bare registrerte spillere, og par og grupper
 * teller bare når alle peker på hverandre. Ellers spiller de som Miks meg.
 * kart: { spillerId: påmelding }, spillere: [{ id, navn }]. Er Americano delt i nivåer, er alle der påmeldt alene.
 */
export function ryddPameldte(kart, spillere, delt = false) {
  const navn = new Map(spillere.map(s => [s.id, s.navn]));
  return Object.entries(kart).filter(([id]) => navn.has(id)).map(([id, p]) => {
    const med = p.med ?? [];
    const hel = [id, ...med].every(a => navn.has(a) && kart[a]?.sone === p.sone && kart[a].maate === p.maate
      && [id, ...med].every(b => b === a || kart[a].med?.includes(b)));
    return { ...(medMakker(p.sone) && (!hel || (delt && p.sone === 'sosial')) ? miks(p) : p), id, navn: navn.get(id) };
  }).sort((a, b) => a.navn.localeCompare(b.navn, 'nb'));
}

/** De andre i paret eller gruppen, slik de blir når spilleren går ut. */
function slipp(kart, id) {
  const ut = {};
  for (const m of kart[id]?.med ?? []) if (kart[m]?.med?.includes(id)) ut[m] = miks(kart[m]);
  return ut;
}

/**
 * Hvorfor spiller m ikke kan bli med i gruppen, eller null når det går.
 * Den som har valgt Miks meg, har sagt at han vil møte nye, og kan bare settes i et par av admin.
 */
export function opptatt(kart, gruppe, m, navn = x => x, admin = false, sone = 'sosial') {
  const naa = { ...kart, ...slipp(kart, gruppe[0]) }, p = naa[m];
  if (!p || p.sone === 'kommer') return null;
  if (p.sone !== sone) return `${navn(m)} er alt påmeldt ${finn(SONER, p.sone).navn}, og må bytte aktivitet først.`;
  if (!admin && sone === 'sosial' && kart[m].maate === 'miks') return `${navn(m)} har valgt Miks meg. Vil dere spille sammen, må ${navn(m)} melde seg av først.`;
  const annen = p.med?.find(x => !gruppe.includes(x) && naa[x]?.med?.includes(m));
  return annen ? `${navn(m)} ${sone === 'test' ? 'er' : 'spiller'} alt sammen med ${navn(annen)}.` : null;
}

/**
 * Hva som må skrives når en spiller melder seg på, bytter eller melder seg av.
 * Går noen ut av et par eller en gruppe, går de andre over til Miks meg.
 * valg er null ved avmelding. Gir { spillerId: påmelding eller null }.
 */
export function endringer(kart, id, valg, navn = x => x, admin = false) {
  const ut = slipp(kart, id);
  if (!valg) return { ...ut, [id]: null };

  const gruppe = [id, ...(valg.med ?? [])];
  if (medMakker(valg.sone)) {
    const antall = finn(MAATER, valg.maate).andre;
    if (gruppe.length !== antall + 1 || new Set(gruppe).size !== gruppe.length) {
      throw brukerfeil(antall === 1 ? (valg.sone === 'test' ? 'Velg hvem du tar testene med.' : 'Velg hvem du spiller med.') : 'Velg de tre andre i gruppen.');
    }
  }
  for (const m of gruppe.slice(1)) {
    const grunn = opptatt(kart, gruppe, m, navn, admin, valg.sone);
    if (grunn) throw brukerfeil(grunn);
  }
  for (const m of gruppe) {
    ut[m] = {
      sone: valg.sone,
      maate: medMakker(valg.sone) ? valg.maate : null,
      ovelse: valg.sone === 'teknikk' ? valg.ovelse : null,
      med: medMakker(valg.sone) ? gruppe.filter(x => x !== m) : [],
    };
  }
  return ut;
}

// ---------- Baner ----------

/** Antall per sone. I Teknikk teller hele par, for begge må øve på det samme. */
export function tell(pameldte) {
  const n = { niva: 0, sosial: 0, teknikk: 0, test: 0, par: 0 };
  for (const p of pameldte) if (p.sone in n) n[p.sone]++;
  for (const o of OVELSER) n.par += Math.floor(pameldte.filter(p => p.ovelse === o.id).length / 2);
  return n;
}

// Hvor mange baner sonen kan fylle. Nivåspill og Americano må ha fire på banen.
// I Teknikk er en pickleballbane delt i to halve, med ett par på hver.
// Det samme gjelder Ferdighetstest, men der er de tre på én halvdel når det er oddetall.
const testpar = n => Math.floor((n.test ?? 0) / 2);
const onsket = (sone, n) => (sone === 'teknikk' ? Math.ceil(n.par / 2) : sone === 'test' ? Math.ceil(testpar(n) / 2) : Math.floor(n[sone] / 4));
// Hvor mange som får spille samtidig. Nivåspill kan ha fem på en bane.
const plasser = (sone, n, baner) => (sone === 'test' ? (baner * 2 >= testpar(n) ? n.test : baner * 4) : sone === 'teknikk' ? Math.min(n.par, baner * 2) * 2 : Math.min(n[sone], baner * (sone === 'niva' ? 5 : 4)));

/** Foreslår antall baner per sone. Er det for få, går neste bane dit størst andel mangler plass. */
export function foreslaBaner(n, baner) {
  const f = { niva: 0, sosial: 0, teknikk: 0, test: 0 };
  for (let i = 0; i < baner; i++) {
    const neste = SONER.map(s => s.id).filter(s => f[s] < onsket(s, n))
      .map(s => ({ s, uten: 1 - plasser(s, n, f[s]) / n[s] }))
      .sort((a, b) => b.uten - a.uten || n[b.s] - n[a.s])[0];
    if (!neste) break;
    f[neste.s]++;
  }
  return f;
}

/** { ok, tekst } om hvordan spillerne i sonen får plass på så mange baner. */
export function sonestatus(sone, n, baner) {
  const antall = n[sone] ?? 0;
  if (!antall) return { ok: !baner, tekst: baner ? 'Ingen påmeldte' : 'Ingen påmeldte ennå' };
  const kan = onsket(sone, n), hviler = antall - plasser(sone, n, baner);
  const pers = `${antall} ${antall === 1 ? 'spiller' : 'spillere'}`;
  if (!kan) return { ok: false, tekst: `${pers}, ${sone === 'teknikk' ? 'mangler motspiller' : sone === 'test' ? 'mangler en makker' : `trenger ${4 - antall} til for å fylle en bane`}` };
  if (!baner) return { ok: false, tekst: `${pers}, har ingen bane` };
  if (baner > kan) return { ok: false, tekst: `${pers}, fyller bare ${kan} ${kan === 1 ? 'bane' : 'baner'}` };
  if (!hviler) return { ok: true, tekst: `${pers}, alle får spille` };
  if (sone === 'test') return { ok: false, tekst: `${pers}, noen må dele halv bane` };
  if (sone === 'teknikk') return { ok: false, tekst: `${pers}, ${hviler} uten motspiller eller plass` };
  return { ok: baner === kan, tekst: `${pers}, ${hviler} hviler hver runde` };
}

/** Antall baner som er delt ut. Treninger fra før Ferdighetstest kom, mangler test. */
export const sumBaner = f => SONER.reduce((s, { id }) => s + (f?.[id] ?? 0), 0);

/** Banenumrene til hver sone, i fast rekkefølge: { niva: [1,2,3], sosial: [4,5], teknikk: [6] } */
export function banenumre(fordeling) {
  let neste = 1;
  return Object.fromEntries(SONER.map(({ id }) => [id, Array.from({ length: fordeling?.[id] ?? 0 }, () => neste++)]));
}

/** [4,5,6] -> 'Bane 4, 5 og 6' */
export function banetekst(numre) {
  if (!numre.length) return '';
  return `Bane ${numre.length > 1 ? `${numre.slice(0, -1).join(', ')} og ` : ''}${numre.at(-1)}`;
}
