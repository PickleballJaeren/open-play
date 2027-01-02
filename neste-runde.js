// Starter neste runde 15 sekunder etter at alle banene i aktiviteten er ferdige.
// Alle telefoner som har appen åpen teller ned. Den første lager runden, og databasen stopper resten.
import { tilstand } from './tilstand.js';
import { data } from './data.js';
import { sonenavn, datotekst } from './pamelding.js';
import { numreI } from './autobaner.js';
import { erFerdig, kanStoppes } from './runde.js';
import { trekkRunde } from './americano.js';
import { trekkDynamisk, faseFor } from './dynamisk.js';
import { trekkGrupper, gruppehindring } from './nivagrupper.js';
import { nesteNiva, ratingTil } from './nivaspill.js';
import { annenStartet } from './treninger.js';
import { brukerfeil } from './feil.js';

const VENT = 15000;   // tid til å rette en feil
const ur = { sosial: { pa: null }, niva: { pa: null } };
let klokke = null;

/** Navnene i treningen som pågår. Americano heter Nivå Americano når den er delt i nivåer. */
export const NAVN = { get sosial() { return sonenavn('sosial', tilstand.okt); }, niva: 'Nivåspill', teknikk: 'Teknikk', test: 'Ferdighetstest' };
export const runderI = sone => tilstand.runder?.[sone] ?? [];
export const rating = id => ratingTil(tilstand.spillere?.find(s => s.id === id));
const med = sone => tilstand.pameldte?.filter(p => p.sone === sone) ?? [];
const baner = sone => numreI(tilstand.okt)[sone];

/** Hvorfor det ikke kan settes opp en runde, eller null. grupper gjelder Nivå Americano, og kan være et utkast. */
export function hindring(sone, grupper = tilstand.okt?.grupper) {
  if (med(sone).length < 4) return 'Det må være minst fire spillere.';
  if (!baner(sone).length) return `${NAVN[sone]} har ingen baner. Gå til Baner og poeng.`;
  return sone === 'sosial' && tilstand.okt.delt ? gruppehindring(grupper, med(sone), !!tilstand.okt.sosial) : null;
}
/** Neste runde slik den blir med spillerne og banene akkurat nå, eller null. */
export function trekk(sone, grupper = tilstand.okt?.grupper) {
  if (hindring(sone, grupper)) return null;
  const { format } = tilstand.okt;
  return sone === 'niva'
    ? nesteNiva(med(sone), runderI(sone), baner(sone), { poeng: format.poengNiva, format: format.niva, rating })
    : tilstand.okt.dynamisk ? trekkDynamisk(med(sone), runderI(sone), baner(sone), tilstand.okt.dynamisk, rating)
    : tilstand.okt.delt ? trekkGrupper(med(sone), runderI(sone), baner(sone), format.poengSosial, grupper)
    : trekkRunde(med(sone), runderI(sone), baner(sone), format.poengSosial);
}

/**
 * Hvorfor neste runde ikke starter av seg selv: 'slutt' når runden er den siste, eller 'finale' når admin skal se på banene
 * før finalerundene i Dynamisk Americano. Ellers null. Mens runden pågår, er det bare 'slutt' som er bestemt (naa = true gir svaret på forhånd).
 */
export function stopp(sone, naa = false) {
  const { okt } = tilstand, r = runderI(sone).at(-1);
  if (!r || okt?.[sone]?.status !== 'spiller') return null;
  if (okt[sone].siste) return 'slutt';
  if (sone !== 'sosial' || !okt.dynamisk) return null;
  const neste = faseFor(okt.dynamisk, r.nr + 1);
  return !neste ? 'slutt' : neste === 3 && r.fase !== 3 && (naa || erFerdig(r)) ? 'finale' : null;
}

/** Siste ball i Americano: nok baner er ferdige, så resten stopper etter ballvekslingen. Har admin krysset av for siste runde, spilles den ferdig. */
export const sisteBallNaa = r => r?.sone === 'sosial' && kanStoppes(r) && !erFerdig(r) && !tilstand.okt?.sosial?.siste;

/** Stopper starten når en annen trening er startet og ikke avsluttet. */
export function krevAlene() {
  const { okt, kvelder } = tilstand, annen = annenStartet(kvelder ?? [], okt.kveld ?? okt.id);
  if (annen) throw brukerfeil(`${datotekst(annen.okt.dato)} er startet, men ikke avsluttet. Avslutt den treningen først, så ratingen blir riktig.`);
}

/** Sekunder til neste runde, eller null når det ikke telles ned. */
export const sekunder = sone => (ur[sone].pa ? Math.max(0, Math.ceil((ur[sone].frist - Date.now()) / 1000)) : null);
export const nedtelling = sone => `<span data-ned="${sone}">${sekunder(sone)}</span>`;

async function tikk() {
  document.querySelectorAll('[data-ned]').forEach(el => { el.textContent = sekunder(el.dataset.ned) ?? ''; });
  for (const [sone, u] of Object.entries(ur)) {
    if (!u.pa || Date.now() < u.frist || u.opptatt) continue;
    u.opptatt = true;
    try {
      const runde = trekk(sone);
      if (runde) await data.nesteRunde(tilstand.okt.id, runde);
    } catch (e) { console.warn('[Open Play] Neste runde ble ikke laget, prøver igjen:', e); }
    u.frist = Date.now() + 5000;
    u.opptatt = false;
  }
}

/** Kalles når data endrer seg. Rettes en kamp, starter nedtellingen på nytt. */
export function folgMed() {
  const { okt } = tilstand;
  for (const [sone, u] of Object.entries(ur)) {
    const r = runderI(sone).at(-1);
    if (!r || okt?.[sone]?.status !== 'spiller' || stopp(sone) || !erFerdig(r) || hindring(sone)) { u.pa = null; continue; }
    const n = `${okt.id}/${r.id}/${JSON.stringify(Object.keys(r.resultat).sort().map(k => [k, r.resultat[k].a, r.resultat[k].b]))}`;
    if (n === u.pa) continue;
    u.pa = n;
    // Litt ulik frist per telefon, så ikke alle spør databasen i samme øyeblikk.
    u.frist = Date.now() + VENT + Math.random() * 800;
  }
  const trengs = Object.values(ur).some(u => u.pa);
  if (trengs && !klokke) klokke = setInterval(tikk, 500);
  if (!trengs) { clearInterval(klokke); klokke = null; }
}
