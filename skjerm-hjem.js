import { KLUBB } from './konfig.js';
import { esc, ikon, topp } from './ui.js';
import { tilstand } from './tilstand.js';
import { hentMeg } from './lager.js';
import { SONER, OVELSER, finn, sonenavn, datotekst, klokke, banetekst, utenRating, TELLER_IKKE } from './pamelding.js';
import { synligeBaner } from './autobaner.js';
import { livelenke } from './skjerm-live.js';
import { NAVN } from './neste-runde.js';
import { valgtekst, makkerkort, og } from './skjerm-pamelding.js';
import { harPlan, tidslinje, planvarsel } from './skjerm-deler.js';
import { bestemt, plantekst, KOMMER } from './deler.js';
import { erGammel, erIGang, treningsdag } from './treninger.js';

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

const INGEN = admin => `<section class="kort stabel"><h2>Ingen trening er lagt ut</h2>
      <p class="dempet">${admin ? 'Trykk på Legg ut treninger i admin-menyen nederst.' : 'Når påmeldingen åpner, velger du her hvordan du vil spille.'}</p></section>`;
function trening(meg) {
  const { okt, pameldte, admin, feil } = tilstand;
  if (okt === undefined) return `<section class="kort"><p class="dempet">${feil ? esc(feil) : 'Henter treningen …'}</p></section>`;
  if (!okt) {
    return INGEN(admin);
  }
  if (harPlan()) return kveld(meg);
  const min = meg && pameldte?.find(p => p.id === meg.id);
  const baner = synligeBaner(okt);
  return `<section class="kort stabel"><div><h2>${esc(datotekst(okt.dato))}</h2>
      <p class="dempet">${klokke(okt.fra)}–${klokke(okt.til)} · ${okt.baner} ${okt.baner === 1 ? 'bane' : 'baner'}${okt.apen ? '' : ' · påmeldingen er stengt'}</p></div>
    <a class="soner" href="#pameldte" aria-label="Se hvem som kommer">${SONER.filter(s => okt.soner.includes(s.id)).map(s => `<span class="sone ${s.id}"><b>${pameldte ? pameldte.filter(p => p.sone === s.id).length : '–'}</b>${sonenavn(s.id, okt)}${baner[s.id].length ? `<small>${banetekst(baner[s.id])}</small>` : ''}</span>`).join('')}</a>
    ${['sosial', 'niva', 'teknikk', 'test'].map(x => status(x, okt, min)).join('')}${livetabeller(min)}
    ${min ? `<p>Du er påmeldt <strong>${min.med.length ? NAVN[min.sone] : esc(valgtekst(min))}</strong>.${min.sone === 'niva' && utenRating(okt) ? ` ${TELLER_IKKE}.` : ''}</p>${makkerkort(min)}<a class="knapp ${min && okt[min.sone] ? '' : 'hoved'}" href="#pameldt">Se påmeldingen min</a>`
    : meg && pameldte ? (okt.apen || admin ? '<a class="knapp hoved" href="#aktivitet">Meld deg på</a>' : '<p>Du er ikke påmeldt. Snakk med admin hvis du vil være med.</p>') : ''}
  </section>`;
}

// ---------- Flere treninger ----------
const tid = o => `${klokke(o.fra)}–${klokke(o.til)}`;
const flere = () => (tilstand.kvelder?.length ?? 0) > 1;
const idag = () => treningsdag(new Date());

/** Det spilleren er påmeldt til, i én linje. Bygger på treningen i raden, ikke på den som er valgt. */
function minLinje(okt, p) {
  if (p.sone === KOMMER) return 'Du er påmeldt';
  const navn = id => tilstand.alle?.find(s => s.id === id)?.navn ?? 'ukjent';
  return `Du er påmeldt: ${sonenavn(p.sone, okt)}${p.sone === 'teknikk' && p.ovelse ? `, ${finn(OVELSER, p.ovelse).navn}` : ''}${p.med?.length ? ` med ${esc(og(p.med.map(navn)))}` : ''}`;
}
function rad({ id, okt, okt2, pameldte }, meg) {
  const min = meg && pameldte?.find(p => p.id === meg.id), plan = bestemt(okt) ? plantekst(okt) : SONER.filter(s => okt.soner.includes(s.id)).map(s => sonenavn(s.id, okt)).join(', ');
  return `<a class="valg dagrad" href="#dag/${encodeURIComponent(id)}"><span class="vokser"><strong>${esc(datotekst(okt.dato))}</strong><br><span class="dempet liten">${tid(okt)} · ${pameldte ? `${pameldte.length} kommer` : 'henter …'}${okt.apen ? '' : ' · påmeldingen er stengt'}<br>${okt2 ? `To deler: ${plan}, så ${plantekst(okt2).toLowerCase()}` : plan}</span>
    ${min ? `<br><span class="liten minpam">✓ ${minLinje(okt, min)}</span>` : ''}</span>${ikon('videre')}</a>`;
}
/** Linjen øverst på sidene til en trening, så ingen tar feil av dagen. */
export const dagslinje = navn => (flere() && tilstand.okt && !['aktivitet', 'meld'].includes(navn) ? `<p class="dagslinje">${esc(datotekst(tilstand.okt.dato))}, ${tid(tilstand.okt)}</p>` : '');

const lenke = (href, tekst, under = '') => `<a class="valg" href="${href}"><span class="vokser">${under ? `<strong>${tekst}</strong><br><span class="dempet liten">${under}</span>` : tekst}</span>${ikon('videre')}</a>`;
/** Alt som gjelder én trening, ligger på siden Styr treningen. */
const styring = () => {
  const { okt, okt2, pameldte } = tilstand, gang = ['niva', 'sosial', 'teknikk', 'test'].filter(s => okt[s]?.status === 'spiller');
  const under = gang.length ? `${og(gang.map(s => NAVN[s]))} pågår` : erIGang(okt) ? (okt2 || okt.del === 2 ? 'Del 2 er ikke startet' : 'Ingen aktivitet pågår') : `${pameldte ? `${pameldte.length} påmeldt, ` : ''}påmeldingen er ${okt.apen ? 'åpen' : 'stengt'}`;
  return lenke('#styr', 'Styr treningen', under);
};
/** Til admin når en trening har vært, men ikke er avsluttet. */
const paminnelse = () => (tilstand.kvelder ?? []).filter(k => erGammel(k, idag())).map(k => `<section class="kort stabel varselkort"><div><h3>${esc(datotekst(k.okt.dato))} er ikke avsluttet</h3>
    <p class="liten">${erIGang(k.okt) ? 'Avslutt den, så resultatene lagres og du kan starte neste trening.' : 'Den ble aldri startet. Avslutt den, så den forsvinner fra listen.'}</p></div><a class="knapp" href="#dag/${encodeURIComponent(k.id)}">Se treningen</a></section>`).join('');

/** #dag/id: én av treningene, slik forsiden viser den når det bare er én. */
export function dag(id) {
  const { spillere, admin, kvelder } = tilstand, k = kvelder?.find(x => x.id === id), meg = spillere?.find(s => s.id === hentMeg());
  if (kvelder && !k) return `${topp('Trening', '')}<p>Treningen er avsluttet.</p><a class="knapp" href="#arkiv">Tidligere treninger</a>`;
  if (!k || !tilstand.okt) return `${topp('Trening', '')}<p class="laster">Henter …</p>`;
  return `${topp(datotekst(k.okt.dato), tid(k.okt))}
  ${meg ? '' : '<section class="kort stabel"><h2>Hvem er du?</h2><p>Finn navnet ditt i listen, eller legg det inn første gang.</p><a class="knapp hoved" href="#hvem">Velg deg selv</a></section>'}
  ${trening(meg).replace(/<h2>[^<]*<\/h2>/, '')}
  ${admin ? `<nav class="stabel" aria-label="Admin"><h2>Admin</h2>${styring()}</nav>` : ''}`;
}

export function hjem() {
  const { spillere, admin, okt, kvelder } = tilstand;
  const meg = spillere?.find(s => s.id === hentMeg());
  // En trening som er i gang, vises med banene og livetabellen. De andre står som en liste.
  const naa = kvelder?.find(k => k.okt.id === okt?.id), gammel = naa && erGammel(naa, idag()), iGang = okt && !gammel && erIGang(okt);
  const liste = (kvelder ?? []).filter(k => !erGammel(k, idag()) && !(iGang && k === naa));
  const treningene = !flere() ? (gammel && !admin ? INGEN(admin) : trening(meg))
    : `${iGang ? trening(meg) : ''}${liste.length ? `<section class="stabel"><h2>${iGang ? 'Neste treninger' : 'Treninger'}</h2>${liste.map(k => rad(k, meg)).join('')}</section>` : iGang ? '' : INGEN(admin)}`;
  return `
  <header class="rad"><div class="vokser"><h1 class="stor">Open Play</h1><div class="dempet liten">${esc(KLUBB.navn)}</div></div>
    <button class="ikon ring ${admin ? 'apen' : ''}" data-gjor="${admin ? 'laas' : 'pin'}" aria-label="${admin ? 'Lås admin' : 'Lås opp admin'}">${ikon(admin ? 'apen' : 'laas')}</button></header>
  ${meg ? `<div class="kort rad"><div class="vokser"><span class="dempet">Du er</span> <strong>${esc(meg.navn)}</strong></div>
    <a class="knapp smal" href="#hvem">Bytt</a></div>`
    : `<section class="kort stabel"><h2>Hvem er du?</h2><p>Finn navnet ditt i listen, eller legg det inn første gang.</p><a class="knapp hoved" href="#hvem">Velg deg selv</a></section>`}
  ${admin ? paminnelse() : ''}${treningene}
  ${meg ? lenke(`#profil/${encodeURIComponent(meg.id)}`, 'Min utvikling') : ''}
  ${lenke('#egentrening', 'Øvelser')}
  ${spillere?.some(s => s.rating !== undefined || s.teknikk) ? lenke('#rating', 'Ratinglister') : ''}
  ${lenke('#arkiv', 'Tidligere treninger')}
  ${admin ? `<nav class="stabel" aria-label="Admin"><h2>Admin</h2>
    ${okt && (!flere() || iGang) ? styring() : ''}
    ${lenke('#leggut', 'Legg ut treninger', 'Én, eller flere på en gang')}
    ${lenke('#spillere', 'Spillere', 'Navn, rating og tester')}</nav>` : ''}
  <footer class="laget">Laget av Bjarne H Braut · © 2026</footer>`;
}
