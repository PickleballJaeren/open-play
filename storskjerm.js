// Ren logikk for storskjermen: når den veksler, hvor stor skriften er, og hvordan livetabellene får plass. Ingen DOM og ingen database.
// Alle mål er i hundredeler av skjermbredden (--u i styles.css), på en 16:9-skjerm.

export const VEKSLE = 20e3;   // så lenge står banene, og så lenge står en tabell
export const NY = 60e3;       // så lenge lyser banene i en ny runde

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

const BREDDE = 95.8, HOYDE = 49.4, MELLOM = 1, TEGN = 0.6;
/**
 * Største skrift der den lengste linjen (tegn) og alle linjene (linjer) får plass i ruten.
 * band er antall meldinger øverst, og fot er true når det er en linje nederst.
 */
export function skrift({ kol, rader, band = 0, fot = false }, tegn, linjer) {
  const ved = kol < 4, b = (BREDDE - (kol - 1) * MELLOM) / kol - 2.9 - (ved ? 8 : 0), h = (HOYDE - band * 4.8 - (fot ? 3.4 : 0) - (rader - 1) * MELLOM) / rader - 1.8 - (ved ? 0 : 4.8);
  return Math.max(0.8, Math.min(4.6, b / (tegn * TEGN), h / linjer));
}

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
/**
 * Fordeler tabellene på så få sider som mulig: [{ skala, kolonner: [[tabell]] }]. En tabell er { rader, smal }, og en lang deles i flere.
 * Får alt plass på én side med litt mindre skrift, gjøres det. smal er tabeller uten piler, som kan stå fire i bredden.
 */
export function delTabeller(tabeller) {
  const biter = tabeller.flatMap(t => Array.from({ length: Math.ceil(t.rader.length / FLEST) }, (_, i) => ({ ...t, fortsetter: i > 0, rader: t.rader.slice(i * FLEST, i * FLEST + FLEST) })));
  if (!biter.length) return [];
  const maater = [[1, 3], ...(tabeller.every(t => t.smal) ? [[1, 4]] : []), [0.9, 3], [0.77, 3]];
  for (const [skala, kol] of maater) { const s = pakk(biter, kol, PLASS / skala); if (s.length === 1) return [{ skala, kolonner: s[0] }]; }
  return pakk(biter, 3, PLASS).map(kolonner => ({ skala: 1, kolonner }));
}

/** 'Slutt 20.00, 35 min igjen'. Tom når treningen er en annen dag. */
export function sluttid(okt, naa) {
  const [a, m, d] = okt.dato.split('-').map(Number), [t, min] = okt.til.split(':').map(Number);
  if (naa.getFullYear() !== a || naa.getMonth() !== m - 1 || naa.getDate() !== d) return '';
  const igjen = t * 60 + min - naa.getHours() * 60 - naa.getMinutes();
  return `Slutt ${okt.til.replace(':', '.')}${igjen > 0 ? `, ${igjen >= 60 ? `${Math.floor(igjen / 60)} t ${igjen % 60 ? `${igjen % 60} min ` : ''}` : `${igjen} min `}igjen` : ''}`;
}
