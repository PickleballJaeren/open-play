// Ren logikk for Nivåspill: banefordeling, opprykk og nedrykk, plassering og rating.
// Reglene og ratingformelen er de samme som i Konkurranse i PB Americano.
import { brukerfeil } from './feil.js';
import { alle, erFerdig, res, nokkel, kampsum } from './runde.js';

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

// ---------- Endre banene mens runden pågår ----------
// Kamper med resultat blir alltid stående. Kampene uten resultat på banen lages på nytt, så de passer til dem som er der nå.

const spilt = (runde, k) => { const x = res(runde, k); return !!x && !x.strok; };
/** Hvor mange kamper på banen som mangler resultat. Strøkne regnes med, for de kan spilles hvis det kommer en fjerde. */
export const gjenstar = (runde, bane) => runde.kamper.filter(k => k.bane === bane && !spilt(runde, k)).length;
/** Banene det fortsatt står noen på. En bane kan være tømt midt i runden, men kampene som er spilt der, teller. */
export const baneneNaa = runde => banerI(runde).filter(b => b.ider.length);

const alleFem = [0, 1, 2, 3, 4].flatMap(h => { const [w, x, y, z] = [0, 1, 2, 3, 4].filter(i => i !== h); return [[w, x, y, z, h], [w, y, x, z, h], [w, z, x, y, h]]; });

/** Velger n kamper så alle får spille omtrent like mye, og med så få like makkere som mulig. */
function velgKamper(ider, for_, n) {
  const kan = ider.length === 5 ? alleFem : FIRE, antall = ider.map(() => 0), par = {}, mot = {}, nr = id => ider.indexOf(id);
  const legg = ([w, x, y, z], d) => {
    for (const i of [w, x, y, z]) if (i >= 0) antall[i] += d;
    for (const [i, j] of [[w, x], [y, z]]) if (i >= 0 && j >= 0) { const k = i < j ? i * 5 + j : j * 5 + i; par[k] = (par[k] ?? 0) + d; }
    for (const i of [w, x]) for (const j of [y, z]) if (i >= 0 && j >= 0) { const k = i < j ? i * 5 + j : j * 5 + i; mot[k] = (mot[k] ?? 0) + d; }
  };
  for (const k of for_) legg([...k.a, ...k.b].map(nr), 1);
  const kvadrat = o => Object.values(o).reduce((s, v) => s + v * v, 0);
  let best = Infinity, svar = [];
  const sok = (fra, valgt) => {
    if (valgt.length === n) {
      const kost = kvadrat(antall) * 1000 + kvadrat(par) * 10 + kvadrat(mot);
      if (kost < best) { best = kost; svar = [...valgt]; }
      return;
    }
    for (let i = fra; i < kan.length; i++) { legg(kan[i], 1); sok(i, [...valgt, kan[i]]); legg(kan[i], -1); }
  };
  sok(0, []);
  return svar;
}

/** Kampene som skal spilles på banen herfra. gamle er kampene der fra før. Tiden som er igjen, blir omtrent den samme. */
function restenAvKampene(runde, bane, ider, gamle) {
  const ferdige = gamle.filter(k => spilt(runde, k)), apne = gamle.length - ferdige.length, b3 = runde.format === 'best3', fem = ider.length === 5;
  const full = fem ? 5 : 3, sum = fem ? poengMedFem(runde.poeng) : runde.poeng;
  let n;
  if (!gamle.length) {
    // En ny bane får ikke flere kamper enn de andre har igjen, så runden ikke varer lenger.
    const igjen = banerI(runde).map(b => b.kamper.filter(k => !res(runde, k)).reduce((s, k) => s + (b3 ? 1 : k.poeng), 0));
    n = Math.max(1, Math.min(full, Math.round(Math.max(0, ...igjen) / (b3 ? 1 : sum))));
  } else if (b3) n = Math.min(apne, full);
  else n = Math.max(1, Math.min(full, Math.round((runde.poeng * 3 - ferdige.reduce((s, k) => s + k.poeng, 0)) / sum)));
  if (n === full) return kamperPa(bane, ider, runde.poeng);
  const fra = Math.max(0, ...gamle.map(k => k.nr));
  return velgKamper(ider, ferdige, n).map(([w, x, y, z, h], i) => ({ bane, nr: fra + i + 1, a: [ider[w], ider[x]], b: [ider[y], ider[z]], ...(fem ? { hviler: ider[h] } : {}), poeng: sum }));
}

const medUte = (kamper, ider) => {
  const ute = [...new Set(kamper.flatMap(k => [...k.a, ...k.b]))].filter(id => !ider.includes(id));
  return kamper.map(({ ute: _, ...k }) => ({ ...k, ...(ute.length ? { ute } : {}) }));
};

/**
 * Setter hvem som står på banene fra nå av: medlemmer er { bane: [id] } for banene som endres.
 * stryk er en bane som ikke skal spille mer. De som blir igjen der, beholder plassen sin til neste runde.
 */
export function settBaner(runde, medlemmer, { hviler = runde.hviler, stryk = null } = {}) {
  const for_ = new Map(banerI(runde).map(b => [b.bane, b])), kamper = [], resultat = {}, urort = new Set();
  for (const bane of [...new Set([...for_.keys(), ...Object.keys(medlemmer).map(Number)])].sort((a, b) => a - b)) {
    const { kamper: gamle = [], ider: var_ = [] } = for_.get(bane) ?? {}, ider = medlemmer[bane];
    const samme = ider && ider.length === var_.length && ider.every(id => var_.includes(id));
    if (!ider || (samme && bane !== stryk)) { kamper.push(...gamle); urort.add(bane); continue; }
    const ferdige = gamle.filter(k => spilt(runde, k)), apne = gamle.filter(k => !spilt(runde, k)), nye = ider.filter(id => !var_.includes(id));
    if (gamle.length && !apne.length && nye.length) throw brukerfeil(`Bane ${bane} er ferdig med kampene sine. Velg en annen bane.`);
    if (ider.length < 4 && nye.length) throw brukerfeil(`Bane ${bane} har for få spillere, og er ikke med mer i denne runden.`);
    if (ider.length < 4 || bane === stryk) {
      // De som er igjen, må ha en kamp på banen for å beholde plassen.
      const beholdes = ider.length ? gamle : ferdige;
      kamper.push(...medUte(beholdes, ider));
      for (const k of beholdes) if (!spilt(runde, k)) resultat[nokkel(k)] = { strok: true };
      continue;
    }
    const merker = felt => apne.flatMap(k => k[felt] ?? []);
    const ny = [...new Set([...merker('ny'), ...nye])].filter(id => ider.includes(id)), gikk = [...new Set([...merker('gikk'), ...var_.filter(id => !ider.includes(id))])].filter(id => !ider.includes(id));
    const resten = gamle.length && !apne.length ? [] : restenAvKampene(runde, bane, ider, gamle).map(k => ({ ...k, ...(ny.length ? { ny } : {}), ...(gikk.length ? { gikk } : {}) }));
    kamper.push(...medUte([...ferdige, ...resten], ider));
  }
  // Nøkkelen kan være brukt på nytt, så et resultat følger bare med når kampen er den samme.
  for (const k of kamper) {
    const gml = runde.kamper.find(x => nokkel(x) === nokkel(k));
    if (!resultat[nokkel(k)] && gml && res(runde, gml) && gml.a.join() === k.a.join() && gml.b.join() === k.b.join() && (spilt(runde, gml) || urort.has(k.bane))) resultat[nokkel(k)] = res(runde, gml);
  }
  return { ...runde, kamper, hviler, resultat };
}

/** Baner spilleren kan flyttes til: fra en bane med fem, eller utenfra, til en med plass og kamper igjen. */
export function flyttbare(runde, id) {
  const baner = baneneNaa(runde), fra = baner.find(b => b.ider.includes(id));
  return fra && fra.ider.length < 5 ? [] : baner.filter(b => b !== fra && [3, 4].includes(b.ider.length) && gjenstar(runde, b.bane)).map(b => b.bane);
}
const uten = (runde, id) => { const b = baneneNaa(runde).find(x => x.ider.includes(id)); return b ? { [b.bane]: b.ider.filter(x => x !== id) } : {}; };
export function flyttSpiller(runde, id, bane) {
  return settBaner(runde, { ...uten(runde, id), [bane]: [...(banerI(runde).find(b => b.bane === bane)?.ider ?? []), id] }, { hviler: runde.hviler.filter(x => x !== id) });
}
/** To bytter plass. Står de på samme bane, er det ingenting å endre. */
export function byttPlass(runde, x, y) {
  const b = id => (id === x ? y : id === y ? x : id), baner = baneneNaa(runde).filter(k => k.ider.includes(x) !== k.ider.includes(y));
  return baner.length ? settBaner(runde, Object.fromEntries(baner.map(k => [k.bane, k.ider.map(b)])), { hviler: runde.hviler.map(b) }) : runde;
}
/** inn tar plassen til ut. Kommer inn fra en bane med fem, spiller de fire andre der videre. */
export function byttInn(runde, ut, inn) {
  const b = baneneNaa(runde).find(x => x.ider.includes(ut));
  return settBaner(runde, { ...uten(runde, inn), [b.bane]: b.ider.map(id => (id === ut ? inn : id)) }, { hviler: runde.hviler.filter(id => id !== inn) });
}

/** De som skal flyttes når en bane stoppes, den beste først, og banene de kan gå til. ut er den som eventuelt går. */
export function flytteliste(runde, bane, ut, rating) {
  const b = banerI(runde).find(x => x.bane === bane), nr = baneneNaa(runde).map(x => x.bane), avstand = x => Math.abs(nr.indexOf(x) - nr.indexOf(bane));
  const spillere = rangering(runde, b, rating).map(x => x.id).filter(id => id !== ut);
  const baner = baneneNaa(runde).filter(x => x.bane !== bane && [3, 4].includes(x.ider.length) && gjenstar(runde, x.bane)).map(x => x.bane);
  const naermest = [...baner].sort((x, y) => avstand(x) - avstand(y) || x - y).slice(0, spillere.length).sort((x, y) => x - y);
  return { spillere, baner, valg: Object.fromEntries(spillere.map((id, i) => [id, naermest[i] ?? null])) };
}
/** Stopper banen og flytter spillerne dit valg sier: { id: bane, eller null for å vente til neste runde }. */
export function flyttAlle(runde, bane, valg) {
  const til = { [bane]: Object.keys(valg).filter(id => !valg[id]) };
  for (const [id, b] of Object.entries(valg)) if (b) til[b] = [...(til[b] ?? banerI(runde).find(x => x.bane === b).ider), id];
  return settBaner(runde, til, { stryk: bane });
}

/**
 * Setter inn dem som venter og dem som er nye, der det er plass: først på ledige baner, så der de er tre eller fire.
 * Gir { runde, inn: { id: bane } }. De det ikke er plass til, blir med fra neste runde.
 */
export function settInn(runde, nye, ledige = []) {
  const paa = new Set(baneneNaa(runde).flatMap(b => b.ider)), inn = {}, fri = [...ledige];
  let ko = [...new Set([...runde.hviler, ...nye])].filter(id => !paa.has(id)), r = runde;
  const ta = (n, bane) => {
    const ut = ko.slice(0, n);
    ko = ko.slice(n);
    ut.forEach(id => { inn[id] = bane; });
    r = settBaner(r, { [bane]: [...(baneneNaa(r).find(b => b.bane === bane)?.ider ?? []), ...ut] }, { hviler: r.hviler.filter(id => !ut.includes(id)) });
  };
  while (fri.length && ko.length >= 4) ta(ko.length === 5 ? 5 : 4, fri.shift());
  while (ko.length) {
    const kan = baneneNaa(r).filter(b => [3, 4].includes(b.ider.length) && gjenstar(r, b.bane)).sort((a, b) => a.ider.length - b.ider.length || b.bane - a.bane)[0];
    if (!kan) break;
    ta(1, kan.bane);
  }
  return { runde: r, inn };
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

/** Rekkefølgen på en bane: andel seire, så poengforskjell etter hvor lang kampen var, så rating. rating er en funksjon av id. */
export function rangering(runde, { ider, kamper }, rating = () => START) {
  const s = new Map(ider.map(id => [id, { id, seire: 0, kamper: 0, diff: 0, andel: 0, poeng: 0 }]));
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
      t.andel += runde.format === 'best3' ? d : d / kampsum(runde, k);   // kampene kan være ulikt lange
      t.poeng += tegn * game;
    }
  }
  // Per kamp, så det blir rettferdig når noen har spilt færre kamper enn de andre.
  const per = (t, felt) => (t.kamper ? t[felt] / t.kamper : 0);
  return [...s.values()].sort((a, b) => per(b, 'seire') - per(a, 'seire') || per(b, 'andel') - per(a, 'andel')
    || per(b, 'poeng') - per(a, 'poeng') || rating(b.id) - rating(a.id) || (a.id < b.id ? -1 : 1));
}

/** Rekkefølgen etter opprykk og nedrykk, øverst først. Vinneren går en bane opp, den siste en bane ned. */
function stige(runde, rating) {
  const baner = baneneNaa(runde).map(b => rangering(runde, b, rating).map(x => x.id)), n = baner.length;
  const ny = baner.map(() => ({ blir: [], ned: [], opp: [] }));
  baner.forEach((ider, i) => ider.forEach((id, plass) => {
    // Står det bare én eller to igjen, har de ingen å måle seg mot, og blir.
    if (ider.length < 3) ny[i].blir.push(id);
    else if (plass === 0 && i > 0) ny[i - 1].opp.push(id);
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
  const gamle = forrige ? baneneNaa(forrige).map(b => b.ider.length) : [];
  if (antall && gamle.length === antall && gamle.every(x => x >= 4) && gamle.reduce((s, x) => s + x, 0) === plass) return gamle;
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
