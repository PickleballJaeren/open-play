// Oppstart, navigasjon og kobling mellom data og skjermer.
import { data, PROVEMODUS } from './data.js';
import { tilstand } from './tilstand.js';
import { dialog, toast, feiltekst, brukerfeil, esc } from './ui.js';
import { hjem } from './skjerm-hjem.js';
import { hvem, treff, hvemValg } from './skjerm-hvem.js';
import { spillere, spillereValg } from './skjerm-spillere.js';

const app = document.getElementById('app');
const skjermer = { hjem, hvem, spillere };

const valg = {
  ...hvemValg, ...spillereValg,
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

const gjeldende = () => (skjermer[location.hash.slice(1)] ? location.hash.slice(1) : 'hjem');
let sist = null;

function tegn() {
  const navn = gjeldende();
  if (tilstand.feil && !tilstand.spillere) {
    app.innerHTML = `<h1 class="stor">Open Play</h1><p>${esc(tilstand.feil)}</p><button class="knapp" data-gjor="prov">Prøv igjen</button>`;
    return;
  }
  // Nye data skal ikke forstyrre den som skriver i søkefeltet.
  const sok = document.getElementById('sok');
  if (navn === 'hvem' && sist === 'hvem' && sok) {
    document.getElementById('treff').innerHTML = treff(sok.value);
    return;
  }
  app.innerHTML = skjermer[navn]();
  if (sist !== null && sist !== navn) { scrollTo(0, 0); app.focus({ preventScroll: true }); }
  sist = navn;
}

app.addEventListener('click', e => {
  const el = e.target.closest('[data-gjor]');
  if (el) valg[el.dataset.gjor]?.(el);
});
app.addEventListener('input', e => {
  if (e.target.id === 'sok') document.getElementById('treff').innerHTML = treff(e.target.value);
});
addEventListener('hashchange', () => { document.getElementById('dialog').close(); tegn(); });

const visNett = () => { document.getElementById('nettlinje').hidden = PROVEMODUS || navigator.onLine; };
addEventListener('online', visNett);
addEventListener('offline', visNett);
visNett();
document.getElementById('provelinje').hidden = !PROVEMODUS;

tegn();
const feilet = e => { tilstand.feil = feiltekst(e); tegn(); };
try {
  await data.start();
  data.lyttAdmin(admin => { if (admin !== tilstand.admin) { tilstand.admin = admin; tegn(); } });
  data.lyttSpillere(liste => { tilstand.spillere = liste; tilstand.feil = null; tegn(); }, feilet);
} catch (e) { feilet(e); }

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn('[Open Play] Uten offline-støtte:', e));
