// Oppstart, navigasjon og kobling mellom data og skjermer.
import { data, PROVEMODUS } from './data.js';
import { tilstand } from './tilstand.js';
import { dialog, toast, feiltekst, brukerfeil, esc } from './ui.js';
import { hjem } from './skjerm-hjem.js';
import { hvem, treff, hvemValg } from './skjerm-hvem.js';
import { spillere, fjernede, spillereValg } from './skjerm-spillere.js';
import { arkiv, arkivValg } from './skjerm-arkiv.js';
import { aktivitet, sosial, teknikk, meldtest, pameldt, pameldte, pameldingValg } from './skjerm-pamelding.js';
import { meldflere, oppdaterFlere, sokFlere, flereValg } from './skjerm-flere.js';
import { trening, baner, treningValg } from './skjerm-trening.js';
import { bane, stilling } from './skjerm-bane.js';
import { nivabane, nivaresultat } from './skjerm-niva.js';
import { teknikkbane, teknikkslutt, teknikkbytt, teknikkValg } from './skjerm-teknikk.js';
import { testbane, testbytt, folgTester, testbaneValg } from './skjerm-testbane.js';
import { rating } from './skjerm-rating.js';
import { storskjerm, tvValg } from './skjerm-tv.js';
import { profil, profilteknikk, profilValg } from './skjerm-profil.js';
import { profiltester, testhistorikk, tatest, testregler, testfor, testresultat, testkveld, testgrenser, skriverTester, testInn, testValg } from './skjerm-tester.js';
import { poeng, poengValg } from './skjerm-poeng.js';
import { styr, styrValg } from './skjerm-styr.js';
import { bytt, oppsett, endreValg } from './skjerm-endre.js';
import { ovelser, ovelse, velgovelser, ovelserValg } from './skjerm-ovelser.js';
import { gaar, flytt, underveisValg } from './skjerm-underveis.js';
import { live } from './skjerm-live.js';
import { medAutoBaner } from './autobaner.js';
import { grupper, grupperValg } from './skjerm-grupper.js';
import { folgMed } from './neste-runde.js';
import { ryddPameldte, dagens, dagensKart } from './pamelding.js';
import { fordelt, del2, fase } from './deler.js';
import { meld, del2side, fordel, meldside, pauselinje, folgFase, delerValg } from './skjerm-deler.js';

const app = document.getElementById('app');
const skjermer = { hjem, hvem, spillere, fjernede, arkiv, aktivitet: (id, ny) => (meldside() === 'meld' ? meld(id, ny) : aktivitet(id)), sosial, teknikk, meld, del2: del2side, fordel, pameldt, pameldte, meldflere, trening, baner, grupper, bane, stilling, nivabane, nivaresultat, teknikkbane, teknikkslutt, teknikkbytt, ovelser, ovelse, velgovelser, meldtest, testbane, testbytt, rating, profil, profilteknikk, profiltester, testhistorikk, tatest, testregler, testfor, testresultat, testkveld, testgrenser, live, gaar, flytt, storskjerm, poeng, styr, bytt, oppsett };

const valg = {
  ...hvemValg, ...spillereValg, ...arkivValg, ...pameldingValg, ...flereValg, ...treningValg, ...poengValg, ...teknikkValg, ...profilValg, ...tvValg, ...styrValg, ...endreValg, ...delerValg, ...testValg, ...testbaneValg, ...grupperValg, ...ovelserValg, ...underveisValg,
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
let sist = null, skjemaFor = null;

function tegn() {
  folgMed();
  folgFase(gjeldende()[0]);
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
  const skjema = navn === 'trening' ? `${tilstand.admin}/${tilstand.okt === undefined}/${tilstand.okt?.id}` : null;
  if (skjema && skjema === skjemaFor && sist === sted) return;
  skjemaFor = skjema;

  const f = document.activeElement?.closest?.('#app [data-gjor]')?.dataset;
  // Åpnede runder i stillingen forblir åpne.
  const apne = sist === sted ? [...app.querySelectorAll('details')].map(d => d.open) : null;
  app.innerHTML = pauselinje(navn) + skjermer[navn](id, sist !== sted);
  if (apne) app.querySelectorAll('details').forEach((d, i, alle) => { const f = i - (alle.length - apne.length); if (f >= 0) d.open = apne[f]; });
  if (sist !== null && sist !== sted) { scrollTo(0, 0); app.focus({ preventScroll: true }); }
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
app.addEventListener('submit', e => e.preventDefault());
addEventListener('hashchange', () => { document.getElementById('dialog').close(); tegn(); });

const visNett = () => { document.getElementById('nettlinje').hidden = PROVEMODUS || navigator.onLine; };
addEventListener('online', visNett);
addEventListener('offline', visNett);
visNett();
document.getElementById('provelinje').hidden = !PROVEMODUS;

tegn();
let lagret;   // treningen slik den ligger i databasen, uten de automatiske banene
const rydd = () => {
  const { okt2, kart, kart2, spillere: alle } = tilstand, t = tilstand, okt = lagret;
  t.pameldte = okt && kart && alle ? ryddPameldte(fordelt(okt, kart), alle, okt.delt) : null;
  t.okt = medAutoBaner(lagret, t.pameldte);
  t.pameldte2 = okt2 && kart2 && t.pameldte ? ryddPameldte(del2(okt, okt2, t.pameldte, kart2), alle, okt2.delt) : null;
  t.fase = fase(t.okt, okt2, t.pameldte ?? []);
  tegn();
};
let avlytt = [], avlytt2 = null;
function nyOkt(...begge) {
  const [okt, okt2] = begge.map(dagens);
  const bytte = okt?.id !== tilstand.okt?.id;
  if (okt2?.id !== tilstand.okt2?.id) {
    avlytt2?.();
    tilstand.kart2 = null;
    tilstand.okt2 = okt2;
    avlytt2 = okt2 ? data.lyttPameldinger(okt2.id, kart => { tilstand.kart2 = dagensKart(kart); rydd(); }, feilet) : null;
  }
  tilstand.okt2 = okt2;
  tilstand.okt = lagret = okt;
  if (bytte) {
    avlytt.forEach(av => av());
    tilstand.kart = tilstand.pameldte = tilstand.runder = null;
    avlytt = okt ? [
      data.lyttPameldinger(okt.id, kart => { tilstand.kart = dagensKart(kart); rydd(); }, feilet),
      data.lyttRunder(okt.id, runder => {
        tilstand.runder = { sosial: runder.filter(r => r.sone === 'sosial'), niva: runder.filter(r => r.sone === 'niva') };
        tegn();
      }, feilet),
    ] : [];
  }
  rydd();
}
const feilet = e => { tilstand.feil = feiltekst(e); tegn(); };
try {
  await data.start();
  data.lyttAdmin(admin => { if (admin !== tilstand.admin) { tilstand.admin = admin; tegn(); } });
  data.lyttSpillere(liste => { tilstand.alle = liste; tilstand.spillere = liste.filter(s => s.aktiv); tilstand.feil = null; rydd(); }, feilet);
  data.lyttOkt(nyOkt, feilet);
} catch (e) { feilet(e); }

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn('[Open Play] Uten offline-støtte:', e));
