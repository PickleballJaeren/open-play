// Ren logikk for Teknikk: baner, sluttrekkefølge og rating. Reglene og formelen er de samme som i 1 vs 1.
//
// En pickleballbane er delt i to halve, 6A og 6B, og hver halvdel teller som en bane.
// En gruppe er én øvelse: { ovelse, baner: [{ bane: '6A', spillere: [id, id] }] }, øverste bane først.
// Spillerne flytter seg selv underveis. Appen kjenner bare start og slutt.
import { OVELSER, KATEGORIER, finn } from './pamelding.js';

export const START = 1000;
const K_NY = 40, K_ETABLERT = 20, ETABLERT = 5;      // de fem første gangene i en øvelse teller dobbelt
const MIN_ALLROUND = 3;

/** Ratingen i en kategori, eller 1000 når spilleren ikke har spilt den. */
export const ratingI = (spiller, kat) => spiller?.teknikk?.rating?.[kat] ?? START;
/** Snittet av kategoriene, når spilleren har minst tre. Ellers null. */
export function allround(spiller) {
  const v = Object.values(spiller?.teknikk?.rating ?? {});
  return v.length < MIN_ALLROUND ? null : Math.round(v.reduce((s, x) => s + x, 0) / v.length);
}
/** Det samme uten Skinny Singles, for den sier mindre om double. Brukes til å dele inn nivåene i Nivå Americano. */
export function allroundDouble(spiller) {
  const { singles, ...rating } = spiller?.teknikk?.rating ?? {};
  return allround({ teknikk: { rating } });
}
export const MINST_RATING = 500, STORST_RATING = 2000;
/**
 * Leser ratingene admin har skrevet inn. felt er { niva: '1080', drop: '' ... } med id-ene til kategoriene i Teknikk.
 * Gir { niva, teknikk } med bare det som er endret, eller { feil }. Et tomt felt er greit når spilleren ikke har rating der.
 */
export function lesRatinger(felt, spiller) {
  const ut = { teknikk: {} };
  for (const [id, tekst] of Object.entries(felt)) {
    const navn = id === 'niva' ? 'Nivåspill' : kategorinavn(id), foer = id === 'niva' ? spiller.rating : spiller.teknikk?.rating?.[id], t = tekst.trim();
    if (t === String(foer ?? '')) continue;
    if (!t) return { feil: `${navn} kan ikke stå tomt. Bruk Nullstill rating for å fjerne ratingen.` };
    const v = Number(t);
    if (!/^\d+$/.test(t) || v < MINST_RATING || v > STORST_RATING) return { feil: `${navn} må være et helt tall fra ${MINST_RATING} til ${STORST_RATING}.` };
    if (id === 'niva') ut.niva = v; else ut.teknikk[id] = v;
  }
  return ut;
}
export const kategori = ovelse => finn(OVELSER, ovelse).kat;
export const kategorinavn = kat => finn(KATEGORIER, kat).navn;

export const halve = baner => [...baner].sort((a, b) => a - b).flatMap(b => [`${b}A`, `${b}B`]);

/** Hvor høyt banen ligger i kategorien sin: 1 er øverst. null når kategorien har bare én bane, eller banen ikke er med lenger. */
export function plassen(gruppe, bane) {
  const i = gruppe?.baner.findIndex(b => b.bane === bane) ?? -1;
  return i < 0 || gruppe.baner.length < 2 ? null : i + 1;
}
/** '4A (1)': banen spilleren skal gå til, og plassen i kategorien. */
export const medPlass = (gruppe, bane) => { const n = plassen(gruppe, bane); return n ? `${bane} (${n})` : bane; };

/** Spillerne fordelt på banene, best rating øverst. Går det ikke opp, får de nederste banene en ekstra som bytter inn. */
function fordel(ider, baner) {
  const n = Math.min(baner.length, Math.floor(ider.length / 2)), minst = Math.floor(ider.length / n), ekstra = ider.length % n;
  let i = 0;
  return baner.slice(0, n).map((bane, b) => {
    const antall = minst + (b >= n - ekstra ? 1 : 0);
    return { bane, spillere: ider.slice(i, i += antall) };
  });
}

/**
 * Setter opp banene. Gir { grupper, uten }, der uten er dem som mangler motspiller,
 * eller { feil } når det ikke går. rating(id, kat) gir ratingen, og lik rating trekkes tilfeldig.
 */
export function settOpp(pameldte, baner, rating, tilfeldig = Math.random) {
  const alle = halve(baner);
  if (!alle.length) return { feil: 'Teknikk har ingen baner. Gå til Baner og poeng.' };
  const per = OVELSER.map(o => ({ ovelse: o.id, ider: pameldte.filter(p => p.ovelse === o.id).map(p => p.id) }));
  const med = per.filter(g => g.ider.length > 1), uten = per.filter(g => g.ider.length === 1).flatMap(g => g.ider);
  if (!med.length) return { feil: 'Det må være minst to spillere i samme kategori.' };
  if (med.length > alle.length) return { feil: `${med.length} kategorier trenger hver sin halve bane, men det er bare ${alle.length}. Gi Teknikk flere baner, eller flytt noen.` };
  // Alle øvelsene får en halv bane, og resten går dit det er flest spillere per bane.
  const antall = med.map(() => 1);
  for (let ledig = alle.length - med.length; ledig > 0; ledig--) {
    const i = med.map((g, j) => [g.ider.length / antall[j], j]).filter(([, j]) => antall[j] < Math.floor(med[j].ider.length / 2)).sort((a, b) => b[0] - a[0])[0]?.[1];
    if (i === undefined) break;
    antall[i]++;
  }
  let neste = 0;
  const grupper = med.map((g, i) => {
    const kat = kategori(g.ovelse);
    const rekke = g.ider.map(id => [id, rating(id, kat), tilfeldig()]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(x => x[0]);
    return { ovelse: g.ovelse, baner: fordel(rekke, alle.slice(neste, neste += antall[i])) };
  });
  return { grupper, uten };
}

/** Hvem som er kommet til eller gått siden banene ble satt opp: { nye, borte } */
export function endret(grupper, pameldte) {
  const paBane = new Map(grupper.flatMap(g => g.baner.flatMap(b => b.spillere.map(id => [id, g.ovelse]))));
  const ovelse = new Map(pameldte.map(p => [p.id, p.ovelse]));
  return {
    nye: pameldte.filter(p => paBane.get(p.id) !== p.ovelse).map(p => p.id),
    borte: [...paBane].filter(([id, o]) => ovelse.get(id) !== o).map(([id]) => id),
  };
}

/** Tar ut dem som er gått, og setter nye på den nederste banen i øvelsen. Banene ellers står i ro så langt det går. */
export function oppdater(grupper, pameldte, baner) {
  const { nye, borte } = endret(grupper, pameldte);
  let ut = grupper.map(g => ({ ...g, baner: g.baner.map(b => ({ ...b, spillere: b.spillere.filter(id => !borte.includes(id)) })).filter(b => b.spillere.length) }))
    .filter(g => g.baner.length);
  const uten = [];
  for (const o of OVELSER) {
    const inn = nye.filter(id => pameldte.find(p => p.id === id).ovelse === o.id);
    if (!inn.length) continue;
    const g = ut.find(x => x.ovelse === o.id), brukt = ut.flatMap(x => x.baner.map(b => b.bane));
    const ledig = halve(baner).filter(b => !brukt.includes(b));
    if (g) {
      // En ledig halvdel tas i bruk når det er nok folk til den, ellers går de inn på den nederste.
      const siste = g.baner.at(-1), samlet = [...siste.spillere, ...inn];
      if (samlet.length >= 4 && ledig.length) {
        siste.spillere = samlet.slice(0, 2);
        g.baner.push({ bane: ledig[0], spillere: samlet.slice(2) });
      } else siste.spillere = samlet;
    } else if (inn.length > 1 && ledig.length) ut = [...ut, { ovelse: o.id, baner: [{ bane: ledig[0], spillere: inn }] }];
    else uten.push(...inn);
  }
  // Står noen igjen alene, rykker de under opp, så alle har en motspiller.
  ut = ut.map(g => {
    const ider = g.baner.flatMap(b => b.spillere);
    return ider.length > 1 && g.baner.some(b => b.spillere.length < 2) ? { ...g, baner: fordel(ider, g.baner.map(b => b.bane)) } : g;
  });
  return { grupper: ut, uten };
}

export function bytt(grupper, x, y) {
  const b = id => (id === x ? y : id === y ? x : id);
  return grupper.map(g => ({ ...g, baner: g.baner.map(k => ({ ...k, spillere: k.spillere.map(b) })) }));
}

// ---------- Slutt og rating ----------

/** Sluttbanen til hver spiller, når de er trykket inn ovenfra. Banene fylles like fulle som ved start. */
export function sluttbaner(gruppe, rekke) {
  const plasser = gruppe.baner.flatMap(b => b.spillere.map(() => b.bane));
  return new Map(rekke.map((id, i) => [id, plasser[i]]));
}

/**
 * Endringen i rating. Hver spiller sammenlignes med alle som endte på en annen bane, med ratingen fra
 * før økten, og snittet av avvikene ganges med K. De på samme bane sammenlignes ikke.
 */
export function ratingendring(plass, rating, k) {
  const ider = [...plass.keys()];
  return new Map(ider.map(i => {
    const andre = ider.filter(j => plass.get(j) !== plass.get(i));
    const sum = andre.reduce((s, j) => s + (plass.get(i) < plass.get(j) ? 1 : 0) - 1 / (1 + 10 ** ((rating(j) - rating(i)) / 400)), 0);
    return [i, andre.length ? Math.round(k(i) * sum / andre.length) : 0];
  }));
}

/**
 * Kveldens resultat for alle øvelsene: [{ id, ovelse, start, slutt, vei, fra, til, foer, teknikk }].
 * rekker er { ovelse: [id] } slik admin trykket dem inn. foer og teknikk er feltet på spilleren før og etter.
 * En øvelse på bare én halv bane gir ingen rating, for da er det ingen å sammenligne med.
 */
export function resultat(grupper, rekker, spiller) {
  return grupper.flatMap(g => {
    const rekke = rekker[g.ovelse] ?? [], kat = kategori(g.ovelse), nr = g.baner.map(b => b.bane);
    if (!rekke.length) return [];
    const slutt = sluttbaner(g, rekke), gir = nr.length > 1;
    const antall = id => spiller(id)?.teknikk?.antall ?? {}, alle = [g.ovelse, ...Object.keys(finn(OVELSER, g.ovelse).gamle ?? {})];
    // Gangene i øvelser som er slått sammen i denne, teller med når vi ser om ratingen er etablert.
    const fra = id => ratingI(spiller(id), kat), ganger = id => alle.reduce((s, o) => s + (antall(id)[o] ?? 0), 0);
    const plass = new Map([...slutt].map(([id, b]) => [id, nr.indexOf(b)]));
    const d = ratingendring(plass, fra, id => (ganger(id) < ETABLERT ? K_NY : K_ETABLERT));
    return rekke.map(id => {
      const start = g.baner.find(b => b.spillere.includes(id))?.bane ?? slutt.get(id), foer = spiller(id)?.teknikk ?? null;
      const til = fra(id) + d.get(id);
      return {
        id, ovelse: g.ovelse, start, slutt: slutt.get(id), vei: nr.indexOf(start) - plass.get(id), fra: fra(id), til, foer,
        teknikk: gir ? { rating: { ...foer?.rating, [kat]: til }, antall: { ...foer?.antall, [g.ovelse]: (antall(id)[g.ovelse] ?? 0) + 1 } } : foer,
      };
    });
  });
}
