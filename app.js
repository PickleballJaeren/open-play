// Open Play. © 2026 Bjarne H Braut. Alle rettigheter forbeholdt. Kan ikke kopieres eller brukes uten skriftlig tillatelse.
// Oppstart, navigasjon og kobling mellom data og skjermer.
import { data, PROVEMODUS } from './data.js';
import { tilstand } from './tilstand.js';
import { dialog, toast, feiltekst, brukerfeil, esc } from './ui.js';
import { banene } from './skjerm-naa.js';
import { hjem, mer, dag, dagslinje } from './skjerm-hjem.js';
import { hvem, treff, hvemValg } from './skjerm-hvem.js';
import { spillere, fjernede, spillereValg } from './skjerm-spillere.js';
import { arkiv, arkivValg } from './skjerm-arkiv.js';
import { aktivitet, sosial, teknikk, meldtest, pameldt, pameldte, pameldingValg } from './skjerm-pamelding.js';
import { meldflere, oppdaterFlere, sokFlere, flereValg } from './skjerm-flere.js';
import { trening, baner, visTilpass, treningValg } from './skjerm-trening.js';
import { ny, flere, ukedag, folgUke, ukeValg } from './skjerm-uke.js';
import { bane, stilling } from './skjerm-bane.js';
import { nivabane, nivaresultat } from './skjerm-niva.js';
import { teknikkbane, teknikkslutt, teknikkbytt, teknikkValg } from './skjerm-teknikk.js';
import { testbane, testbytt, folgTester, testbaneValg } from './skjerm-testbane.js';
import { rating } from './skjerm-rating.js';
import { storskjerm, tvValg } from './skjerm-tv.js';
import { profil, profilteknikk, profilValg } from './skjerm-profil.js';
import { profiltester, testhistorikk, tatest, testregler, testfor, testresultat, testkveld, testgrenser, skriverTester, testInn, testValg } from './skjerm-tester.js';
import { poeng, poengValg } from './skjerm-poeng.js';
import { kamper, visSist, kamperValg } from './skjerm-kamper.js';
import { styr, innstillinger, styrValg } from './skjerm-styr.js';
import { bytt, oppsett, endreValg } from './skjerm-endre.js';
import { ovelser, ovelse, egentrening, velgovelser, ovelserValg } from './skjerm-ovelser.js';
import { gaar, flytt, underveisValg } from './skjerm-underveis.js';
import { live, liveValg } from './skjerm-live.js';
import { medAutoBaner } from './autobaner.js';
import { startniva, finalen, dynamiskValg } from './skjerm-dynamisk.js';
import { grupper, grupperValg } from './skjerm-grupper.js';
import { folgMed } from './neste-runde.js';
import { alene, ryddPameldte, dagens, dagensKart } from './pamelding.js';
import { samleKvelder, velgKveld, treningsdag } from './treninger.js';
import { hentValgt, settValgt } from './lager.js';
import { fordelt, del2, fase } from './deler.js';
import { meld, del2side, fordel, meldside, pauselinje, folgFase, delerValg } from './skjerm-deler.js';

const app = document.getElementById('app');
const skjermer = { startniva, finalen, hjem, mer, banene, innstillinger, dag, ny, flere, ukedag, egentrening, hvem, spillere, fjernede, arkiv, aktivitet: (id, ny) => (meldside() === 'meld' ? meld(id, ny) : aktivitet(id)), sosial, teknikk, meld, del2: del2side, fordel, pameldt, pameldte, meldflere, trening, baner, grupper, bane, stilling, nivabane, nivaresultat, teknikkbane, teknikkslutt, teknikkbytt, ovelser, ovelse, velgovelser, meldtest, testbane, testbytt, rating, profil, profilteknikk, profiltester, testhistorikk, tatest, testregler, testfor, testresultat, testkveld, testgrenser, live, gaar, flytt, storskjerm, poeng, kamper, styr, bytt, oppsett };

const valg = {
  ...dynamiskValg, ...liveValg, ...hvemValg, ...spillereValg, ...arkivValg, ...pameldingValg, ...flereValg, ...treningValg, ...ukeValg, ...poengValg, ...kamperValg, ...teknikkValg, ...profilValg, ...tvValg, ...styrValg, ...endreValg, ...delerValg, ...testValg, ...testbaneValg, ...grupperValg, ...ovelserValg, ...underveisValg,
  pin: () => dialog(`<h2>Lås opp admin</h2>
    <div><label for="pin">PIN med seks siffer</label><input id="pin" class="pin" inputmode="numeric" maxlength="6" autocomplete="off" pattern="[0-9]*"></div>
    <button class="knapp hoved" type="submit">Lås opp</button>`, async f => {
    const pin = f.pin.value.trim();
    if (!/^\d{6}$/.test(pin)) throw brukerfeil('PIN-koden har seks siffer.');
    try { await data.laasOpp(pin); } catch (e) { f.pin.value = ''; throw e; }
    toast('Admin er låst opp på denne enheten');
  }),
  laas: async () => {
    try { await data.laas(); toast('Admin er låst'); } catch (e) { toast(feiltekst(e)); }
  },
  prov: () => location.reload(),
};

// Adressen er #skjerm eller #skjerm/spiller-id.
function gjeldende() {
  const [navn, id] = location.hash.slice(1).split('/');
  if (!Object.hasOwn(skjermer, navn)) return ['hjem'];
  try { return [navn, id && decodeURIComponent(id)]; } catch { return [navn]; }
}
// Sidene som gjelder én trening. Er flere lagt ut, går Tilbake til den treningen i stedet for forsiden.
const DAGSIDER = new Set(['aktivitet', 'sosial', 'teknikk', 'meld', 'del2', 'fordel', 'pameldt', 'pameldte', 'meldflere', 'trening', 'baner', 'grupper', 'bane', 'stilling', 'nivabane', 'nivaresultat', 'teknikkbane', 'teknikkslutt', 'teknikkbytt', 'velgovelser', 'meldtest', 'testbane', 'testbytt', 'live', 'gaar', 'flytt', 'poeng', 'kamper', 'styr', 'bytt', 'oppsett', 'startniva', 'finalen', 'banene', 'innstillinger']);
// Åpnes en side fra en av disse, går Tilbake dit i stedet for til forsiden eller Styr treningen.
const SAMLESIDER = new Set(['mer', 'innstillinger', 'banene']), kom = new Map();
function husk(navn, forrige) {
  if (!forrige || forrige === navn) return;
  if (SAMLESIDER.has(forrige) && kom.get(forrige) !== navn && navn !== 'styr') kom.set(navn, forrige);
  else if (['hjem', 'dag', 'styr'].includes(forrige)) kom.delete(navn);
}
let sist = null, skjemaFor = null;

function tegn() {
  folgMed();
  folgFase(gjeldende()[0]);
  folgUke(gjeldende()[0]);
  folgTester(...gjeldende());
  const [navn, id] = gjeldende(), sted = `${navn}/${id ?? ''}`;
  document.body.classList.toggle('tv', navn === 'storskjerm');
  if (tilstand.feil && !tilstand.spillere && navn !== 'storskjerm') {
    app.innerHTML = `<h1 class="stor">Open Play</h1><p>${esc(tilstand.feil)}</p><button class="knapp" data-gjor="prov">Prøv igjen</button>`;
    return;
  }
  // Nye data skal ikke forstyrre den som skriver i søkefeltet.
  const sok = document.getElementById('sok');
  if (navn === 'hvem' && sist === sted && sok) {
    document.getElementById('treff').innerHTML = treff(sok.value);
    return;
  }
  if (['testkveld', 'testgrenser'].includes(navn) && sist === sted && skriverTester()) return;
  if (navn === 'meldflere' && sist === sted && oppdaterFlere()) return;
  // Det samme gjelder treningsskjemaet. Det tegnes på nytt bare når det gjelder en annen trening.
  const skjema = ['trening', 'ny', 'ukedag'].includes(navn) ? `${tilstand.admin}/${tilstand.okt === undefined}/${navn === 'trening' ? tilstand.okt?.id : sted}` : null;
  if (skjema && skjema === skjemaFor && sist === sted) return;
  skjemaFor = skjema;

  const f = document.activeElement?.closest?.('#app [data-gjor]')?.dataset;
  // Åpnede runder i stillingen forblir åpne.
  const apne = sist === sted ? [...app.querySelectorAll('details')].map(d => d.open) : null;
  if (sist !== sted) husk(navn, sist?.split('/')[0]);
  let side = pauselinje(navn) + (DAGSIDER.has(navn) ? dagslinje(navn) : '') + skjermer[navn](id, sist !== sted);
  if (kom.has(navn)) side = side.replace(/<a class="ikon" href="#(hjem|styr)"/, `<a class="ikon" href="#${kom.get(navn)}"`);
  const her = DAGSIDER.has(navn);
  app.innerHTML = her && hentValgt() ? side.replaceAll('href="#hjem"', `href="#dag/${encodeURIComponent(hentValgt())}"`) : side;
  if (apne) app.querySelectorAll('details').forEach((d, i, alle) => { const f = i - (alle.length - apne.length); if (f >= 0) d.open = apne[f]; });
  if (sist !== null && sist !== sted) { if (navn !== 'kamper' || !visSist()) scrollTo(0, 0); app.focus({ preventScroll: true }); }
  // Samme knapp beholder fokus når skjermen tegnes på nytt.
  else if (f) [...app.querySelectorAll('[data-gjor]')].find(k => k.dataset.gjor === f.gjor && k.dataset.id === f.id && k.dataset.steg === f.steg)?.focus({ preventScroll: true });
  sist = sted;
}
tilstand.tegn = tegn;

app.addEventListener('click', e => {
  const el = e.target.closest('[data-gjor]');
  if (el) valg[el.dataset.gjor]?.(el);
});
app.addEventListener('input', e => {
  testInn(e.target);
  if (e.target.id === 'flersok') sokFlere(e.target.value);
  if (e.target.id === 'sok') document.getElementById('treff').innerHTML = treff(e.target.value);
});
app.addEventListener('change', e => { if (e.target.closest('#treningsskjema')) visTilpass(); });
app.addEventListener('submit', e => e.preventDefault());
addEventListener('hashchange', () => { document.getElementById('dialog').close(); velgFraAdressen(); });

const visNett = () => { document.getElementById('nettlinje').hidden = PROVEMODUS || navigator.onLine; };
addEventListener('online', visNett);
addEventListener('offline', visNett);
visNett();
document.getElementById('provelinje').hidden = !PROVEMODUS;

let lagret2 = null;   // det samme for del 2
let lagret;   // treningen slik den ligger i databasen, uten de automatiske banene
const karter = new Map(), lyttere = new Map();   // påmeldingene til hver åpne trening, og det som følger dem
let avlytt = null;
const rydd = () => {
  const { spillere: alle } = tilstand, t = tilstand, okt = lagret;
  t.kart = karter.get(okt?.id) ?? null;
  t.kart2 = karter.get(lagret2?.id) ?? null;
  t.pameldte = okt && t.kart && alle ? ryddPameldte(fordelt(okt, t.kart), alle, alene(okt)) : null;
  t.okt = medAutoBaner(lagret, t.pameldte);
  t.pameldte2 = lagret2 && t.kart2 && t.pameldte ? ryddPameldte(del2(okt, lagret2, t.pameldte, t.kart2), alle, alene(lagret2)) : null;
  t.okt2 = medAutoBaner(lagret2, t.pameldte2);
  t.fase = fase(t.okt, t.okt2, t.pameldte ?? []);
  for (const k of t.kvelder ?? []) k.pameldte = karter.has(k.okt.id) && alle ? ryddPameldte(fordelt(k.okt, karter.get(k.okt.id)), alle, alene(k.okt)) : null;
  tegn();
};
/** Setter treningen skjermene gjelder. Rundene hentes bare for den. */
function brukValgt() {
  if (!tilstand.kvelder) return tegn();
  const k = velgKveld(tilstand.kvelder, hentValgt(), treningsdag(new Date())), okt = k?.okt ?? null;
  if (hentValgt() && k?.id !== hentValgt()) settValgt(null);   // den er avsluttet
  tilstand.okt2 = lagret2 = k?.okt2 ?? null;
  const bytte = okt?.id !== tilstand.okt?.id;
  tilstand.okt = lagret = okt;
  if (bytte) {
    avlytt?.();
    tilstand.runder = null;
    avlytt = okt ? data.lyttRunder(okt.id, runder => {
      tilstand.runder = { sosial: runder.filter(r => r.sone === 'sosial'), niva: runder.filter(r => r.sone === 'niva') };
      tegn();
    }, feilet) : null;
  }
  rydd();
}
/** #dag/id velger en trening. Forsiden og storskjermen gjelder alltid den som er i gang, eller den neste. */
function velgFraAdressen() {
  const [navn, id] = gjeldende();
  if (navn === 'dag') settValgt(id ?? null);
  if (navn === 'hjem' || navn === 'storskjerm') settValgt(null);
  brukValgt();
}
function nyeOkter(okter) {
  const ider = new Set(okter.map(o => o.id));
  for (const [id, av] of lyttere) if (!ider.has(id)) { av(); lyttere.delete(id); karter.delete(id); }
  tilstand.kvelder = samleKvelder(okter.map(dagens));
  brukValgt();
  for (const id of ider) if (!lyttere.has(id)) {
    lyttere.set(id, () => {});
    lyttere.set(id, data.lyttPameldinger(id, kart => { karter.set(id, dagensKart(kart)); rydd(); }, feilet));
  }
}
const feilet = e => { tilstand.feil = feiltekst(e); tegn(); };
velgFraAdressen();
try {
  await data.start();
  data.lyttAdmin(admin => { if (admin !== tilstand.admin) { tilstand.admin = admin; tegn(); } });
  data.lyttSpillere(liste => { tilstand.alle = liste; tilstand.spillere = liste.filter(s => s.aktiv); tilstand.feil = null; rydd(); }, feilet);
  data.lyttOkter(nyeOkter, feilet);
} catch (e) { feilet(e); }
