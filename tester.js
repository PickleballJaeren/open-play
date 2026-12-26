// Ren logikk for ferdighetstestene. Ingen DOM og ingen database.
//
// Fire tester på 0-10 poeng, til sammen 40. Hver test har fem serier, og poengene er snittet av dem.
// Et resultat: { spiller, test, verdi, forsok, fh, selv, dato, tid }
//   verdi    i databasen: snittet av seriene, 0-10 med én desimal (i Crosscourt Dink delt på 3).
//            I appen: poengene, regnet om så samme poeng er omtrent samme nivå i alle testene. Se omregnet
//   raa      bare i appen: snittet av seriene slik de ble ført, treff av 10 eller dinker på rad
//   forsok   [tall] per serie, null når admin har ført bare snittet. I Crosscourt Dink er det antall dinker
//   fh       bare Grunnslag: hvor mange av treffene i hver serie som var forehand. Ellers null
//   okt      treningen testen ble tatt i, når den ble tatt i aktiviteten Ferdighetstest
//   selv     true når spilleren registrerte det selv, false når admin gjorde det
export const SERIER = 5, MINST = 3, MAKS = 10, SLAG = 10, DINKER = 30;
export const TOTALT = 40;
/** ovelse er øvelsen i Teknikk som trener det testen måler. Se OVELSER i pamelding.js. */
export const TESTER = [
  { id: 'drop', navn: '3rd Shot Drop', kort: 'Drop', ovelse: 'drop', tekst: 'Hvor mange av 10 drops lander i kjøkkenet?', sporsmal: 'Hvor mange av 10 landet i kjøkkenet?',
    husk: 'Mater server dypt fra grunnlinjen. Serven er returen. Du slår en drop etter ett sprett.',
    regler: ['Mater server dypt til deg, 10 baller per serie.', 'La ballen sprette én gang, og slå en drop.', '1 poeng når ballen lander i kjøkkenet.', 'Ta fem serier. Snittet er poengsummen din.'] },
  { id: 'crosscourt', navn: 'Crosscourt Dink', kort: 'Dink', ovelse: 'dink', tekst: 'Hvor mange dinker klarer du diagonalt? Stopp på 30.', sporsmal: 'Hvor mange dinker?',
    husk: 'Tell bare dine egne dinker som lander i kjøkkenet på skrå. Stopp på 30.',
    regler: ['Stå diagonalt ved kjøkkenlinjen.', 'Tell bare <strong>dine</strong> dinker som lander i kjøkkenet på skrå. Stopp på 30.', 'Forsøket er over når du bommer. Bommer makkeren, fortsetter du der du var.', 'Ta fem forsøk. Appen regner om snittet til poeng.'] },
  { id: 'block', teip: true, navn: 'Volley Block', kort: 'Block', ovelse: 'volley', tekst: 'Hvor mange av 10 drives blokkerer du ned i føttene på mater?', sporsmal: 'Hvor mange av 10 traff målsonen?',
    husk: 'Mater driver med middels fart, mellom hofte og bryst. Blokken teller når den lander i målsonen, de bakerste 2,2&nbsp;m.',
    regler: ['Mater slår 10 drives per serie med middels fart, mellom hofte og bryst.', 'Er ballen for hard, for høy eller utenfor rekkevidde, tas den om igjen.', 'Blokker ballen ned i føttene på mater.', 'Tell treffene i målsonen. Ta fem serier. Appen regner om snittet til poeng.'] },
  { id: 'grunnslag', teip: true, navn: 'Grunnslag', kort: 'Grunnslag', ovelse: 'grunnslag', tekst: 'Hvor mange av 5 forehand og 5 backhand lander dypt?', sporsmal: 'Hvor mange traff målsonen?',
    husk: 'Slå 5 forehand og 5 backhand. Ballen teller når den lander i målsonen, de bakerste 2,2&nbsp;m.',
    regler: ['Mater slår kontrollerte baller til deg.', 'Slå 5 forehand og 5 backhand per serie.', '1 poeng når ballen lander i målsonen.', 'Ta fem serier. Snittet er poengsummen din.'] },
];
/** Testene til og med versjon 13. Resultatene derfra kan ikke sammenlignes med de nye, og vises ikke. */
const GAMLE = [{ id: 'dink', navn: 'Dink-rally', kort: 'Dink', ny: 'crosscourt' }, { id: 'volley', navn: 'Volley-rally', kort: 'Volley', ny: 'block' }, { id: 'shot', navn: '3rd shot / transition', kort: '3rd shot', ny: 'drop' }];
export const nyTest = id => GAMLE.find(t => t.id === id)?.ny ?? id;

export const test = id => TESTER.find(t => t.id === id);
/** 'Crosscourt Dink og Volley Block'. felt er 'kort' når det er liten plass. */
export function testnavn(ider, felt = 'navn') {
  const l = [...TESTER, ...GAMLE].filter(t => ider?.includes(t.id)).map(t => t[felt]);
  return l.length > 1 ? `${l.slice(0, -1).join(', ')} og ${l.at(-1)}` : l[0] ?? '';
}

/** Hvor mange tester hver spiller skal ta i treningen. Treninger fra før versjon 16 har ikke antallTester, og der tar alle alle. */
export const testkrav = okt => Math.min(okt.antallTester ?? TESTER.length, okt.tester?.length ?? 0);
const ANTALL = ['', 'Én', 'To', 'Tre'];
/** 'Crosscourt Dink og Volley Block', eller 'To av disse: …' når spillerne velger selv. */
export const testplan = okt => (testkrav(okt) < (okt.tester?.length ?? 0) ? `${ANTALL[testkrav(okt)]} av disse: ` : '') + testnavn(okt.tester);

// ---------- Poeng ----------
const rund = v => Math.round(v * 10) / 10;
/** Alltid én desimal: 5 -> '5,0' */
export const vis = v => rund(v).toFixed(1).replace('.', ',');
export const pluss = v => `${rund(v) > 0 ? '+' : rund(v) < 0 ? '−' : ''}${vis(Math.abs(v))}`;
const snitt = l => l.reduce((s, x) => s + x, 0) / l.length;

/** Seriene som er helt ført: { forsok: [tall], fh: [tall] | null }. inn er { forsok } eller { fh, bh }, der '' er tomt. */
export function ferdige(id, inn) {
  if (id !== 'grunnslag') return { forsok: inn.forsok.filter(x => x !== '').map(Number), fh: null };
  const hele = inn.fh.map((f, i) => [f, inn.bh[i]]).filter(p => p.every(x => x !== ''));
  return { forsok: hele.map(([f, b]) => Number(f) + Number(b)), fh: hele.map(([f]) => Number(f)) };
}
/** Snittet av seriene på skalaen i databasen, eller null når ingen er ført. */
export const poeng = (id, forsok) => (forsok.length ? rund(snitt(forsok) / (id === 'crosscourt' ? DINKER / MAKS : 1)) : null);

// ---------- Omregning til poeng ----------
// 4 poeng er omtrent nivå 3.0, 6 er 3.5, 7 er 4.0 og 8 er 4.5. Drop er målestokken, for den følger kravene fra IPTPA direkte.
// I de andre er tallene delvis klubbens eget skjønn. Mellom trinnene regnes poengene jevnt.
const LIKT = [[0, 0], [4, 4], [6, 6], [7, 7], [8, 8], [10, 10]];
/** [snittet av seriene, poeng] per test. */
export const TRINN = { drop: LIKT, grunnslag: LIKT, block: [[0, 0], [3, 4], [4.5, 6], [6, 7], [7, 8], [10, 10]], crosscourt: [[0, 0], [6, 4], [10, 6], [15, 7], [20, 8], [30, 10]] };
const NIVAER = [[8, '4.5'], [7, '4.0'], [6, '3.5'], [4, '3.0']];
/** Fra snittet av seriene til poeng. */
export function tilPoeng(id, raa) {
  const t = TRINN[id], i = Math.max(1, t.findIndex(([x]) => raa <= x)), [[x0, y0], [x1, y1]] = [t[i - 1], t[i]];
  return rund(y0 + (raa - x0) * (y1 - y0) / (x1 - x0));
}
/** Poengene for seriene som er ført så langt, eller null. */
export const poengFor = (id, forsok) => (forsok.length ? tilPoeng(id, snitt(forsok)) : null);
/** Et resultat fra databasen med poengene appen viser. Databasen endres ikke, så gamle resultater følger med når trinnene justeres. */
export function omregnet(r) {
  if (r.raa !== undefined || !TRINN[r.test]) return r;
  const raa = r.forsok?.length ? snitt(r.forsok) : r.verdi * (r.test === 'crosscourt' ? DINKER / MAKS : 1);
  return { ...r, raa, verdi: tilPoeng(r.test, raa) };
}
/** 'Omtrent nivå 3.5', eller '' når ikke alle fem seriene er ført. Et anslag, aldri en offisiell rating. */
export function nivatekst(r) {
  if (r?.forsok?.length !== SERIER) return '';
  const n = NIVAER.find(([p]) => r.verdi >= p);
  return n ? `Omtrent nivå ${n[1]}` : 'Under nivå 3.0';
}
/** 'Snitt 8,7 dinker' eller 'Snitt 4,6 treff av 10'. */
export const snittekst = r => (r.raa === undefined ? '' : `Snitt ${vis(r.raa)} ${r.test === 'crosscourt' ? 'dinker' : 'treff av 10'}`);
/** Tabellen på regelsiden: [[snitt, poeng, nivå]] */
export const poengtabell = id => TRINN[id].slice(1).map(([x, p]) => [String(x).replace('.', ','), p, x === TRINN[id].at(-1)[0] ? 'Maks' : NIVAER.find(([q]) => p >= q)[1]]);

/** Et resultat klart til å lagres. inn er som i ferdige, eller { verdi } når admin fører bare snittet. */
export function resultat(id, inn) {
  if (inn.verdi !== undefined) return { test: id, verdi: inn.verdi, forsok: null, fh: null };
  const f = ferdige(id, inn);
  return { test: id, verdi: poeng(id, f.forsok), ...f };
}

/** Det som ligger bak poengene: 'Forehand 4,4 av 5, backhand 3,2 av 5'. Tom tekst når admin har ført bare snittet. */
export function detaljer({ test: id, forsok, fh }) {
  if (!forsok) return '';
  if (id === 'crosscourt') return `Snitt ${vis(snitt(forsok))} dinker`;
  if (!fh) return `Serier: ${forsok.join(', ')}`;
  return `Forehand ${vis(snitt(fh))} av 5, backhand ${vis(snitt(forsok) - snitt(fh))} av 5`;
}

export const sorterTester = liste => liste.filter(r => test(r.test)).map(omregnet).sort((a, b) => (a.dato === b.dato ? a.tid - b.tid : a.dato < b.dato ? -1 : 1));
/** Resultatene i én test, eldste først: { alle, siste, forrige, beste } eller null. */
export function oversikt(liste, id) {
  const alle = liste.filter(r => r.test === id), siste = alle.at(-1);
  if (!siste) return null;
  const for_ = alle.slice(0, -1);
  return { alle, siste, forrige: for_.at(-1) ?? null, beste: for_.every(r => siste.verdi > r.verdi) };
}
/** Siste resultat i hver test: { drop: resultat }. listen er sortert. */
export const sisteTester = liste => Object.fromEntries(liste.map(r => [r.test, r]));

// ---------- Scorekortet ----------
export const TOTALNAVN = ['Grunnarbeid', 'Under utvikling', 'På mål', 'Sterk', 'Svært sterk'];
export const STANDARD = [16, 24, 28, 32];   // det som må til for hver kategori etter den første: omtrent 3.0, 3.5, 4.0 og 4.5 i alle fire

/** { sum, navn, neste: { navn, mangler } | null }, eller null til alle fire er tatt. */
export function scorekort(siste, grenser = STANDARD) {
  if (!TESTER.every(t => siste[t.id])) return null;
  const sum = rund(TESTER.reduce((s, t) => s + siste[t.id].verdi, 0)), n = grenser.filter(g => sum >= g).length;
  return { sum, navn: TOTALNAVN[n], neste: n < grenser.length ? { navn: TOTALNAVN[n + 1], mangler: rund(grenser[n] - sum) } : null };
}

/** Målet til neste test: ett poeng opp, rundet opp til nærmeste halve. */
export const maal = v => Math.min(MAKS, Math.ceil(rund(v + 1) * 2) / 2);
const SVAK = 7;
/**
 * Det spilleren bør øve på, høyst to: testen med lavest poeng, og den nest laveste når den er under 7.
 * Er bare én test tatt, er det ingen å sammenligne med, og da må den også være under 7.
 */
export function fokus(siste) {
  const l = TESTER.filter(t => siste[t.id]).map(t => ({ test: t, verdi: siste[t.id].verdi, maal: maal(siste[t.id].verdi) })).sort((a, b) => a.verdi - b.verdi);
  return l.filter((x, i) => x.verdi < SVAK || (i === 0 && l.length > 1 && x.verdi < MAKS)).slice(0, 2);
}

// ---------- Admin ----------
/** Leser det admin skriver for én spiller: snittet av seriene, og i Crosscourt Dink snittet av dinkene. '' gir null. */
export function lesFelt(id, tekst) {
  const v = tekst.trim().replace(',', '.'), maks = id === 'crosscourt' ? DINKER : MAKS;
  if (!v) return null;
  if (!/^\d{1,2}(\.\d)?$/.test(v) || Number(v) > maks) throw new Error(`et snitt fra 0 til ${maks}, med høyst én desimal`);
  return { verdi: poeng(id, [Number(v)]) };
}
/** null når grensene for kategoriene er i orden, ellers en forklaring. */
export function grensefeil(g) {
  if (g?.length !== STANDARD.length || !g.every(x => Number.isInteger(x) && x >= 1 && x <= TOTALT)) return `Bruk hele tall fra 1 til ${TOTALT}.`;
  return g.every((x, i) => !i || x > g[i - 1]) ? null : 'Hver kategori må ha høyere grense enn den forrige.';
}
