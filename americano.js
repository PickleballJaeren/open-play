// Ren logikk for Sosial Americano: trekking av runder og stilling. Ingen DOM og ingen database.
//
// Hvordan en runde ser ut, står i runde.js.
import { erFerdig, alle, minKamp, fylt } from './runde.js';

/** Hvile og strøkne kamper gir halvparten av poengene i en kamp, rundet opp. */
export const hvilepoeng = r => Math.ceil(r.poeng / 2);

// ---------- Trekking ----------

const FIRE = [[0, 1, 2, 3], [0, 2, 1, 3], [0, 3, 1, 2]];   // alle får hverandre som partner
const nokkel = (x, y) => (x < y ? `${x}|${y}` : `${y}|${x}`);

/** Hvem som har vært på lag, møtt hverandre og hvilt. */
export function historikk(runder, ider) {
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
export function velgHvilere(enheter, antall, h) {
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

const JEVNT = 12;
/** Styrken til hver spiller i forhold til de andre, eller null når ingen har noe tall. De uten tall regnes som midt på nivået. */
function styrker(pameldte) {
  const v = pameldte.map(p => p.styrke).filter(Number.isFinite);
  if (v.length < 2) return null;
  const midt = v.reduce((s, x) => s + x, 0) / v.length, spredning = Math.sqrt(v.reduce((s, x) => s + (x - midt) ** 2, 0) / v.length);
  // Er alle omtrent like gode, er det ingenting å jevne ut.
  return new Map(pameldte.map(p => [p.id, Number.isFinite(p.styrke) ? (p.styrke - midt) / Math.max(spredning, 10) : 0]));
}

/** Setter sammen par og kamper med så få gjentak som mulig. plasser: ett element per spiller, to og to er partnere. */
function settSammen(par, losse, h, tilfeldig, styrke = null) {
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
    // I Nivå Americano skal lagene være omtrent like sterke. Ny makker veier fortsatt tyngst.
    if (styrke) s += JEVNT * (([x, y].map(q => q.s.reduce((t, id) => t + styrke.get(id), 0)).reduce((a, b) => a - b)) / 2) ** 2;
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

export function bland(liste, tilfeldig) {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(tilfeldig() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Trekker neste runde. pameldte er ryddet liste fra ryddPameldte (bare sosial), runder er de som er spilt,
 * baner er banenumrene. Har spillerne styrke (Nivå Americano), blir lagene så jevne som mulig. Gir null når det ikke finnes nok spillere eller baner til en eneste kamp.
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
  for (const [a, b] of settSammen(spiller.filter(e => e.length === 2), losse, h, tilfeldig, styrker(pameldte))) kamper.push({ bane: resten.pop(), a, b });
  return {
    sone: 'sosial', ball: true, nr: (sisteRunde?.nr ?? 0) + 1, poeng,
    kamper: kamper.sort((a, b) => a.bane - b.bane), hviler: hviler.flat(), resultat: {}, sist: null,
  };
}

// ---------- Stilling ----------

/** [{ id, poeng, kamper, plass }] med flest poeng først. Lik poengsum gir delt plass. */
export function stilling(runder) {
  const s = new Map();
  const gi = (id, poeng, spilt) => {
    const x = s.get(id) ?? { id, poeng: 0, kamper: 0 };
    s.set(id, { id, poeng: x.poeng + poeng, kamper: x.kamper + spilt });
  };
  for (const r of runder) {
    for (const k of r.kamper) {
      const res = fylt(r, k);
      for (const lag of ['a', 'b']) for (const id of k[lag]) gi(id, !res ? 0 : res.strok ? hvilepoeng(r) : res[lag], res && !res.strok ? 1 : 0);
    }
    // Hvilepoengene kommer når runden er ferdig, så ingen ligger foran midt i en runde.
    for (const id of r.hviler) gi(id, erFerdig(r) ? hvilepoeng(r) : 0, 0);
  }
  const liste = [...s.values()].sort((a, b) => b.poeng - a.poeng);
  liste.forEach((x, i) => { x.plass = i && liste[i - 1].poeng === x.poeng ? liste[i - 1].plass : i + 1; });
  return liste;
}
