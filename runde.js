// Ren logikk som er felles for runder i Sosial Americano og Nivåspill: føre, rette, avslutte og bytte om.
//
// En runde: { sone, nr, poeng, format, kamper, hviler, resultat, sist }
//   sone      'sosial' | 'niva'
//   poeng     summen i hver kamp, for eksempel 15
//   format    'poeng' | 'best3' (best av 3 finnes bare i Nivåspill)
//   kamper    [{ bane, nr, a: [id, id], b: [id, id], hviler, poeng }]
//             nr, hviler og poeng finnes bare i Nivåspill, der hver bane har flere kamper.
//             ute: [id] er spillere som har gått fra banen midt i runden. ny og gikk: [id] er den siste endringen på banen,
//             og fraPoeng er summen før admin endret den. De tre brukes bare til beskjeden på banesiden.
//   summer    [tall] alle summene som er i bruk, når admin har endret poengene midt i runden
//   hviler    [id] som ikke er på noen bane
//   resultat  { nøkkel: { a: 9, b: 6 } } eller { strok: true }. Best av 3: { a: 2, b: 1, games: [{ a, b }] }
//   fase      1, 2 eller 3, bare i Dynamisk Americano (dynamisk.js)
//   ball      true i de andre Americano-formatene: Siste ball gjelder. Runder fra før versjon 45 mangler det, og telles som før
//   sist      nøkkelen som ble ført sist (brukes av databasereglene)
import { brukerfeil } from './feil.js';

/** Nøkkelen til en kamp i resultat: '4' i Americano, '2-3' (bane 2, kamp 3) i Nivåspill. */
export const nokkel = k => (k.nr ? `${k.bane}-${k.nr}` : String(k.bane));
export const res = (r, k) => r.resultat[nokkel(k)];
export const erFerdig = r => r.kamper.every(k => res(r, k));
export const alle = r => [...new Set([...r.kamper.flatMap(k => [...k.a, ...k.b]), ...r.hviler])];
export const minKamp = (r, id) => r?.kamper.find(k => k.a.includes(id) || k.b.includes(id));
/** Hvilken kamp på banen det er: 1, 2, 3. Lages kamper på nytt, er ikke nr lenger i rekkefølge. */
export const kampnr = (r, k) => r.kamper.filter(x => x.bane === k.bane).findIndex(x => nokkel(x) === nokkel(k)) + 1;
export const kampsum = (r, k) => k.poeng ?? r.poeng;
/**
 * Americano: er så mange baner ferdige at resten skal stoppe etter ballvekslingen? 2 av 3, 3 av 4, 3 av 5, 4 av 6 og 5 av 7.
 * Da kan stillingen føres slik den er. Finalerundene i Dynamisk Americano spilles alltid ferdig. Den samme regelen står i firestore.rules.
 */
export function kanStoppes(r) {
  const n = r.kamper.length, spilt = Object.keys(r.resultat).length;
  return (!!r.ball || r.fase < 3) && (3 * spilt >= 2 * n || (n === 5 && spilt >= 3));
}
/** Deles poengene som ikke ble spilt i runden, mellom lagene? */
export const deles = r => !!(r.fase || r.ball);
/** Resultatet slik det teller. I Americano deles poengene som ikke ble spilt, likt mellom lagene, rundet opp. */
export function fylt(r, k) {
  const x = res(r, k), igjen = x && !x.strok && deles(r) ? kampsum(r, k) - x.a - x.b : 0;
  return igjen > 0 ? { a: x.a + Math.ceil(igjen / 2), b: x.b + Math.ceil(igjen / 2) } : x;
}
export const resultattekst = x => (x.strok ? 'Strøket' : `${x.a}–${x.b}`);

const heltall = (...tall) => tall.every(x => Number.isInteger(x) && x >= 0);
const likt = (x, y) => (x?.a === y?.a && x?.b === y?.b && !x?.strok === !y?.strok
  && JSON.stringify(x?.games?.map(g => [g.a, g.b])) === JSON.stringify(y?.games?.map(g => [g.a, g.b])));
const sammeKamp = (x, y) => x && y && x.a.join() === y.a.join() && x.b.join() === y.b.join();

// ---------- Best av 3 ----------

/** Game til 11, vinn med 2, og 15–14 er taket: taperens poeng gir vinnerens. */
export const vinnerpoeng = taper => (taper <= 9 ? 11 : Math.min(15, taper + 2));

/** games [{ a, b }] -> { a: 2, b: 1, games } når et lag har vunnet to, ellers null. */
export function best3(games) {
  const g = games.filter(Boolean);
  const gyldig = g.length <= 3 && g.every(x => heltall(x.a, x.b) && x.a !== x.b && Math.min(x.a, x.b) <= 14 && Math.max(x.a, x.b) === vinnerpoeng(Math.min(x.a, x.b)));
  const a = g.filter(x => x.a > x.b).length, b = g.length - a;
  const forTidlig = g.length === 3 && (g[0].a > g[0].b) === (g[1].a > g[1].b);
  return gyldig && !forTidlig && Math.max(a, b) === 2 ? { a, b, games: g.map(x => ({ a: x.a, b: x.b })) } : null;
}

// ---------- Føre og avslutte ----------

/**
 * Feltene som skrives når en kamp føres. kamp og forrige er det spilleren så på skjermen.
 * Har noen andre rukket å føre noe annet i mellomtiden, stoppes det i stedet for å overskrive.
 */
export function forKamp(runde, kamp, nytt, forrige) {
  const n = nokkel(kamp), naa = runde.resultat[n], k = runde.kamper.find(x => nokkel(x) === n);
  if (!sammeKamp(k, kamp)) throw brukerfeil('Admin har byttet om på banen. Gå tilbake og se på nytt.');
  let lagres;
  if (runde.format === 'best3') {
    lagres = best3(nytt.games ?? []);
    if (!lagres) throw brukerfeil('Fyll inn game til ett lag har vunnet to.');
  } else {
    const sum = kampsum(runde, k), stoppet = kanStoppes(runde) && nytt.a + nytt.b < sum;
    if (!heltall(nytt.a, nytt.b) || (nytt.a + nytt.b !== sum && !stoppet)) throw brukerfeil(`Poengene må bli ${sum} til sammen.`);
    lagres = { a: nytt.a, b: nytt.b };
  }
  if (naa && !likt(naa, forrige) && !likt(naa, lagres)) throw brukerfeil(`Noen har alt ført ${resultattekst(naa)}. Gå tilbake for å se på nytt.`);
  return { resultat: { ...runde.resultat, [n]: lagres }, sist: n };
}

/** Admin avslutter runden: stillinger { nøkkel: { a, b } eller null }. Null stryker kampen. Kamper som alt er ført, beholdes. */
export function avsluttRunde(runde, stillinger) {
  const resultat = { ...runde.resultat }, b3 = runde.format === 'best3';
  for (const k of runde.kamper) {
    const n = nokkel(k), s = stillinger[n];
    if (resultat[n]) continue;
    const hvor = `Bane ${k.bane}${k.nr ? `, kamp ${kampnr(runde, k)}` : ''}`;
    if (s && (!heltall(s.a, s.b) || (b3 ? s.a > 2 || s.b > 2 || s.a + s.b > 3 : s.a + s.b > kampsum(runde, k)))) {
      throw brukerfeil(`${hvor}: fyll inn begge lag, ${b3 ? 'med antall game de har vunnet (høyst 2)' : `høyst ${kampsum(runde, k)} poeng til sammen`}. La begge stå tomme for å stryke kampen.`);
    }
    resultat[n] = s && s.a + s.b > 0 ? { a: s.a, b: s.b } : { strok: true };
  }
  return { resultat };
}

// ---------- Bytte om ----------

/** Bytter plass på to spillere i runden. Poengene i kamper som endres, må føres på nytt. */
export function byttSpillere(runde, x, y) {
  const b = id => (id === x ? y : id === y ? x : id);
  return {
    ...runde,
    kamper: runde.kamper.map(k => ({ ...k, a: k.a.map(b), b: k.b.map(b), ...(k.hviler ? { hviler: b(k.hviler) } : {}) })),
    hviler: runde.hviler.map(b),
  };
}
const like = (r, fra) => r.kamper.length === fra.kamper.length && r.kamper.every((k, i) => sammeKamp(k, fra.kamper[i]) && String(k.ute ?? '') === String(fra.kamper[i].ute ?? ''));
/** Er rundene satt opp likt? Poengene kan være ulike. */
export const sammeOppsett = (x, y) => like(x, y) && x.hviler.join() === y.hviler.join();

/** Feltene som skrives etter ombytting eller flytting. fra er runden slik admin så den, til er den nye. */
export function lagreBytte(runde, fra, til) {
  if (!like(runde, fra)) throw brukerfeil('Banene er endret av noen andre. Gå tilbake og prøv igjen.');
  const resultat = {};
  for (const k of til.kamper) {
    const n = nokkel(k), gml = runde.kamper.find(x => nokkel(x) === n);
    if (runde.resultat[n] && sammeKamp(k, gml) && kampsum(til, k) === kampsum(runde, gml)) resultat[n] = runde.resultat[n];
  }
  // I Nivåspill skal ingen spilt kamp forsvinne. Er det ført en mens admin endret, må han se på nytt.
  if (runde.sone === 'niva' && Object.entries(runde.resultat).some(([n, x]) => !x.strok && !resultat[n])) throw brukerfeil('Det ble ført et resultat mens du endret. Gå tilbake og prøv igjen.');
  return { kamper: til.kamper, hviler: til.hviler, resultat };
}

// ---------- Når noen går midt i en runde ----------

const medI = (k, id) => k.a.includes(id) || k.b.includes(id) || k.hviler === id;
/** Kampene spilleren er satt opp i, som ikke er ført ennå. */
export const apneKamper = (r, id) => r.kamper.filter(k => !res(r, k) && medI(k, id));

// I Nivåspill har banen flere kamper, og de som er ført står på den som spilte dem. ute er de som har
// gått fra banen, så de ikke rangeres og rykker opp eller ned i stedet for dem som er igjen.
const settUte = (runde, id, inn = null) => {
  const baner = new Set(apneKamper(runde, id).map(k => k.bane));
  return k => (k.nr && baner.has(k.bane) ? { ...k, ute: [...new Set([...(k.ute ?? []), id])].filter(x => x !== inn) } : k);
};

/** ny overtar plassen til ut i kampene som ikke er ført. Stillingen i kampen beholdes. */
export function byttUt(runde, ut, ny) {
  const apne = new Set(apneKamper(runde, ut).map(nokkel));
  if (!apne.size) throw brukerfeil('Kampene til spilleren er alt ført. Meld av spilleren i stedet.');
  if (apneKamper(runde, ny).length) throw brukerfeil('Den nye spilleren er alt på en bane.');
  const b = id => (id === ut ? ny : id), merk = settUte(runde, ut, ny);
  return {
    kamper: runde.kamper.map(k => (apne.has(nokkel(k)) ? { ...k, a: k.a.map(b), b: k.b.map(b), ...(k.hviler ? { hviler: b(k.hviler) } : {}) } : k)).map(merk),
    hviler: runde.hviler.filter(id => id !== ny),
  };
}

/** Stryker kampene spilleren skulle spilt. De andre kampene på banen kan spilles videre. */
export function strykFor(runde, ut) {
  const spiller = apneKamper(runde, ut).filter(k => k.hviler !== ut);
  return {
    kamper: runde.kamper.map(settUte(runde, ut)),
    resultat: { ...runde.resultat, ...Object.fromEntries(spiller.map(k => [nokkel(k), { strok: true }])) },
  };
}
