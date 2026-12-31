// Ren logikk for storskjermen: når den veksler, hvor stor skriften er, og hvordan livetabellene får plass. Ingen DOM og ingen database.
// Alle mål er i hundredeler av skjermbredden (--u i styles.css), på en 16:9-skjerm.

export const VEKSLE = 20e3;   // så lenge står banene, og så lenge står en tabell
export const NY = 30e3;       // så lenge står bare banene i en ny runde

/** Hva som vises nå: null er banene, ellers nummeret på tabellsiden. fra er da vekslingen startet. Banene vises mellom hver tabell. */
export function side(fra, naa, sider) {
  if (!sider) return null;
  const i = Math.floor(Math.max(0, naa - fra) / VEKSLE) % (sider * 2);
  return i % 2 ? null : i / 2;
}

/**
 * Holder styr på når skjermen så en ny runde. sett er forrige svar, og runder er { sone: runde | undefined }.
 * En runde som alt var i gang da skjermen ble åpnet, er bare ny når den nettopp er laget.
 */
export function merkRunder(sett, runder, naa, laget = r => r.opprettet?.toMillis?.() ?? 0) {
  return Object.fromEntries(Object.entries(runder).map(([s, r]) => {
    const for_ = sett?.[s];
    if (for_ && for_.id === (r?.id ?? null)) return [s, for_];
    return [s, { id: r?.id ?? null, tid: !r ? 0 : for_ ? naa : laget(r) }];
  }));
}
export const erNy = (x, naa) => !!x?.id && Math.abs(naa - x.tid) < NY;

/** Kolonner og rader for så mange ruter. */
export function rutenett(n) {
  const kol = n <= 3 ? Math.max(1, n) : n === 4 ? 2 : n <= 6 ? 3 : n <= 8 ? 4 : n <= 10 ? 5 : Math.ceil(n / 3);
  return { kol, rader: Math.max(1, Math.ceil(n / kol)) };
}

const BREDDE = 95.8, MELLOM = 1, TEGN = 0.57;
export const HOYDE = 49.4;    // under toppen på en 16:9-skjerm. En iPad er høyere, og har mer.
/**
 * Største skrift der den lengste linjen (tegn) og alle linjene (linjer) får plass i ruten.
 * band er antall meldinger øverst, og fot er true når det er en linje nederst. ved er true når banenummeret står ved siden av navnene.
 */
export function skrift({ kol, rader, band = 0, fot = false, hoyde = HOYDE, ved = false }, tegn, linjer) {
  const b = (BREDDE - (kol - 1) * MELLOM) / kol - 2.9 - (ved ? 10 : 0), h = (hoyde - band * 4.8 - (fot ? 3.4 : 0) - (rader - 1) * MELLOM) / rader - 1.8 - (ved ? 0 : 4.8);
  return Math.max(0.8, Math.min(5.6, b / (tegn * TEGN), h / linjer));
}
/** Den største felles skriften til rutene, og om banenummeret da står ved siden av navnene eller over dem. */
export function storst(nett, ruter) {
  const s = ved => Math.min(...ruter.map(f => skrift({ ...nett, ved }, f.tegn, f.linjer)));
  return s(true) > s(false) ? { ved: true, felles: s(true) } : { ved: false, felles: s(false) };
}

/**
 * Skrift og rader til en liste med navn, i en rute som er bredde og hoyde stor. Prøver én til fem kolonner, og velger den som gir størst skrift.
 * tegn er det lengste navnet. Skriften er aldri større enn at tre navn ser like rolige ut som tjue.
 */
export function navneliste({ antall, tegn, bredde, hoyde }) {
  let best = { f: 0, rader: 1 };
  for (let k = 1; k <= 5; k++) {
    const rader = Math.max(1, Math.ceil(antall / k)), f = Math.min(STORST, hoyde / rader / 1.32, (bredde - (k - 1) * 1.6) / k / (Math.max(5, tegn) * 0.62));
    if (f > best.f + 0.05) best = { f, rader };
  }
  return best;
}
const STORST = 4.2;

/** Klassene på de to lagene når en kamp er ferdig: vinnerne løftes fram og taperne dimmes. Uavgjort og strøket gir ingen. */
export const utfall = x => (!x || x.strok || x.a === x.b ? { a: '', b: '' } : x.a > x.b ? { a: 'tvvant', b: 'tvtapte' } : { a: 'tvtapte', b: 'tvvant' });

// ---------- Livetabellene ----------
const RAD = 3.5, HODE = 5.4, PLASS = 47, FLEST = 12;
const hoyde = x => HODE + RAD * x.rader.length;

function pakk(biter, kolonner, plass) {
  const sider = [];
  let k = null, brukt = 0;
  for (const x of biter) {
    const h = hoyde(x);
    if (!k || brukt + MELLOM + h > plass) {
      if (!sider.length || sider.at(-1).length === kolonner) sider.push([]);
      sider.at(-1).push(k = []);
      brukt = h;
    } else brukt += MELLOM + h;
    k.push(x);
  }
  return sider;
}
/** Så mange tabeller med piler som får plass i bredden når skriften er 1. En smal tabell tar tre firedeler så mye. */
const BREDT = 3.05, SMALT = 0.75;
const GRENSER = [1, 0.9, 0.76, 0.7];

/** Banene i Nivåspill i samme rekkefølge og rutenett som banekortene, eventuelt med andre tabeller til høyre. null når det ikke får plass. */
function medBaner(baner, andre) {
  const { kol } = rutenett(baner.length), hoyest = Math.max(...baner.map(hoyde));
  // Er det andre tabeller ved siden av, kan banene stå smalere for å gi større skrift.
  const forslag = andre.length ? [...new Set([kol, Math.min(kol, 2)])] : [kol];
  for (const skala of GRENSER) for (const k of forslag) {
    const rader = Math.ceil(baner.length / k), plass = PLASS / skala, side = andre.length ? pakk(andre, 99, plass)[0] : [];
    if (rader * (hoyest + MELLOM) - MELLOM > plass || k + side.length * SMALT > BREDT / skala) continue;
    return { skala, nett: { kol: k, rader, baner }, kolonner: side, bredde: k + side.length <= BREDT / skala ? 1 : SMALT };
  }
  return null;
}
/**
 * Fordeler tabellene på så få sider som mulig: [{ skala, kolonner: [[tabell]], nett }]. En tabell er { rader, smal, bane }, og en lang deles i flere.
 * Tabeller med bane står i nett, sortert som banekortene: { kol, rader, baner }. De andre står i kolonner.
 * Får alt plass på én side med litt mindre skrift, gjøres det. smal er tabeller uten piler, som kan stå fire i bredden.
 */
export function delTabeller(tabeller) {
  const baner = tabeller.filter(t => t.bane), biter = tabeller.filter(t => !t.bane).flatMap(t => Array.from({ length: Math.ceil(t.rader.length / FLEST) }, (_, i) => ({ ...t, fortsetter: i > 0, rader: t.rader.slice(i * FLEST, i * FLEST + FLEST) })));
  if (baner.length) {
    const alt = baner.length <= 8 && medBaner(baner, biter);
    if (alt) return [alt];
    if (biter.length) return [...delTabeller(baner), ...delTabeller(tabeller.filter(t => !t.bane))];
    // Flere enn åtte baner deles på to skjermer, fire i bredden.
    const forst = medBaner(baner.slice(0, 8), []);
    return [forst, { ...forst, nett: { ...forst.nett, baner: baner.slice(8) } }];
  }
  if (!biter.length) return [];
  // 25–28 spillere i én liste får to kolonner med litt mindre skrift, så ikke bare noen få står alene i en tredje.
  if (tabeller.length === 1 && tabeller[0].smal && tabeller[0].rader.length > 2 * FLEST && tabeller[0].rader.length <= 28) {
    const [t] = tabeller, halv = Math.ceil(t.rader.length / 2), deler = [t.rader.slice(0, halv), t.rader.slice(halv)].map((rader, i) => ({ ...t, fortsetter: i > 0, rader }));
    return [{ skala: Math.floor(100 * PLASS / hoyde(deler[0])) / 100, kolonner: deler.map(x => [x]) }];
  }
  const maater = [[1, 3], ...(tabeller.every(t => t.smal) ? [[1, 4]] : []), [0.9, 3], [0.77, 3]];
  for (const [skala, kol] of maater) { const s = pakk(biter, kol, PLASS / skala); if (s.length === 1) return [{ skala, kolonner: s[0] }]; }
  return pakk(biter, 3, PLASS).map(kolonner => ({ skala: 1, kolonner }));
}

// ---------- Resultatene ----------
const VEKT = { vinner: 2.1, topp: 1.3 };
export const vekt = x => VEKT[x.kl === 'vinner' ? 'vinner' : x.kl ? 'topp' : ''] ?? 1;
/** Hvordan de tre beste i Americano skal se ut. Er det likt på topp, er begge vinnere. Har ingen fått poeng, er det ingen vinner. */
export const pallen = liste => liste.map(x => ({ ...x, kl: !liste.some(y => y.poeng) ? '' : { 1: 'vinner', 2: 'solv', 3: 'bronse' }[x.plass] ?? '' }));
/** De som vises når Americano er ferdig: plass 1 til 5. Deler flere femteplassen, er alle med. */
export const femBeste = liste => liste.filter(x => x.plass <= 5);
/**
 * Alle spillerne på én skjerm, med så stor skrift som mulig. lister er [[rad]], og hver liste deles i så mange kolonner som trengs.
 * plass er høyden og bredde er bredden de har til sammen, og em er hvor bred en rad i hver liste er, i skriftstørrelser.
 * storst er den største høyden på en linje og den største skriften.
 * Svaret er { rad: høyden på en linje, skrift, kolonner: [[[rad]]] }.
 */
export function fordelResultat(lister, plass, bredde, em, storst = { rad: 4, skrift: 2.5 }) {
  const hoyde = k => k.reduce((t, x) => t + vekt(x), 0), del = (liste, maks) => {
    const ut = [[]];
    for (const x of liste) {
      if (ut.at(-1).length && hoyde(ut.at(-1)) + vekt(x) > maks + 0.01) ut.push([]);
      ut.at(-1).push(x);
    }
    return ut;
  };
  let best = null;
  for (let maks = 4; maks <= Math.max(4, ...lister.map(hoyde)) + 1; maks++) {
    const kolonner = lister.map(l => del(l, maks)), alle = kolonner.flat(), rad = Math.min(storst.rad, plass / Math.max(...alle.map(hoyde)));
    const skrift = Math.min(storst.skrift, rad * 0.62, (bredde / alle.length - 2.2) / Math.max(...em));
    if (!best || skrift > best.skrift + 0.01 || (skrift > best.skrift - 0.01 && alle.length < best.kolonner.flat().length)) best = { rad, skrift, kolonner };
  }
  return best;
}

/** 'Slutt 20.00'. Tom når treningen er en annen dag. */
export function sluttid(okt, naa) {
  const [a, m, d] = okt.dato.split('-').map(Number);
  return naa.getFullYear() === a && naa.getMonth() === m - 1 && naa.getDate() === d ? `Slutt ${okt.til.replace(':', '.')}` : '';
}
