import { KLUBB } from './konfig.js';
import { esc, ikon } from './ui.js';
import { tilstand } from './tilstand.js';
import { hentMeg } from './lager.js';
import { SONER, sonenavn, datotekst, klokke, banetekst } from './pamelding.js';
import { synligeBaner } from './autobaner.js';
import { livelenke } from './skjerm-live.js';
import { NAVN } from './neste-runde.js';
import { valgtekst, makkerkort } from './skjerm-pamelding.js';
import { harPlan, tidslinje, planvarsel } from './skjerm-deler.js';
import { bestemt } from './deler.js';

/** Knapp til banen, stillingen eller resultatet når aktiviteten er startet. */
function status(sone, okt, min) {
  if (!okt[sone]) return '';
  const min_ = min?.sone === sone, ferdig = okt[sone].status === 'ferdig';
  const til = { sosial: ['bane', 'stilling'], niva: ['nivabane', 'nivaresultat'], teknikk: ['teknikkbane', 'teknikkbane'], test: ['testbane', 'testbane'] }[sone][min_ && !ferdig ? 0 : 1];
  return `<a class="knapp ${min_ ? 'hoved' : ''}" href="#${til}">${min_ ? (ferdig ? 'Se resultatet' : 'Se banen min') : `${NAVN[sone]}: ${ferdig ? 'resultat' : 'se banene'}`}</a>`;
}

/** Livetabellen for aktiviteten spilleren er med i, ellers for alle som er i gang. */
const livetabeller = min => { const egen = min && livelenke(min.sone, true); return egen || ['niva', 'sosial'].map(s => livelenke(s, true)).join(''); };

/** Kvelden når den har to deler, eller når admin bestemmer. */
function kveld(meg) {
  const { okt, okt2, pameldte, pameldte2, admin, fase } = tilstand;
  if (!pameldte || (okt2 && !pameldte2)) return '<section class="kort"><p class="dempet">Henter treningen …</p></section>';
  const min = meg && pameldte.find(p => p.id === meg.id), pause = fase === 'pause' || fase === 'klar';
  const kan = okt.apen || admin, tilDel2 = min && pause;
  return `${min ? planvarsel(min) : ''}<section class="kort stabel"><div><h2>${esc(datotekst(okt.dato))}</h2>
      <p class="dempet">${klokke(okt.fra)}–${klokke(okt.til)} · <a class="lenketekst" href="#pameldte">${pameldte.length} kommer</a> · ${okt.baner} ${okt.baner === 1 ? 'bane' : 'baner'}</p></div>
    ${tidslinje(min)}
    ${tilDel2 ? `<a class="knapp hoved" href="#del2">${fase === 'pause' && !bestemt(okt2) ? 'Velg til del 2' : 'Se del 2'}</a>` : ''}
    ${['sosial', 'niva', 'teknikk', 'test'].map(x => status(x, okt, tilDel2 ? null : min)).join('')}${livetabeller(min)}
    ${min ? `${makkerkort(min)}<a class="knapp ${pause || okt[min.sone] ? '' : 'hoved'}" href="#pameldt">Se påmeldingen min</a>`
    : meg ? (kan && fase !== 'pause' ? `<a class="knapp hoved" href="#${okt.del === 2 ? 'aktivitet' : 'meld'}">Meld deg på</a>` : '<p>Du er ikke påmeldt. Snakk med admin hvis du vil være med.</p>') : ''}
  </section>`;
}

function trening(meg) {
  const { okt, pameldte, admin, feil } = tilstand;
  if (okt === undefined) return `<section class="kort"><p class="dempet">${feil ? esc(feil) : 'Henter treningen …'}</p></section>`;
  if (!okt) {
    return `<section class="kort stabel"><h2>Ingen trening er åpnet</h2>
      <p class="dempet">Når påmeldingen åpner, velger du her hvordan du vil spille.</p>
      ${admin ? '<a class="knapp hoved" href="#trening">Åpne påmelding</a>' : ''}</section>`;
  }
  if (harPlan()) return kveld(meg);
  const min = meg && pameldte?.find(p => p.id === meg.id);
  const baner = synligeBaner(okt);
  return `<section class="kort stabel"><div><h2>${esc(datotekst(okt.dato))}</h2>
      <p class="dempet">${klokke(okt.fra)}–${klokke(okt.til)} · ${okt.baner} ${okt.baner === 1 ? 'bane' : 'baner'}${okt.apen ? '' : ' · påmeldingen er stengt'}</p></div>
    <a class="soner" href="#pameldte" aria-label="Se hvem som kommer">${SONER.filter(s => okt.soner.includes(s.id)).map(s => `<span class="sone ${s.id}"><b>${pameldte ? pameldte.filter(p => p.sone === s.id).length : '–'}</b>${sonenavn(s.id, okt)}${baner[s.id].length ? `<small>${banetekst(baner[s.id])}</small>` : ''}</span>`).join('')}</a>
    ${['sosial', 'niva', 'teknikk', 'test'].map(x => status(x, okt, min)).join('')}${livetabeller(min)}
    ${min ? `<p>Du er påmeldt <strong>${min.med.length ? NAVN[min.sone] : esc(valgtekst(min))}</strong>.</p>${makkerkort(min)}<a class="knapp ${min && okt[min.sone] ? '' : 'hoved'}" href="#pameldt">Se påmeldingen min</a>`
    : meg && pameldte ? (okt.apen || admin ? '<a class="knapp hoved" href="#aktivitet">Meld deg på</a>' : '<p>Du er ikke påmeldt. Snakk med admin hvis du vil være med.</p>') : ''}
  </section>`;
}

export function hjem() {
  const { spillere, admin, okt } = tilstand;
  const meg = spillere?.find(s => s.id === hentMeg());
  return `
  <header class="rad"><div class="vokser"><h1 class="stor">Open Play</h1><div class="dempet liten">${esc(KLUBB.navn)}</div></div>
    <button class="ikon ring ${admin ? 'apen' : ''}" data-gjor="${admin ? 'laas' : 'pin'}" aria-label="${admin ? 'Lås admin' : 'Lås opp admin'}">${ikon(admin ? 'apen' : 'laas')}</button></header>
  ${meg ? `<div class="kort rad"><div class="vokser"><span class="dempet">Du er</span> <strong>${esc(meg.navn)}</strong></div>
    <a class="knapp smal" href="#hvem">Bytt</a></div>`
    : `<section class="kort stabel"><h2>Hvem er du?</h2><p>Finn navnet ditt i listen, eller legg det inn første gang.</p><a class="knapp hoved" href="#hvem">Velg deg selv</a></section>`}
  ${trening(meg)}
  ${meg ? `<a class="valg" href="#profil/${encodeURIComponent(meg.id)}"><span class="vokser">Min utvikling</span>${ikon('videre')}</a>` : ''}
  ${spillere?.some(s => s.rating !== undefined || s.teknikk) ? `<a class="valg" href="#rating"><span class="vokser">Ratinglister</span>${ikon('videre')}</a>` : ''}
  <a class="valg" href="#arkiv"><span class="vokser">Tidligere treninger</span>${ikon('videre')}</a>
  ${admin ? `<nav class="stabel" aria-label="Admin"><h2>Admin</h2>
    ${okt ? `<a class="valg" href="#styr"><span class="vokser">Styr treningen</span>${ikon('videre')}</a>
    <a class="valg" href="#pameldte"><span class="vokser">Påmeldte</span>${ikon('videre')}</a>
    <a class="valg" href="#baner"><span class="vokser">Fordel baner</span>${ikon('videre')}</a>
    <a class="valg" href="#trening"><span class="vokser">Endre treningen</span>${ikon('videre')}</a>` : ''}
    <a class="valg" href="#testkveld"><span class="vokser">Registrer tester</span>${ikon('videre')}</a>
    <a class="valg" href="#storskjerm"><span class="vokser">Storskjerm</span>${ikon('videre')}</a>
    <a class="valg" href="#spillere"><span class="vokser">Spillere</span>${ikon('videre')}</a></nav>` : ''}`;
}
