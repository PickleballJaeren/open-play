// Ren logikk for Dynamisk Americano: faser, nivåtall, kampoppsett, tabell og tempo. Ingen DOM og ingen database.
//
// Det er Sosial Americano der treningen har feltet dynamisk: { faser, poeng, start, juster }
//   faser   antall runder i Blanding, Tilpasning og Finalerunder, for eksempel [3, 3, 3]
//   poeng   summen i hver kamp i de tre fasene, for eksempel [11, 13, 15]
//   start   [{ id, tall }] nivåtall admin har satt før start. De andre begynner på ratingen fra Nivåspill
//   juster  [{ id, tall, nr }] det admin har lagt til eller trukket fra før runde nr, når han flyttet noen før finalerundene
// Hver runde har feltet fase (1, 2 eller 3). Det viser også databasereglene at runden er laget av en app som kan formatet.
//
// Nivåtallet bestemmer banene, og poengene bestemmer vinneren. Nivåtallet lagres ikke, men regnes ut fra rundene hver gang.
// Det gjelder bare denne kvelden, og ratingen i Nivåspill røres aldri.
import { erFerdig, alle, fylt, res } from './runde.js';
import { stilling, historikk, velgHvilere, bland } from './americano.js';

export const FASER = ['Blanding', 'Tilpasning', 'Finalerunder'];
export const DYNAMISK = { faser: [3, 3, 3], poeng: [11, 13, 15] };

// ---------- Fasene ----------
export const antallRunder = d => d.faser.reduce((s, x) => s + x, 0);
/** Hvor mange runder som er spilt når finalerundene begynner. */
export const forFinalen = d => d.faser[0] + d.faser[1];
/** Fasen til en runde: 1, 2 eller 3, eller null når alle rundene er spilt. */
export const faseFor = (d, nr) => (nr <= d.faser[0] ? 1 : nr <= forFinalen(d) ? 2 : nr <= antallRunder(d) ? 3 : null);
/** 'Runde 5 av 9' eller 'Finalerunde 2 av 3' */
export const rundetekst = (d, r) => (r.fase === 3 ? `Finalerunde ${r.nr - forFinalen(d)} av ${d.faser[2]}` : `Runde ${r.nr} av ${antallRunder(d)}`);
/** Tar bort én runde som ikke er startet, i Tilpasning først. Finalerundene røres ikke. Gir null når det ikke går. */
export function kuttRunde(d, nr) {
  const [a, b, c] = d.faser;
  if (b > 1 && a + b > nr) return { ...d, faser: [a, b - 1, c] };
  if (a > 1 && a > nr) return { ...d, faser: [a - 1, b, c] };
  return null;
}
/** Oppsettet uten det som hører til kvelden: startnivåene, flyttingene og runder som ble kuttet. */
export const planDynamisk = d => ({ faser: [d.faser[2], d.faser[2], d.faser[2]], poeng: [...d.poeng] });
/** null når poengene er i orden, ellers en forklaring til admin. */
export const dynamiskFeil = d => (d.poeng.every(p => Number.isInteger(p) && p >= 5 && p <= 50) ? null : 'Poengene per kamp i Dynamisk Americano må være mellom 5 og 50.');

// ---------- Nivåtallet ----------
// Som Elo, men etter andelen av poengene. Da betyr det lite å tape med en svak makker, og mye å gjøre det bedre enn ventet.
const K = 160;

/**
 * Nivåtallet til alle etter rundene: Map id -> tall. rating(id) er tallet de begynner på når admin ikke har satt et annet.
 * ider er spillere som skal være med selv om de ikke har spilt ennå.
 */
export function nivatall(runder, d, rating, ider = []) {
  const satt = new Map((d.start ?? []).map(x => [x.id, x.tall])), t = new Map([...new Set([...runder.flatMap(alle), ...ider])].map(id => [id, satt.get(id) ?? rating(id)]));
  const juster = nr => { for (const x of d.juster ?? []) if (x.nr === nr && t.has(x.id)) t.set(x.id, t.get(x.id) + x.tall); };
  const snitt = lag => (t.get(lag[0]) + t.get(lag[1])) / 2;
  for (const r of runder) {
    juster(r.nr);
    const nye = [];
    for (const k of r.kamper) {
      const x = fylt(r, k);
      if (!x || x.strok || !(x.a + x.b)) continue;
      const endring = K * (x.a / (x.a + x.b) - 1 / (1 + 10 ** ((snitt(k.b) - snitt(k.a)) / 400)));
      nye.push(...k.a.map(id => [id, endring]), ...k.b.map(id => [id, -endring]));
    }
    for (const [id, e] of nye) t.set(id, t.get(id) + e);
  }
  juster((runder.at(-1)?.nr ?? 0) + 1);
  return t;
}

// ---------- Kampoppsettet ----------
const par = (x, y) => (x < y ? `${x}|${y}` : `${y}|${x}`);
/** Hvem som er på lag når de fire er sortert etter styrkegruppe. Runde for runde får alle en makker fra hver av de andre gruppene. */
const MONSTER = [[0, 3, 1, 2], [0, 2, 1, 3]];
const fordel = (g, monster, antall) => Array.from({ length: antall }, (_, b) => monster.map(q => g[q][b])).flat();

/**
 * Setter sammen kampene. plasser er spillerne på banene, fire og fire, der de to første er på lag.
 * kan(i, j) sier om to plasser kan bytte spiller, og ekstra(spiller, bane) er det det koster å stå på banen.
 */
function finnKamper(plasser, h, tall, { kan = () => true, ekstra = () => 0, tilfeldig }) {
  const p = [...plasser], verdier = p.map(id => tall.get(id)), midt = verdier.reduce((s, x) => s + x, 0) / p.length;
  const spredning = Math.max(20, Math.sqrt(verdier.reduce((s, x) => s + (x - midt) ** 2, 0) / p.length)), n = (kart, x, y) => kart.get(par(x, y)) ?? 0;
  const kost = b => {
    const [w, x, y, z] = p.slice(4 * b, 4 * b + 4), makker = n(h.partner, w, x) ** 2 + n(h.partner, y, z) ** 2;
    const mot = [[w, y], [w, z], [x, y], [x, z]].reduce((s, [i, j]) => s + n(h.mot, i, j) ** 2, 0);
    const forskjell = (tall.get(w) + tall.get(x) - tall.get(y) - tall.get(z)) / 2 / spredning;
    // Ny makker veier tyngst, så jevne lag, og så nye motstandere.
    return 40 * makker + 2 * mot + 14 * forskjell ** 2 + ekstra(w, b) + ekstra(x, b) + ekstra(y, b) + ekstra(z, b);
  };
  const baner = p.length / 4, tilf = () => Math.floor(tilfeldig() * p.length);
  let naa = 0;
  for (let b = 0; b < baner; b++) naa += kost(b);
  let best = naa, svar = [...p];
  const steg = 9000;
  for (let t = 0; t < steg; t++) {
    const i = tilf(), j = tilf(), bi = i >> 2, bj = j >> 2;
    if (i === j || !kan(p[i], p[j], i, j)) continue;
    const for_ = kost(bi) + (bi === bj ? 0 : kost(bj));
    [p[i], p[j]] = [p[j], p[i]];
    const diff = kost(bi) + (bi === bj ? 0 : kost(bj)) - for_;
    if (diff <= 0 || tilfeldig() < Math.exp(-diff / (10 * (1 - t / steg) ** 2 + 1e-9))) {
      naa += diff;
      if (naa < best - 1e-9) { best = naa; svar = [...p]; }
    } else [p[i], p[j]] = [p[j], p[i]];
  }
  return Array.from({ length: baner }, (_, b) => ({ a: [svar[4 * b], svar[4 * b + 1]], b: [svar[4 * b + 2], svar[4 * b + 3]] }));
}

/** Banene i de to gruppene i Tilpasning: den øverste får én mer når det ikke går opp. Med to eller tre baner er alle i samme gruppe, ellers møter de samme fire hverandre hele tiden. */
export const halvdeler = baner => (baner < 4 ? [baner, 0] : [Math.ceil(baner / 2), Math.floor(baner / 2)]);

/**
 * Trekker neste runde. pameldte er dem i Americano, runder er de som er spilt, og baner er banenumrene.
 * Gir null når det ikke er nok spillere eller baner, eller når alle rundene er spilt.
 */
export function trekkDynamisk(pameldte, runder, baner, d, rating, tilfeldig = Math.random) {
  const nr = (runder.at(-1)?.nr ?? 0) + 1, fase = faseFor(d, nr), ider = pameldte.map(p => p.id), antall = Math.min(baner.length, Math.floor(ider.length / 4));
  if (!fase || !antall) return null;
  const h = historikk(runder, ider), hviler = velgHvilere(bland(ider, tilfeldig).map(id => [id]), ider.length - 4 * antall, h).flat();
  const tall = nivatall(runder, d, rating, ider), sorter = (l, t) => bland(l, tilfeldig).sort((x, y) => t.get(y) - t.get(x));
  const spiller = ider.filter(id => !hviler.includes(id));
  let kamper;
  if (fase === 1) {
    // Fire styrkegrupper etter tallet de begynte på. Alle får en makker fra en ny gruppe hver gang.
    const start = nivatall([], { ...d, juster: [] }, rating, ider), rekke = sorter(spiller, start), gruppe = new Map(rekke.map((id, i) => [id, Math.floor(i / antall)])), g = [0, 1, 2, 3].map(q => rekke.slice(q * antall, q * antall + antall));
    const monster = MONSTER[(nr - 1) % 3], par2 = antall > 1 ? antall - antall % 2 : 1, sammen = (x, y) => g[x].slice(0, par2).map((id, i) => [id, g[y][i]]);
    // I den tredje runden er de to sterkeste gruppene sammen, og de to svakeste. De møter andre par av samme slag, så kampene blir jevne.
    // Er det et ulikt antall baner, går det ikke opp på den siste. Der er den sterkeste med den svakeste.
    const plasser = monster ? fordel(g, monster, antall) : [...sammen(0, 1), ...sammen(2, 3), ...fordel(g.map(x => x.slice(par2)), MONSTER[0], antall - par2)].flat();
    kamper = finnKamper(plasser, h, start, { tilfeldig, kan: (x, y) => gruppe.get(x) === gruppe.get(y) });
  } else {
    const rekke = sorter(spiller, tall), plass = new Map(rekke.map((id, i) => [id, i])), grense = 4 * halvdeler(antall)[0];
    kamper = fase === 2 ? finnKamper(rekke, h, tall, { tilfeldig, kan: (x, y, i, j) => (i < grense) === (j < grense) })
      // I finalerundene står fire og fire etter nivå. De nærmest grensen kan bytte bane når det gir nye makkere.
      : finnKamper(rekke, h, tall, { tilfeldig, ekstra: (id, b) => { const i = plass.get(id); return 5 * Math.max(0, 4 * b - i, i - 4 * b - 3) ** 2; } });
  }
  const numre = [...baner].sort((a, b) => a - b).slice(0, antall), nummer = fase === 1 ? bland(numre, tilfeldig) : numre;
  return {
    sone: 'sosial', fase, nr, poeng: d.poeng[fase - 1],
    kamper: kamper.map((k, i) => ({ bane: nummer[i], ...k })).sort((a, b) => a.bane - b.bane), hviler, resultat: {}, sist: null,
  };
}

/** De samme fire på banen, delt i så jevne lag som mulig uten at noen får samme makker igjen. Brukes når admin har byttet to spillere. */
export function jevnBane(k, runder, tall) {
  const h = historikk(runder, []), [w, x, y, z] = [...k.a, ...k.b], n = (i, j) => h.partner.get(par(i, j)) ?? 0;
  const kost = ([i, j, l, m]) => 1e4 * (n(i, j) + n(l, m)) + Math.abs(tall.get(i) + tall.get(j) - tall.get(l) - tall.get(m));
  const [a, b, c, d] = [[w, x, y, z], [w, y, x, z], [w, z, x, y]].sort((p, q) => kost(p) - kost(q))[0];
  return { ...k, a: [a, b], b: [c, d] };
}

// ---------- Tabellen ----------
/** Er finalerundene i gang eller spilt? */
export const iFinalen = runder => runder.some(r => r.fase === 3);

/**
 * Tabellen: [{ id, poeng, total, plass }]. Når finalerundene er i gang, er det bare de som teller, og poengene fra hele kvelden skiller dem som står likt.
 * De som ikke er med i finalerundene, står bare i tabellen for hele kvelden (hele = true).
 */
export function dynamiskTabell(runder, hele = false) {
  const alt = stilling(runder);
  if (hele || !iFinalen(runder)) return alt.map(x => ({ ...x, total: x.poeng }));
  const total = new Map(alt.map(x => [x.id, x.poeng])), liste = stilling(runder.filter(r => r.fase === 3)).map(x => ({ ...x, total: total.get(x.id) }));
  liste.sort((a, b) => b.poeng - a.poeng || b.total - a.total);
  liste.forEach((x, i) => { const f = liste[i - 1]; x.plass = f && f.poeng === x.poeng && f.total === x.total ? f.plass : i + 1; });
  return liste;
}

// ---------- Tempo og jevnhet ----------
/** Når runden startet, i millisekunder, eller null. */
export const startet = r => (typeof r.opprettet === 'number' ? r.opprettet : r.opprettet?.toMillis?.() ?? null);

/** Når de er ferdige med dette tempoet, i millisekunder. Null til to runder er spilt. */
export function ferdigTid(runder, d, naa) {
  let tid = 0, poeng = 0;
  runder.slice(1).forEach((r, i) => {
    const f = runder[i], brukt = startet(r) - startet(f);
    // En lang stopp, for eksempel før finalerundene, sier ikke noe om tempoet.
    if (!startet(r) || !startet(f) || brukt <= 0 || brukt > 30 * 60e3) return;
    tid += brukt;
    poeng += f.poeng;
  });
  const siste = runder.at(-1);
  if (runder.length < 3 || !poeng) return null;
  let slutt = erFerdig(siste) ? naa : Math.max(naa, startet(siste) + siste.poeng * tid / poeng);
  for (let nr = siste.nr + 1; nr <= antallRunder(d); nr++) slutt += d.poeng[faseFor(d, nr) - 1] * tid / poeng;
  return slutt;
}

/** Hvor mye kampene ble vunnet med i snitt i hver fase, regnet om til kamper til 15. Null når ingen er spilt. */
export const jevnhet = runder => [1, 2, 3].map(f => {
  const l = runder.filter(r => r.fase === f).flatMap(r => r.kamper.filter(k => res(r, k) && !res(r, k).strok).map(k => { const x = fylt(r, k); return 15 * Math.abs(x.a - x.b) / (x.a + x.b || 1); }));
  return l.length ? l.reduce((s, x) => s + x, 0) / l.length : null;
});
