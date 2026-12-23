// Ren logikk for ferdighetstestene. Ingen DOM og ingen database.
//
// Et resultat: { spiller, test, verdi, niva, forsok, truffet, selv, dato, tid }
//   verdi    snittet av forsøkene (dink og volley), eller prosent (3rd shot)
//   niva     1-4 slik det var da testen ble tatt. Endres grensene senere, beholder gamle resultater nivået
//   forsok   [tall] i dink og volley, null når admin har ført bare snittet
//   truffet  antall av 25 i 3rd shot
//   okt      treningen testen ble tatt i, når den ble tatt i aktiviteten Ferdighetstest
//   selv     true når spilleren registrerte det selv, false når admin gjorde det
export const FORSOK = 5, SLAG = 25;
export const NIVAER = ['Under oppbygging', 'I fremgang', 'Solid', 'Behersker'];
export const TESTER = [
  { id: 'dink', navn: 'Dink-rally', kort: 'Dink', type: 'snitt', slag: 'dinker', ett: 'dink', tekst: 'Hvor lenge holder du dinken i gang? Snitt av fem forsøk.', grenser: [5, 10, 17],
    regler: ['Begge står ved kjøkkenlinjen, diagonalt overfor hverandre. Bruk samme side hver gang du tar testen.', 'Sett ballen i gang med en rolig dink.',
      'Du får ett poeng for hver av <strong>dine</strong> dinker som går diagonalt over nettet og lander i kjøkkenet på makkerens side.',
      'Forsøket er over når ballen din går i nettet, lander utenfor den diagonale delen av kjøkkenet, eller spretter to ganger hos deg.'],
    trener: 'Dink and Volley' },
  { id: 'volley', navn: 'Volley-rally', kort: 'Volley', type: 'snitt', slag: 'volleyer', ett: 'volley', tekst: 'Hvor mange volleyer klarer du på rad? Snitt av fem forsøk.', grenser: [4, 8, 13],
    regler: ['Begge står bak kjøkkenlinjen, rett overfor hverandre.', 'Sett ballen i gang med et rolig slag i brysthøyde.',
      'Du får ett poeng for hver av <strong>dine</strong> volleyer som går over nettet, og som makkeren kan nå med ett steg.',
      'Forsøket er over når ballen din går i nettet eller ut, spretter hos deg, eller du tråkker i kjøkkenet.'],
    trener: 'Volley Reset eller Volley Drive' },
  { id: 'shot', navn: '3rd shot / transition', kort: '3rd shot', type: 'prosent', slag: 'slag', tekst: 'Hvor mange av 25 drops lander i kjøkkenet?', grenser: [25, 45, 65],
    regler: ['Du står bak grunnlinjen. Materen står ved kjøkkenlinjen på den andre siden.', 'Materen slår en dyp ball til deg, og du slår en drop etter ett sprett.',
      'Slaget teller når ballen går over nettet og lander i kjøkkenet. Linjen teller som inne.', 'Ta fem serier med fem baller. Gå noen steg fram etter hvert slag, og tilbake før neste ball.'],
    trener: '3rd Shot Drop' },
];
export const test = id => TESTER.find(t => t.id === id);
/** 'Dink-rally og Volley-rally'. felt er 'kort' når det er liten plass. */
export function testnavn(ider, felt = 'navn') {
  const l = TESTER.filter(t => ider?.includes(t.id)).map(t => t[felt]);
  return l.length > 1 ? `${l.slice(0, -1).join(', ')} og ${l.at(-1)}` : l[0] ?? '';
}
export const STANDARD = Object.fromEntries(TESTER.map(t => [t.id, t.grenser]));

/** Snittet med én desimal. Tomme forsøk er ikke med. */
export const snitt = forsok => { const f = forsok.filter(x => x !== null && x !== ''); return f.length ? Math.round(f.reduce((s, x) => s + Number(x), 0) / f.length * 10) / 10 : null; };
export const prosent = (truffet, antall = SLAG) => (antall ? Math.round(truffet / antall * 100) : 0);
export const nivaFor = (verdi, grenser) => 1 + grenser.filter(g => verdi >= g).length;
/** 12.4 -> '12,4', og '52 %' i 3rd shot */
export const tall = v => String(Math.round(v * 10) / 10).replace('.', ',');
export const vis = (t, v) => (t.type === 'prosent' ? `${v} %` : tall(v));
export const enhet = (t, v) => (t.type === 'prosent' ? `${v} prosentpoeng` : `${tall(v)} ${v === 1 ? t.ett : t.slag}`);

/** Hva som mangler til neste nivå, eller null på det øverste. */
export function tilNeste(verdi, grenser) {
  const n = nivaFor(verdi, grenser);
  return n > grenser.length ? null : { niva: n + 1, mangler: Math.round((grenser[n - 1] - verdi) * 10) / 10 };
}

export const sorterTester = liste => [...liste].sort((a, b) => (a.dato === b.dato ? a.tid - b.tid : a.dato < b.dato ? -1 : 1));
/** Resultatene i én test, eldste først: { alle, siste, forrige, beste } eller null. */
export function oversikt(liste, id) {
  const alle = liste.filter(r => r.test === id), siste = alle.at(-1);
  if (!siste) return null;
  const for_ = alle.slice(0, -1);
  return { alle, siste, forrige: for_.at(-1) ?? null, beste: for_.every(r => siste.verdi > r.verdi) };
}

/** Et resultat klart til å lagres. inn er { forsok } eller { verdi } eller { truffet }. */
export function resultat(id, inn, grenser) {
  const t = test(id), verdi = t.type === 'prosent' ? prosent(inn.truffet) : inn.verdi ?? snitt(inn.forsok);
  return { test: id, verdi, niva: nivaFor(verdi, grenser), forsok: inn.forsok ? inn.forsok.filter(x => x !== '').map(Number) : null, truffet: inn.truffet ?? null };
}

/** Leser det admin skriver for én spiller. '' gir null. Kaster en tekst når det ikke er gyldig. */
export function lesFelt(id, tekst) {
  const v = tekst.trim().replace(',', '.');
  if (!v) return null;
  if (test(id).type === 'prosent') { if (!/^\d+$/.test(v) || Number(v) > SLAG) throw new Error(`antall av ${SLAG}, fra 0 til ${SLAG}`); return { truffet: Number(v) }; }
  if (!/^\d{1,2}(\.\d)?$/.test(v)) throw new Error('et snitt fra 0 til 99, med høyst én desimal');
  return { verdi: Number(v) };
}

/** null når grensene er i orden, ellers en forklaring. grenser: { dink: [5, 10, 17], ... } */
export function grensefeil(grenser) {
  for (const t of TESTER) {
    const g = grenser[t.id], maks = t.type === 'prosent' ? 100 : 99;
    if (!g?.every(x => Number.isInteger(x) && x >= 1 && x <= maks)) return `${t.navn}: bruk hele tall fra 1 til ${maks}.`;
    if (!(g[0] < g[1] && g[1] < g[2])) return `${t.navn}: hvert nivå må ha høyere grense enn det forrige.`;
  }
  return null;
}
