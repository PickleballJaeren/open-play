// Små byggeklosser for skjermene.
import { brukerfeil } from './feil.js';
export { brukerfeil };

const TEGN = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = v => String(v ?? '').replace(/[&<>"']/g, t => TEGN[t]);

const IKONER = {
  tilbake: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  videre: '<path d="M9 6l6 6-6 6"/>',
  laas: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  apen: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>',
};
export const ikon = navn => `<svg viewBox="0 0 24 24" aria-hidden="true">${IKONER[navn]}</svg>`;

export const topp = (tittel, under, til = '#hjem') => `
  <header class="topp"><a class="ikon" href="${til}" aria-label="Tilbake">${ikon('tilbake')}</a>
  <div><h1>${esc(tittel)}</h1><div class="dempet liten">${esc(under)}</div></div></header>`;

/**
 * Husker hvor en side ble åpnet fra, når Tilbake skal gå dit. kilder er sidene som teller, så turen innom undersider ikke gjør det.
 * Gir en funksjon med adressen, eller ellers når ingen av dem er brukt.
 */
export function apnetFra(side, kilder, ellers) {
  let til = ellers;
  addEventListener('hashchange', e => {
    const fra = new URL(e.oldURL).hash || '#hjem';
    if (side.test(new URL(e.newURL).hash) && kilder.test(fra)) til = fra;
  });
  return () => til;
}

let toastTid;
export function toast(tekst) {
  const el = document.getElementById('toast');
  el.textContent = tekst;
  el.classList.add('vis');
  clearTimeout(toastTid);
  toastTid = setTimeout(() => el.classList.remove('vis'), 3200);
}

/**
 * Åpner en dialog med et skjema. send(form) kjøres ved innsending. Kaster den
 * en feil, vises meldingen i dialogen og den blir stående, så ingenting går tapt.
 */
export function dialog(innhold, send) {
  const d = document.getElementById('dialog');
  d.innerHTML = `<form>${innhold}<p class="feil" role="alert"></p>
    <button class="knapp" type="button" data-lukk>Avbryt</button></form>`;
  const form = d.querySelector('form'), feil = d.querySelector('.feil');
  form.insertBefore(feil, form.querySelector('[type=submit]') ?? feil);
  d.querySelector('[data-lukk]').onclick = () => d.close();
  d.onclick = e => { if (e.target === d) d.close(); };
  form.onsubmit = async e => {
    e.preventDefault();
    const knapper = [...form.querySelectorAll('button')].filter(k => !k.disabled);
    knapper.forEach(k => { k.disabled = true; });
    feil.textContent = '';
    try {
      await send(form, e.submitter);
      if (d.open && d.contains(form)) d.close();
    } catch (f) {
      feil.textContent = feiltekst(f);
    } finally {
      knapper.forEach(k => { k.disabled = false; });
    }
  };
  if (!d.open) d.showModal();
  return form;
}

/** Bekreftelse for det som ikke kan angres: ordet SLETT må skrives før jobben kjøres. */
export function dialogSlett(innhold, knapp, jobb) {
  return dialog(`${innhold}<p><strong>Dette kan ikke angres.</strong></p>
    <div><label for="ord">Skriv SLETT for å bekrefte</label><input id="ord" autocomplete="off" autocapitalize="characters" spellcheck="false"></div>
    <button class="knapp fare" type="submit">${knapp}</button>`, async f => {
    if (f.ord.value.trim().toUpperCase() !== 'SLETT') throw brukerfeil('Skriv ordet SLETT i feltet.');
    await jobb(f);
  });
}

/** Feil fra Firebase er på engelsk. Bare meldinger vi har skrevet selv vises som de er. */
export function feiltekst(f) {
  if (f?.tilBruker) return f.message;
  console.error('[Open Play]', f);
  if (!navigator.onLine || /unavailable|network/.test(f?.code ?? '')) return 'Ingen kontakt med serveren. Sjekk nettet og prøv igjen.';
  if (/permission-denied/.test(f?.code ?? '')) return 'Du har ikke tilgang til dette. Lås opp admin på nytt.';
  return 'Noe gikk galt. Prøv igjen.';
}

/** Kjører en lagring fra en knapp: sperrer dobbelttrykk og viser feil nederst. Gir true når det gikk bra. */
export async function lagre(knapp, jobb) {
  knapp.disabled = true;
  try { await jobb(); return true; } catch (e) { toast(feiltekst(e)); return false; } finally { knapp.disabled = false; }
}
