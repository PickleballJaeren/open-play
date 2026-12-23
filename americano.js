// Ren logikk for Sosial Americano: trekking av runder, poeng og stilling. Ingen DOM og ingen database.
//
// En runde: { sone: 'sosial', nr, poeng, kamper, hviler, resultat, sist }
//   poeng     summen i hver kamp, for eksempel 15
//   kamper    [{ bane, a: [id, id], b: [id, id] }]
//   hviler    [id]
//   resultat  { '4': { a: 9, b: 6 } } eller { '4': { strok: true } }, med banenummeret som nøkkel
//   sist      banen som ble ført sist (brukes av databasereglene)
import { brukerfeil } from './feil.js';

export const erFerdig = r => r.kamper.every(k => r.resultat[k.bane]);
export const alle = r => [...r.kamper.flatMap(k => [...k.a, ...k.b]), ...r.hviler];
export const minKamp = (r, id) => r?.kamper.find(k => k.a.includes(id) || k.b.includes(id));
/** Hvile og strøkne kamper gir halvparten av poengene i en kamp, rundet opp. */
export const hvilepoeng = r => Math.ceil(r.poeng / 2);

// ---------- Trekking ----------

const FIRE = [[0, 1, 2, 3], [0, 2, 1, 3], [0, 3, 1, 2]];   // alle får hverandre som partner
const nokkel = (x, y) => (x < y ? `${x}|${y}` : `${y}|${x}`);

function historikk(runder, ider) {
  const partner = new Map(), mot = new Map(), hvilt = new Map(), sist = new Map(), grupper = new Map();
  const pluss = (kart, k) => kart.set(k, (kart.get(k) ?? 0) + 1);
  // Den som kommer sent, starter på snittet av de andre. Ellers måtte han hvile med en gang.
  const inn = id => {
    if (hvilt.has(id)) return;
    hvilt.set(id, hvilt.size ? [...hvilt.values()].reduce((s, x) => s + x, 0) / hvilt.size : 0);
  };
  for (const r of runder) {
    const nye = alle(r).filter(id => !hvilt.has(id));
    if (hvilt.size) nye.forEach(inn); else nye.forEach(id => hvilt.set(id, 0));
    for (const { a, b } of r.kamper) {
      pluss(partner, nokkel(...a));
      pluss(partner, nokkel(...b));
      for (const x of a) for (const y of b) pluss(mot, nokkel(x, y));
      grupper.set([...a, ...b].sort().join('|'), (grupper.get([...a, ...b].sort().join('|')) ?? 0) + 1);
    }
    for (const id of r.hviler) { pluss(hvilt, id); sist.set(id, r.nr); }
  }
  ider.forEach(inn);
  return { partner, mot, hvilt, sist, grupper };
}

/** Hvem som hviler: de som har hvilt minst, og så de det er lengst siden. Par og grupper hviler samlet. */
function velgHvilere(enheter, antall, h) {
  let beste = new Map([[0, { kost: 0, ut: [] }]]);
  for (const e of enheter) {
    const kost = e.reduce((s, id) => s + h.hvilt.get(id) * 1000 + (h.sist.get(id) ?? 0), 0);
    const neste = new Map(beste);
    for (const [sum, v] of beste) {
      const ny = sum + e.length;
      if (ny <= antall && !(neste.get(ny)?.kost <= v.kost + kost)) neste.set(ny, { kost: v.kost + kost, ut: [...v.ut, e] });
    }
    beste = neste;
  }
  return beste.get(antall)?.ut ?? null;
}

/** Setter sammen par og kamper med så få gjentak som mulig. plasser: ett element per spiller, to og to er partnere. */
function settSammen(par, losse, h, tilfeldig) {
  const heltall = n => Math.floor(tilfeldig() * n);
  const p = par.map(x => ({ s: [...x], fast: true }));
  for (let i = 0; i < losse.length; i += 2) p.push({ s: [losse[i], losse[i + 1]], fast: false });
  const kamper = p.length / 2;
  const n = (kart, x, y) => kart.get(nokkel(x, y)) ?? 0;
  const kost = k => {
    const x = p[2 * k], y = p[2 * k + 1];
    let s = 0;
    for (const q of [x, y]) if (!q.fast) s += 30 * n(h.partner, ...q.s) ** 2 + n(h.mot, ...q.s);
    for (const a of x.s) for (const b of y.s) s += 2 * n(h.mot, a, b) ** 2 + n(h.partner, a, b);
    return s;
  };
  let naa = 0;
  for (let k = 0; k < kamper; k++) naa += kost(k);
  let best = naa, svar = p.map(x => [...x.s]);
  const runder = p.length < 2 ? 0 : 12000;
  for (let t = 0; t < runder && best > 0; t++) {
    const i = heltall(p.length), j = heltall(p.length);
    if (i === j) continue;
    const ki = i >> 1, kj = j >> 1, enkelt = !p[i].fast && !p[j].fast && tilfeldig() < 0.7;
    if (!enkelt && ki === kj) continue;
    const for_ = kost(ki) + (kj !== ki ? kost(kj) : 0), a = heltall(2), b = heltall(2);
    const bytt = () => {
      if (enkelt) [p[i].s[a], p[j].s[b]] = [p[j].s[b], p[i].s[a]];
      else [p[i], p[j]] = [p[j], p[i]];
    };
    bytt();
    const diff = kost(ki) + (kj !== ki ? kost(kj) : 0) - for_;
    const varme = 12 * (1 - t / runder) ** 2;
    if (diff <= 0 || tilfeldig() < Math.exp(-diff / (varme + 1e-9))) {
      naa += diff;
      if (naa < best) { best = naa; svar = p.map(x => [...x.s]); }
    } else bytt();
  }
  return Array.from({ length: kamper }, (_, k) => [svar[2 * k], svar[2 * k + 1]]);
}

function bland(liste, tilfeldig) {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(tilfeldig() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Trekker neste runde. pameldte er ryddet liste fra ryddPameldte (bare sosial), runder er de som er spilt,
 * baner er banenumrene. Gir null når det ikke finnes nok spillere eller baner til en eneste kamp.
 */
export function trekkRunde(pameldte, runder, baner, poeng, tilfeldig = Math.random) {
  const ider = pameldte.map(p => p.id), n = ider.length, h = historikk(runder, ider);
  const sett = new Set(), enheter = [];
  for (const p of bland(pameldte, tilfeldig)) {
    if (sett.has(p.id)) continue;
    const e = [p.id, ...(p.med ?? [])];
    e.forEach(id => sett.add(id));
    enheter.push(e.length > 2 ? e.sort() : e);
  }
  let hviler = null;
  for (let b = Math.min(baner.length, Math.floor(n / 4)); b > 0 && !hviler; b--) hviler = velgHvilere(enheter, n - 4 * b, h);
  if (!hviler) return null;

  const spiller = enheter.filter(e => !hviler.includes(e));
  const sisteRunde = runder.at(-1), ledige = new Set(baner), kamper = [];
  for (const g of spiller.filter(e => e.length === 4)) {
    const [w, x, y, z] = FIRE[(h.grupper.get(g.join('|')) ?? 0) % 3].map(i => g[i]);
    const forrige = runder.findLast(r => minKamp(r, g[0]) && g.every(id => minKamp(r, id) === minKamp(r, g[0])));
    kamper.push({ bane: forrige && minKamp(forrige, g[0]).bane, a: [w, x], b: [y, z] });
  }
  // Den faste gruppen beholder banen sin når den fortsatt er i bruk.
  for (const k of kamper) if (ledige.has(k.bane)) ledige.delete(k.bane); else k.bane = null;
  const resten = bland([...ledige], tilfeldig);
  for (const k of kamper) k.bane ??= resten.pop();
  const losse = bland(spiller.filter(e => e.length === 1).flat(), tilfeldig);
  for (const [a, b] of settSammen(spiller.filter(e => e.length === 2), losse, h, tilfeldig)) kamper.push({ bane: resten.pop(), a, b });
  return {
    sone: 'sosial', nr: (sisteRunde?.nr ?? 0) + 1, poeng,
    kamper: kamper.sort((a, b) => a.bane - b.bane), hviler: hviler.flat(), resultat: {}, sist: null,
  };
}

// ---------- Poeng ----------

const likt = (x, y) => (x?.a === y?.a && x?.b === y?.b && !x?.strok === !y?.strok);
const sammeKamp = (x, y) => x && y && x.a.join() === y.a.join() && x.b.join() === y.b.join();
export const resultattekst = r => (r.strok ? 'Strøket' : `${r.a}–${r.b}`);

/**
 * Feltene som skrives når en kamp føres. kamp og forrige er det spilleren så på skjermen.
 * Har noen andre rukket å føre noe annet i mellomtiden, stoppes det i stedet for å overskrive.
 */
export function forKamp(runde, kamp, nytt, forrige) {
  const naa = runde.resultat[kamp.bane];
  if (!sammeKamp(runde.kamper.find(k => k.bane === kamp.bane), kamp)) throw brukerfeil('Admin har byttet om på banen. Gå tilbake og se på nytt.');
  if (naa && !likt(naa, forrige) && !likt(naa, nytt)) throw brukerfeil(`Noen har alt ført ${resultattekst(naa)}. Gå tilbake for å se på nytt.`);
  if (![nytt.a, nytt.b].every(x => Number.isInteger(x) && x >= 0) || nytt.a + nytt.b !== runde.poeng) throw brukerfeil(`Poengene må bli ${runde.poeng} til sammen.`);
  return { resultat: { ...runde.resultat, [kamp.bane]: { a: nytt.a, b: nytt.b } }, sist: String(kamp.bane) };
}

/** Admin avslutter runden: stillinger { bane: { a, b } eller null }. Null stryker kampen. Kamper som alt er ført, beholdes. */
export function avsluttRunde(runde, stillinger) {
  const resultat = { ...runde.resultat };
  for (const k of runde.kamper) {
    if (resultat[k.bane]) continue;
    const s = stillinger[k.bane];
    if (s && (![s.a, s.b].every(x => Number.isInteger(x) && x >= 0) || s.a + s.b > runde.poeng)) {
      throw brukerfeil(`Bane ${k.bane}: fyll inn begge lag, høyst ${runde.poeng} poeng til sammen. La begge stå tomme for å stryke kampen.`);
    }
    resultat[k.bane] = s ? { a: s.a, b: s.b } : { strok: true };
  }
  return { resultat };
}

/** Bytter plass på to spillere i runden. Poengene på baner som endres, må føres på nytt. */
export function byttSpillere(runde, x, y) {
  const b = id => (id === x ? y : id === y ? x : id);
  return { ...runde, kamper: runde.kamper.map(k => ({ ...k, a: k.a.map(b), b: k.b.map(b) })), hviler: runde.hviler.map(b) };
}
/** Feltene som skrives etter ombytting. fra er runden slik admin så den, til er den nye. */
export function lagreBytte(runde, fra, til) {
  if (!runde.kamper.every((k, i) => sammeKamp(k, fra.kamper[i]))) throw brukerfeil('Banene er endret av noen andre. Gå tilbake og prøv igjen.');
  const resultat = { ...runde.resultat };
  til.kamper.forEach((k, i) => { if (!sammeKamp(k, runde.kamper[i])) delete resultat[k.bane]; });
  return { kamper: til.kamper, hviler: til.hviler, resultat };
}

/** [{ id, poeng, kamper, plass }] med flest poeng først. Lik poengsum gir delt plass. */
export function stilling(runder) {
  const s = new Map();
  const gi = (id, poeng, spilt) => {
    const x = s.get(id) ?? { id, poeng: 0, kamper: 0 };
    s.set(id, { id, poeng: x.poeng + poeng, kamper: x.kamper + spilt });
  };
  for (const r of runder) {
    for (const k of r.kamper) {
      const res = r.resultat[k.bane];
      for (const lag of ['a', 'b']) for (const id of k[lag]) gi(id, !res ? 0 : res.strok ? hvilepoeng(r) : res[lag], res && !res.strok ? 1 : 0);
    }
    // Hvilepoengene kommer når runden er ferdig, så ingen ligger foran midt i en runde.
    for (const id of r.hviler) gi(id, erFerdig(r) ? hvilepoeng(r) : 0, 0);
  }
  const liste = [...s.values()].sort((a, b) => b.poeng - a.poeng);
  liste.forEach((x, i) => { x.plass = i && liste[i - 1].poeng === x.poeng ? liste[i - 1].plass : i + 1; });
  return liste;
}
