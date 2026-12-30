// Admin: melde på mange spillere til samme aktivitet i én omgang.
import { esc, topp, toast, dialog, lagre, brukerfeil } from './ui.js';
import { tilstand } from './tilstand.js';
import { data } from './data.js';
import { navnefeil, ryddNavn, sokSpillere } from './navn.js';
import { settInnNye, settInnAmericano } from './skjerm-underveis.js';
import { SONER, OVELSER, finn, sonenavn } from './pamelding.js';
import { KOMMER, bestemt, standard, erStartet } from './deler.js';

let sone = null, ovelse = null, sok = '';
const valgt = new Set();

const ledige = () => tilstand.spillere.filter(s => !tilstand.pameldte.some(p => p.id === s.id));
/** Bestemmer admin, og ikke har satt én aktivitet for alle, meldes de bare på kvelden og fordeles etterpå. */
const bareKommer = () => tilstand.fase === 'pause' || (bestemt(tilstand.okt) && tilstand.okt.soner.length !== 1 && !erStartet(tilstand.okt));
const klar = () => bareKommer() || sone && (sone !== 'teknikk' || ovelse);

function aktiviteter() {
  if (bareKommer()) return '<p class="dempet">Du fordeler spillerne på aktiviteter etterpå.</p>';
  const { okt } = tilstand, knapp = (gjor, x, naa, klasse) => `<button class="${klasse}" data-gjor="${gjor}" data-id="${x.id}" aria-pressed="${x.id === naa}">${x.navn}</button>`;
  return `<div class="fliser" role="group" aria-label="Aktivitet">${SONER.filter(s => okt.soner.includes(s.id)).map(s => knapp('flereSone', { ...s, navn: sonenavn(s.id, okt) }, sone, `flis ${s.id}flis`)).join('')}</div>
    ${sone === 'teknikk' ? `<h3>Hvilken kategori?</h3><div class="fliser" role="group" aria-label="Kategori">${OVELSER.filter(o => okt.ovelser.includes(o.id)).map(o => knapp('flereOvelse', o, ovelse, 'flis teknikkflis')).join('')}</div>` : ''}
    ${sone === 'sosial' && !okt.delt && !okt.dynamisk ? '<p class="dempet liten">Alle blir satt til Miks meg. Par og faste grupper melder du på én om gangen.</p>' : ''}${sone === 'test' ? '<p class="dempet liten">Appen setter dem sammen to og to, etter rating.</p>' : ''}`;
}
function liste() {
  const alle = ledige(), treff = sokSpillere(alle, sok);
  if (!alle.length) return '<li class="dempet">Alle registrerte spillere er alt påmeldt.</li>';
  return treff.map(s => `<li><button class="valg avkrysning" data-gjor="flereVelg" data-id="${esc(s.id)}" aria-pressed="${valgt.has(s.id)}"><i aria-hidden="true">${valgt.has(s.id) ? '✓' : ''}</i><span class="vokser">${esc(s.navn)}</span></button></li>`).join('') || '<li class="dempet">Ingen treff.</li>';
}
function bunn() {
  const n = valgt.size, hvor = bareKommer() ? 'treningen' : klar() ? (sone === 'teknikk' ? finn(OVELSER, ovelse).navn : sonenavn(sone, tilstand.okt)) : null;
  const tekst = !hvor ? (sone ? 'Velg kategori' : 'Velg aktivitet') : n ? `Meld på ${n} til ${hvor}` : 'Kryss av spillere';
  return `<button class="knapp hoved" data-gjor="flereMeld" ${hvor && n ? '' : 'disabled'}>${tekst}</button>`;
}

export function meldflere(_, ny) {
  const { admin, okt, pameldte, spillere } = tilstand;
  if (!admin) return `${topp('Meld på flere', 'Bare for admin')}<p>Lås opp admin på forsiden for å se denne siden.</p>`;
  if (okt === null) return `${topp('Meld på flere', '')}<p>Ingen trening er åpnet.</p>`;
  if (!okt || !pameldte || !spillere) return `${topp('Meld på flere', '', '#pameldte')}<p class="laster">Henter …</p>`;
  if (ny) { valgt.clear(); sok = ''; }
  rens();
  return `${topp('Meld på flere', bareKommer() ? 'Kryss av dem som er her' : tilstand.okt2 ? 'Velg aktivitet i del 1, og kryss av dem som er her' : 'Velg aktivitet, og kryss av dem som er her', '#pameldte')}
  <div class="stabel" id="flereaktivitet">${aktiviteter()}</div>
  <div><label for="flersok">Søk etter navn</label><input id="flersok" type="search" autocomplete="off" value="${esc(sok)}"></div>
  <ul class="liste" id="flereliste">${liste()}</ul>
  <button class="knapp" data-gjor="flereNy">Legg til ny spiller</button>
  <div class="bunn festet" id="flerebunn">${bunn()}</div>`;
}

/** Fjerner valg som ikke gjelder lenger, for eksempel når noen har meldt seg på selv i mellomtiden. */
function rens() {
  const { okt } = tilstand, kan = new Set(ledige().map(s => s.id));
  for (const id of valgt) if (!kan.has(id)) valgt.delete(id);
  if (!okt.soner.includes(sone)) sone = okt.soner.length === 1 ? okt.soner[0] : null;
  if (!okt.ovelser.includes(ovelse)) ovelse = okt.ovelser.length === 1 ? okt.ovelser[0] : null;
}

/** Tegner alt unntatt søkefeltet, så den som skriver ikke blir forstyrret. Gir false når siden må tegnes helt. */
export function oppdaterFlere() {
  const felt = document.getElementById('flersok');
  if (!felt || !tilstand.admin || !tilstand.okt || !tilstand.pameldte) return false;
  rens();
  const f = document.activeElement?.dataset;
  for (const [id, html] of [['flereaktivitet', aktiviteter()], ['flereliste', liste()], ['flerebunn', bunn()]]) document.getElementById(id).innerHTML = html;
  if (f?.gjor && !document.activeElement?.dataset?.gjor) document.querySelector(`[data-gjor="${f.gjor}"][data-id="${CSS.escape(f.id ?? '')}"]`)?.focus({ preventScroll: true });
  return true;
}
export function sokFlere(verdi) { sok = verdi; document.getElementById('flereliste').innerHTML = liste(); }
function tomSok() { sok = ''; document.getElementById('flersok').value = ''; }

export const flereValg = {
  flereSone: el => { sone = el.dataset.id; tilstand.tegn(); },
  flereOvelse: el => { ovelse = el.dataset.id; tilstand.tegn(); },
  flereVelg: el => {
    const { id } = el.dataset;
    if (!valgt.delete(id)) valgt.add(id);
    // Etter et søk er neste spiller som regel en annen, så feltet tømmes og er klart igjen.
    if (sok) { tomSok(); document.getElementById('flersok').focus({ preventScroll: true }); }
    tilstand.tegn();
  },
  flereNy: () => dialog(`<h2>Legg til ny spiller</h2>
    <div><label for="navn">Fornavn og etternavn</label><input id="navn" maxlength="60" autocomplete="off" value="${esc(ryddNavn(sok))}"></div>
    <button class="knapp hoved" type="submit">Legg til</button>`, async f => {
    const feil = navnefeil(f.navn.value);
    if (feil) throw brukerfeil(feil);
    let id;
    // Står navnet alt i listen, krysses den spilleren av i stedet.
    try { id = await data.leggTilSpiller(f.navn.value); } catch (e) { if (!e.finnes) throw e; id = e.finnes; }
    if (tilstand.pameldte.some(p => p.id === id)) throw brukerfeil('Spilleren er alt påmeldt.');
    tomSok();
    // Listen fra databasen kan komme et øyeblikk senere, så vi venter til spilleren er der.
    for (let i = 0; i < 20 && !tilstand.spillere.some(s => s.id === id); i++) await new Promise(r => setTimeout(r, 100));
    valgt.add(id);
    tilstand.tegn();
  }),
  flereMeld: async el => {
    const ider = [...valgt], valg = bareKommer() ? { sone: KOMMER, maate: null, ovelse: null } : standard(sone, ovelse);
    let n = 0;
    if (!await lagre(el, async () => { n = await data.meldPaFlere(tilstand.okt.id, ider, valg); })) return;
    if (valg.sone === 'niva') settInnNye(ider); else if (valg.sone === 'sosial') settInnAmericano(ider);
    valgt.clear();
    toast(`${n} ${n === 1 ? 'spiller' : 'spillere'} er påmeldt`);
    location.hash = '#pameldte';
  },
};
