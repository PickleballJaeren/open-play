// Ren logikk for spillerprofilen. historikk er dokumentene i resultater for én spiller, eldste først.
import { KATEGORIER, OVELSER } from './pamelding.js';
import { allround, kategori } from './teknikk.js';

const MIN_MAKKER = 3;   // så én heldig kamp ikke gir en beste makker
export const sorterHistorikk = liste => [...liste].sort((a, b) => (a.dato === b.dato ? (a.tid ?? 0) - (b.tid ?? 0) : a.dato < b.dato ? -1 : 1));

const utfall = k => (k.for > k.imot ? 'V' : k.for < k.imot ? 'T' : 'U');

/** Tallene i Nivåspill, eller null når spilleren ikke har spilt ennå. */
export function nivaprofil(historikk) {
  const okter = historikk.filter(r => r.sone === 'niva');
  if (!okter.length) return null;
  const kamper = okter.flatMap(o => o.kamper), makker = new Map();
  for (const k of kamper) {
    if (!k.med) continue;
    const m = makker.get(k.med) ?? { id: k.med, vant: 0, kamper: 0 };
    makker.set(k.med, { ...m, kamper: m.kamper + 1, vant: m.vant + (utfall(k) === 'V' ? 1 : 0) });
  }
  const beste = [...makker.values()].filter(m => m.kamper >= MIN_MAKKER && m.vant).sort((a, b) => b.vant / b.kamper - a.vant / a.kamper || b.kamper - a.kamper)[0] ?? null;
  return {
    okter, kamper: kamper.length, makker: beste,
    vunnet: Math.round(100 * kamper.filter(k => utfall(k) === 'V').length / kamper.length),
    bestePlass: okter.reduce((b, o) => (o.plass < b.plass || (o.plass === b.plass && o.antall > b.antall) ? o : b)),
    sisteFem: kamper.slice(-5).map(utfall),
    endring: okter.at(-1).til - okter.at(-1).fra,
  };
}

/** Punktene i en ratinggraf: der spilleren startet, og så ratingen etter hver økt. Høyst antall økter. */
export function punkter(okter, antall = 10) {
  const siste = okter.slice(-antall);
  return siste.length ? [{ v: siste[0].fra, dato: null }, ...siste.map(o => ({ v: o.til, dato: o.dato, endring: o.til - o.fra }))] : [];
}

/** Runde tall på aksen som rommer alle verdiene: { min, maks, merker }. Minst 40 poeng, så små utslag ser små ut. */
export function skala(verdier) {
  let min = Math.min(...verdier), maks = Math.max(...verdier);
  const mangler = 40 - (maks - min);
  if (mangler > 0) { min -= mangler / 2; maks += mangler / 2; }
  const steg = [10, 20, 25, 50, 100, 200, 250, 500].find(s => (maks - min) / s <= 3) ?? 1000;
  min = Math.floor(min / steg) * steg;
  maks = Math.ceil(maks / steg) * steg;
  return { min, maks, merker: Array.from({ length: Math.round((maks - min) / steg) + 1 }, (_, i) => min + i * steg) };
}

/** Tallene i Teknikk, eller null. kategorier: [{ id, navn, rating, okter }] */
export function teknikkprofil(spiller, historikk) {
  const rating = spiller?.teknikk?.rating ?? {};
  if (!Object.keys(rating).length) return null;
  const okter = historikk.filter(r => r.sone === 'teknikk');
  return {
    allround: allround(spiller), okter, ...utvikling(rating, allround(spiller)),
    kategorier: KATEGORIER.map(k => ({ ...k, rating: rating[k.id] ?? null, okter: okter.filter(o => kategori(o.ovelse) === k.id) })),
  };
}

/**
 * Styrker og potensial, som i 1 vs 1. Styrker er de høyeste over snittet (høyst to). Potensial er den
 * svakeste, men aldri Singles, for det er en hel kamp og ikke én ferdighet å øve på.
 */
export function utvikling(rating, samlet) {
  const spilt = KATEGORIER.filter(k => rating[k.id] !== undefined).map(k => ({ ...k, rating: rating[k.id] }));
  if (!spilt.length) return { styrker: [], potensial: null, ovelser: [] };
  const grunnlag = samlet ?? Math.round(spilt.reduce((s, k) => s + k.rating, 0) / spilt.length);
  const ned = [...spilt].sort((a, b) => b.rating - a.rating), over = ned.filter(k => k.rating > grunnlag).slice(0, 2);
  const potensial = spilt.filter(k => k.id !== 'singles').sort((a, b) => a.rating - b.rating)[0] ?? null;
  return { styrker: over.length ? over : ned.slice(0, 1), potensial, ovelser: potensial ? OVELSER.filter(o => o.kat === potensial.id) : [] };
}
