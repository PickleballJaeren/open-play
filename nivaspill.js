// Ren logikk for Nivåspill: banefordeling, opprykk og nedrykk, plassering og rating.
// Reglene og ratingformelen er de samme som i Konkurranse i PB Americano.
import { alle, erFerdig, res, byttSpillere } from './runde.js';

export const START = 1000;
/** Ratingen til en spiller. Har han ikke spilt Nivåspill før, gjelder startnivået. */
export const ratingTil = s => s?.rating ?? s?.startrating ?? START;

// Alle spiller med alle. På en bane med fem hviler én i hver kamp.
const FIRE = [[0, 1, 2, 3], [0, 2, 1, 3], [0, 3, 1, 2]];
const FEM = [[0, 1, 2, 3, 4], [0, 2, 1, 4, 3], [0, 3, 2, 4, 1], [0, 4, 1, 3, 2], [1, 2, 3, 4, 0]];

/** Poengsummen i kampene på en bane med fem. Fem kamper tar da omtrent like lang tid som tre på de andre banene. */
export const poengMedFem = poeng => Math.round(poeng * 3 / 5);

/** Kampene på en bane. Med fem spillere er det fem kamper, så hver kamp er kortere. */
function kamperPa(bane, ider, poeng) {
  const fem = ider.length === 5;
  return (fem ? FEM : FIRE).map(([w, x, y, z, h], i) => ({
    bane, nr: i + 1, a: [ider[w], ider[x]], b: [ider[y], ider[z]],
    ...(fem ? { hviler: ider[h] } : {}), poeng: fem ? poengMedFem(poeng) : poeng,
  }));
}

/** Baner spilleren kan flyttes til: fra en bane med fem, eller utenfra, til en med fire. Har noen gått, kan banen ha tre. */
export function flyttbare(runde, id) {
  const baner = banerI(runde), fra = baner.find(b => b.ider.includes(id));
  return fra && fra.ider.length < 5 ? [] : baner.filter(b => b !== fra && [3, 4].includes(b.ider.length)).map(b => b.bane);
}
/** Flytter én spiller. Begge banene får nytt kampoppsett, så kampene der må spilles på nytt. */
export function flyttSpiller(runde, id, bane) {
  const kamper = banerI(runde).flatMap(b => {
    if (b.bane === bane) return kamperPa(bane, [...b.ider, id], runde.poeng);
    return b.ider.includes(id) ? kamperPa(b.bane, b.ider.filter(x => x !== id), runde.poeng) : b.kamper;
  });
  return { ...runde, kamper, hviler: runde.hviler.filter(x => x !== id) };
}

/** To bytter plass. Har noen gått fra en av banene, får den nytt kampoppsett, så ingen må spille mot en som er borte. */
export function byttPlass(runde, x, y) {
  const til = byttSpillere(runde, x, y), b = id => (id === x ? y : id === y ? x : id);
  return {
    ...til,
    kamper: banerI(runde).flatMap(({ bane, ider, kamper }) => {
      if (!ider.includes(x) && !ider.includes(y)) return kamper;
      if (!kamper.some(k => k.ute?.length)) return til.kamper.filter(k => k.bane === bane);
      return ider.length < 4 ? kamper : kamperPa(bane, ider.map(b), runde.poeng);
    }),
  };
}

/** Banene i en runde, øverst først: [{ bane, ider, kamper }] */
export function banerI(runde) {
  const nr = [...new Set(runde.kamper.map(k => k.bane))].sort((a, b) => a - b);
  return nr.map(bane => {
    const kamper = runde.kamper.filter(k => k.bane === bane);
    const ute = new Set(kamper.flatMap(k => k.ute ?? []));
    return { bane, kamper, ider: [...new Set(kamper.flatMap(k => [...k.a, ...k.b]))].filter(id => !ute.has(id)) };
  });
}

/** Rekkefølgen på en bane: andel seire, så poengforskjell, så rating. rating er en funksjon av id. */
export function rangering(runde, { ider, kamper }, rating = () => START) {
  const s = new Map(ider.map(id => [id, { id, seire: 0, kamper: 0, diff: 0, poeng: 0 }]));
  for (const k of kamper) {
    const x = res(runde, k);
    if (!x || x.strok) continue;
    const game = (x.games ?? []).reduce((sum, g) => sum + g.a - g.b, 0);
    for (const [lag, tegn] of [['a', 1], ['b', -1]]) for (const id of k[lag]) {
      const t = s.get(id), d = tegn * (x.a - x.b);
      if (!t) continue;   // har gått fra banen
      t.kamper++;
      if (d > 0) t.seire++;
      t.diff += d;
      t.poeng += tegn * game;
    }
  }
  // Per kamp, så det blir rettferdig når noen har spilt færre kamper enn de andre.
  const per = (t, felt) => (t.kamper ? t[felt] / t.kamper : 0);
  return [...s.values()].sort((a, b) => per(b, 'seire') - per(a, 'seire') || per(b, 'diff') - per(a, 'diff')
    || per(b, 'poeng') - per(a, 'poeng') || rating(b.id) - rating(a.id) || (a.id < b.id ? -1 : 1));
}

/** Rekkefølgen etter opprykk og nedrykk, øverst først. Vinneren går en bane opp, den siste en bane ned. */
function stige(runde, rating) {
  const baner = banerI(runde).map(b => rangering(runde, b, rating).map(x => x.id)), n = baner.length;
  const ny = baner.map(() => ({ blir: [], ned: [], opp: [] }));
  baner.forEach((ider, i) => ider.forEach((id, plass) => {
    if (plass === 0 && i > 0) ny[i - 1].opp.push(id);
    else if (plass === ider.length - 1 && i < n - 1) ny[i + 1].ned.push(id);
    else ny[i].blir.push(id);
  }));
  // De som akkurat har byttet bane, ligger i midten. Må noen flyttes fordi antallet
  // spillere har endret seg, blir det den beste eller den siste av dem som ble stående.
  return ny.flatMap(({ blir, ned, opp }) => [...blir.slice(0, 1), ...ned, ...opp, ...blir.slice(1)]);
}

/**
 * Hvor mange spillere det blir på hver bane, øverst først: [4, 4, 5]. Er det flere enn fem per bane, venter resten.
 * Banene beholder størrelsen fra forrige runde når antallet er det samme. Ellers får de nederste banene fem.
 */
export function banestorrelser(spillere, baner, forrige) {
  const antall = Math.min(baner, Math.floor(spillere / 4)), plass = Math.min(spillere, antall * 5);
  const gamle = forrige ? banerI(forrige).map(b => b.ider.length) : [];
  if (antall && gamle.length === antall && gamle.reduce((s, x) => s + x, 0) === plass) return gamle;
  return Array.from({ length: antall }, (_, i) => (i >= antall * 5 - plass ? 5 : 4));
}

/** Kan en kamp ende uavgjort på en bane med fire eller fem? Gir summene det gjelder, og de nærmeste valgene som unngår det. */
export function uavgjort(poeng, storrelser) {
  const summer = p => [...new Set(storrelser.map(s => (s === 5 ? poengMedFem(p) : p)))], like = p => summer(p).filter(x => x % 2 === 0);
  const naermest = steg => { for (let p = poeng + steg; p >= 5 && p <= 50; p += steg) if (!like(p).length) return p; return null; };
  return { summer: like(poeng), velg: like(poeng).length ? [naermest(-1), naermest(1)].filter(Boolean) : [] };
}

/**
 * Setter opp neste runde. pameldte er [{ id }], runder er de som er spilt, baner er banenumrene.
 * Runde 1 går etter rating. Er det flere enn fem per bane, venter de nederste, og kommer inn igjen runden etter.
 */
export function nesteNiva(pameldte, runder, baner, { poeng, format = 'poeng', rating = () => START, tilfeldig = Math.random }) {
  const med = new Set(pameldte.map(p => p.id)), n = med.size, forrige = runder.at(-1);
  const antall = Math.min(baner.length, Math.floor(n / 4));
  if (!antall) return null;
  const etterRating = ider => ider.map(id => [id, tilfeldig()]).sort((a, b) => rating(b[0]) - rating(a[0]) || a[1] - b[1]).map(x => x[0]);

  let rekke, venter = [];
  const forMange = Math.max(0, n - antall * 5);
  if (!forrige) {
    rekke = etterRating([...med]);
    if (forMange) venter = rekke.splice(-forMange);
  } else {
    rekke = stige(forrige, rating).filter(id => med.has(id));
    // De som ventet kommer inn nederst, og så de som er nye.
    const inn = forrige.hviler.filter(id => med.has(id));
    const nye = etterRating([...med].filter(id => !rekke.includes(id) && !inn.includes(id)));
    const fra = Math.min(forMange, rekke.length);
    if (fra) venter = rekke.splice(-fra);
    rekke.push(...inn, ...nye);
    if (forMange > fra) venter.push(...rekke.splice(-(forMange - fra)));
  }

  const storrelser = banestorrelser(n, baner.length, forrige);
  const nummer = [...baner].sort((a, b) => a - b);
  const kamper = storrelser.flatMap((s, i) => kamperPa(nummer[i], rekke.splice(0, s), poeng));
  return { sone: 'niva', nr: (forrige?.nr ?? 0) + 1, poeng, format, kamper, hviler: venter, resultat: {}, sist: null };
}

/** Hvor hver spiller går: { id: { til: banenummer eller null, vei: 'opp' | 'ned' | 'blir' | 'venter' } } */
export function flytting(runde, neste) {
  const plass = r => new Map(banerI(r).flatMap(b => b.ider.map(id => [id, b.bane])));
  const fra = plass(runde), til = plass(neste);
  return Object.fromEntries(alle(neste).map(id => {
    const f = fra.get(id), t = til.get(id) ?? null;
    return [id, { til: t, vei: t === null ? 'venter' : f === undefined || t === f ? 'blir' : t < f ? 'opp' : 'ned' }];
  }));
}

// ---------- Rating ----------

const K = 20;

/** Ny rating etter alle kampene, regnet kamp for kamp i rekkefølge. Strøkne kamper teller ikke. */
export function nyRating(runder, rating) {
  const r = new Map(runder.flatMap(alle).map(id => [id, rating(id)]));
  for (const runde of runder) for (const { kamper } of banerI(runde)) for (const k of kamper) {
    const x = res(runde, k);
    if (!x || x.strok) continue;
    const snitt = lag => (r.get(lag[0]) + r.get(lag[1])) / 2;
    const ventet = 1 / (1 + 10 ** ((snitt(k.b) - snitt(k.a)) / 400));
    const fikk = x.a > x.b ? 1 : x.a < x.b ? 0 : 0.5;
    const a = Math.round(K * (fikk - ventet)), b = Math.round(K * (ventet - fikk));
    k.a.forEach(id => r.set(id, r.get(id) + a));
    k.b.forEach(id => r.set(id, r.get(id) + b));
  }
  return r;
}

/**
 * Kveldens resultat: [{ id, plass, fra, til, kamper }]. Plasseringen er etter banene i den siste
 * runden som ble helt ferdig. De som ikke var på en bane da, kommer etter. Bare de som har spilt er med.
 * kamper: [{ med, mot, for, imot }] sett fra spilleren, til profilen.
 */
export function sluttresultat(runder, rating) {
  const spilt = new Map();
  for (const r of runder) for (const k of r.kamper) {
    const x = res(r, k);
    if (!x || x.strok) continue;
    for (const [mitt, deres] of [['a', 'b'], ['b', 'a']]) for (const id of k[mitt]) {
      if (!spilt.has(id)) spilt.set(id, []);
      spilt.get(id).push({ med: k[mitt].find(y => y !== id), mot: k[deres], for: x[mitt], imot: x[deres] });
    }
  }
  const siste = runder.findLast(erFerdig) ?? runder.at(-1), til = nyRating(runder, rating);
  const pa = banerI(siste).flatMap(b => rangering(siste, b, rating).map(x => x.id)).filter(id => spilt.has(id));
  const andel = id => spilt.get(id).filter(k => k.for > k.imot).length / spilt.get(id).length;
  const resten = [...spilt.keys()].filter(id => !pa.includes(id)).sort((a, b) => andel(b) - andel(a) || til.get(b) - til.get(a));
  return [...pa, ...resten].map((id, i) => ({ id, plass: i + 1, fra: rating(id), til: Math.max(1, til.get(id)), kamper: spilt.get(id) }));
}
