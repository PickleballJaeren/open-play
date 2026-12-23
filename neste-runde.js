// Starter neste runde i Sosial Americano 15 sekunder etter at alle banene er ferdige.
// Alle telefoner som har appen åpen teller ned. Den første lager runden, og databasen stopper resten.
import { tilstand } from './tilstand.js';
import { data } from './data.js';
import { banenumre } from './pamelding.js';
import { trekkRunde, erFerdig } from './americano.js';

const VENT = 15000;   // tid til å rette en feil
let venterPa = null, frist = 0, klokke = null, opptatt = false;

const med = () => tilstand.pameldte?.filter(p => p.sone === 'sosial') ?? [];
const baner = () => banenumre(tilstand.okt?.fordeling).sosial;

/** Hvorfor det ikke kan trekkes en runde, eller null. */
export function hindring() {
  if (!baner().length) return 'Sosial Americano har ingen baner. Gå til Fordel baner.';
  return med().length < 4 ? 'Det må være minst fire spillere.' : null;
}
export function trekk() {
  return hindring() ? null : trekkRunde(med(), tilstand.runder ?? [], baner(), tilstand.okt.format.poengSosial);
}

/** Sekunder til neste runde, eller null når det ikke telles ned. */
export const sekunder = () => (venterPa ? Math.max(0, Math.ceil((frist - Date.now()) / 1000)) : null);

function stopp() { clearInterval(klokke); klokke = venterPa = null; }

async function tikk() {
  const el = document.getElementById('nedtelling');
  if (el) el.textContent = sekunder();
  if (Date.now() < frist || opptatt) return;
  opptatt = true;
  try {
    const runde = trekk();
    if (runde) await data.nesteRunde(tilstand.okt.id, runde);
  } catch (e) { console.warn('[Open Play] Neste runde ble ikke laget, prøver igjen:', e); }
  frist = Date.now() + 5000;
  opptatt = false;
}

/** Kalles når data endrer seg. Rettes en kamp, starter nedtellingen på nytt. */
export function folgMed() {
  const { okt, runder } = tilstand, r = runder?.at(-1);
  if (!r || okt?.sosial?.status !== 'spiller' || okt.sosial.siste || !erFerdig(r) || hindring()) return stopp();
  const n = `${okt.id}/${r.id}/${JSON.stringify(Object.entries(r.resultat).map(([b, x]) => [b, x.a, x.b]))}`;
  if (n === venterPa) return;
  venterPa = n;
  // Litt ulik frist per telefon, så ikke alle spør databasen i samme øyeblikk.
  frist = Date.now() + VENT + Math.random() * 800;
  clearInterval(klokke);
  klokke = setInterval(tikk, 500);
}
