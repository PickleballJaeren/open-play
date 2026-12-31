import { KLUBB } from './konfig.js';
import { esc, ikon, topp } from './ui.js';
import { tilstand } from './tilstand.js';
import { hentMeg } from './lager.js';
import { SONER, OVELSER, finn, sonenavn, datotekst, klokke, banetekst, utenRating, TELLER_IKKE } from './pamelding.js';
import { synligeBaner } from './autobaner.js';
import { naakort, ferdigkort, sistekort, banelenke } from './skjerm-naa.js';
import { NAVN } from './neste-runde.js';
import { valgtekst, makkerkort, og } from './skjerm-pamelding.js';
import { harPlan, tidslinje, planvarsel } from './skjerm-deler.js';
import { bestemt, plantekst, KOMMER } from './deler.js';
import { erGammel, erIGang, treningsdag } from './treninger.js';

const somHoved = kan => `<a class="knapp ${kan ? 'hoved' : ''}" href="#pameldt">Se påmeldingen min</a>`;
/** Til dem som ikke spiller nå: banene til dem som gjør det. */
const alleBanene = () => (banelenke() ? `<a class="knapp" href="${banelenke()}">Se alle banene</a>` : '');

/** Kvelden når den har to deler, eller når admin bestemmer. */
function kveld(meg) {
  const { okt, okt2, pameldte, pameldte2, admin, fase } = tilstand;
  if (!pameldte || (okt2 && !pameldte2)) return '<section class="kort"><p class="dempet">Henter treningen …</p></section>';
  const min = meg && pameldte.find(p => p.id === meg.id), pause = fase === 'pause' || fase === 'klar';
  const kan = okt.apen || admin, tilDel2 = min && pause;
  // Spiller du nå, er banen din det eneste som betyr noe. Er du ferdig, står resultatet øverst.
  const naa = tilDel2 ? '' : naakort(min);
  if (naa) return `${planvarsel(min)}${naa}`;
  return `${min ? planvarsel(min) : ''}${tilDel2 ? '' : ferdigkort(min)}<section class="kort stabel"><div><h2>${esc(datotekst(okt.dato))}</h2>
      <p class="dempet">${klokke(okt.fra)}–${klokke(okt.til)} · <a class="lenketekst" href="#pameldte">${pameldte.length} kommer</a> · ${okt.baner} ${okt.baner === 1 ? 'bane' : 'baner'}</p></div>
    ${tidslinje(min)}
    ${tilDel2 ? `<a class="knapp hoved" href="#del2">${fase === 'pause' && !bestemt(okt2) ? 'Velg til del 2' : 'Se del 2'}</a>` : ''}
    ${alleBanene()}
    ${min ? `${makkerkort(min)}${somHoved(!pause && !okt[min.sone])}`
    : meg ? (kan && fase !== 'pause' ? `<a class="knapp hoved" href="#${okt.del === 2 ? 'aktivitet' : 'meld'}">Meld deg på</a>` : '<p>Du er ikke påmeldt. Snakk med admin hvis du vil være med.</p>') : ''}
  </section>`;
}

const INGEN = admin => `<section class="kort stabel"><h2>Ingen trening er lagt ut</h2>
      <p class="dempet">${admin ? 'Trykk på Legg ut trening nedenfor.' : 'Når påmeldingen åpner, velger du her hvordan du vil spille.'}</p></section>`;
function trening(meg) {
  const { okt, pameldte, admin, feil } = tilstand;
  if (okt === undefined) return `<section class="kort"><p class="dempet">${feil ? esc(feil) : 'Henter treningen …'}</p></section>`;
  if (!okt) {
    return INGEN(admin);
  }
  if (harPlan()) return kveld(meg);
  const min = meg && pameldte?.find(p => p.id === meg.id);
  const naa = naakort(min);
  if (naa) return naa;
  const baner = synligeBaner(okt);
  return `${ferdigkort(min)}<section class="kort stabel"><div><h2>${esc(datotekst(okt.dato))}</h2>
      <p class="dempet">${klokke(okt.fra)}–${klokke(okt.til)} · ${okt.baner} ${okt.baner === 1 ? 'bane' : 'baner'}${okt.apen ? '' : ' · påmeldingen er stengt'}</p></div>
    <a class="soner" href="#pameldte" aria-label="Se hvem som kommer">${SONER.filter(s => okt.soner.includes(s.id)).map(s => `<span class="sone ${s.id}"><b>${pameldte ? pameldte.filter(p => p.sone === s.id).length : '–'}</b>${sonenavn(s.id, okt)}${baner[s.id].length ? `<small>${banetekst(baner[s.id])}</small>` : ''}</span>`).join('')}</a>
    ${alleBanene()}
    ${min ? `<p>Du er påmeldt <strong>${min.med.length ? NAVN[min.sone] : esc(valgtekst(min))}</strong>.${min.sone === 'niva' && utenRating(okt) ? ` ${TELLER_IKKE}.` : ''}</p>${makkerkort(min)}${somHoved(!okt[min.sone])}`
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

/** Er spilleren på en bane akkurat nå? */
const spillerNaa = meg => { const p = tilstand.pameldte?.find(x => x.id === meg.id); return !!p && tilstand.okt?.[p.sone]?.status === 'spiller'; };

/** #mer: alt som ikke trengs akkurat nå. */
export function mer() {
  const { spillere, admin, okt, pameldte } = tilstand, meg = spillere?.find(s => s.id === hentMeg()), min = meg && pameldte?.find(p => p.id === meg.id);
  const gjelder = okt && !(erGammel({ okt }, idag()) && !admin), dagen = gjelder && okt.dato === idag() ? 'I kveld' : 'Neste trening', bane_ = banelenke();
  return `${topp('Mer', meg?.navn ?? '')}
  ${gjelder ? `<section class="stabel"><h3>${dagen}</h3>${bane_ ? lenke(bane_, 'Alle banene', 'Hvem som spiller hvor, og livetabellene') : ''}
    ${min ? lenke('#pameldt', 'Påmeldingen min', min.sone === KOMMER ? 'Du er påmeldt' : esc(valgtekst(min))) : ''}${lenke('#pameldte', 'Påmeldte', pameldte ? `${pameldte.length} kommer` : '')}</section>` : ''}
  <section class="stabel"><h3>Ellers</h3>${meg ? lenke(`#profil/${encodeURIComponent(meg.id)}`, 'Min utvikling') : ''}${lenke('#egentrening', 'Øvelser')}
    ${spillere?.some(s => s.rating !== undefined || s.teknikk) ? lenke('#rating', 'Ratinglister') : ''}${lenke('#arkiv', 'Tidligere treninger')}</section>
  <section class="stabel"><h3>Denne telefonen</h3>${lenke('#hvem', meg ? 'Bytt spiller' : 'Velg deg selv', meg ? `Du er ${esc(meg.navn)}` : '')}
    <button class="valg" data-gjor="${admin ? 'laas' : 'pin'}"><span class="vokser"><strong>Admin</strong><br><span class="dempet liten">${admin ? 'Låst opp. Trykk for å låse' : 'Lås opp med PIN'}</span></span>${ikon(admin ? 'apen' : 'laas')}</button></section>`;
}

export function hjem() {
  const { spillere, admin, okt, kvelder } = tilstand;
  const meg = spillere?.find(s => s.id === hentMeg());
  // En trening som er i gang, vises med banene og livetabellen. De andre står som en liste.
  const naa = kvelder?.find(k => k.okt.id === okt?.id), gammel = naa && erGammel(naa, idag()), iGang = okt && !gammel && erIGang(okt);
  const liste = (kvelder ?? []).filter(k => !erGammel(k, idag()) && !(iGang && k === naa));
  const treningene = !flere() ? (gammel && !admin ? INGEN(admin) : trening(meg))
    : `${iGang ? trening(meg) : ''}${liste.length ? `<section class="stabel"><h2>${iGang ? 'Neste treninger' : 'Treninger'}</h2>${liste.map(k => rad(k, meg)).join('')}</section>` : iGang ? '' : INGEN(admin)}`;
  // Resultatet fra sist står til dagen etter, men aldri mens en trening pågår.
  return `
  <header><h1 class="stor">Open Play</h1><div class="dempet">${meg ? `Hei, ${esc(meg.navn.split(' ')[0])} · ` : ''}${esc(KLUBB.navn)}</div></header>
  ${admin && okt && (!flere() || iGang) ? styring() : ''}
  ${meg ? '' : '<section class="kort stabel"><h2>Hvem er du?</h2><p>Finn navnet ditt i listen, eller legg det inn første gang.</p><a class="knapp hoved" href="#hvem">Velg deg selv</a></section>'}
  ${admin ? paminnelse() : ''}${meg && !iGang ? sistekort() : ''}${treningene}
  ${meg && !spillerNaa(meg) ? lenke(`#profil/${encodeURIComponent(meg.id)}`, 'Min utvikling', 'Rating, tester og hva du bør øve på') : ''}
  ${lenke('#mer', 'Mer', okt && iGang ? 'De andre banene, påmeldingen din og øvelser' : 'Øvelser, ratinglister og tidligere treninger')}
  ${admin ? `<nav class="stabel" aria-label="Admin"><h2>Admin</h2>
    ${lenke('#ny', 'Legg ut trening', 'Én, eller flere på en gang')}
    ${lenke('#spillere', 'Spillere', 'Navn, rating og tester')}</nav>` : ''}
  <footer class="laget">Laget av Bjarne H Braut · © 2026</footer>`;
}
