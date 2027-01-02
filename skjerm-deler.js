// Todelt trening, og treninger der admin bestemmer: påmelding, pausen, fordeling av spillere og start av del 2.
import { esc, topp, toast, dialog, lagre, brukerfeil, feiltekst, ikon } from './ui.js';
import { tilstand } from './tilstand.js';
import { hentMeg, hentPlan, settPlan } from './lager.js';
import { data } from './data.js';
import { synligeBaner, laasBaner, banefeil } from './autobaner.js';
import { SONER, MAATER, OVELSER, sonenavn, sonetekst, finn, datotekst, klokke, tell, banetekst, sumBaner, opptatt, medMakker, utenRating, TELLER_IKKE } from './pamelding.js';
import { slikBlirKvelden } from './skjerm-dynamisk.js';
import { deltabell } from './nivagrupper.js';
import { baneneIDel2 } from './skjerm-trening.js';
import { KOMMER, bestemt, standard, egetValg, laaste, erStartet, ikkeStartet, plantekst, planinfo, planmerke, foreslaFordeling, etterTabell, avgjor } from './deler.js';
import { navn, og, valgtekst, makkerkort, velgSpiller, stopp } from './skjerm-pamelding.js';
import { NAVN, runderI, rating, hindring } from './neste-runde.js';
import { banerI } from './nivaspill.js';
import { spillerNaa, avPaBane } from './skjerm-endre.js';
import { settInnNye, settInnAmericano } from './skjerm-underveis.js';
import { minKamp } from './runde.js';
import { krevRunde } from './skjerm-endre.js';
import { startTeknikkNaa } from './skjerm-teknikk.js';
import { startTestNaa } from './skjerm-testbane.js';
import { testplan } from './tester.js';
import { minTest } from './skjerm-tester.js';
import { banenr, halvdel } from './testbane.js';
import { medPlass } from './teknikk.js';

const REKKE = ['sosial', 'niva', 'teknikk', 'test'].map(s => finn(SONER, s));
const i1 = id => tilstand.pameldte?.find(p => p.id === id);
const i2 = id => tilstand.pameldte2?.find(p => p.id === id);
/** Brukes tidslinjen og den felles påmeldingssiden, eller den vanlige? */
export const harPlan = () => !!tilstand.okt && (!!tilstand.okt2 || tilstand.okt.del === 2 || bestemt(tilstand.okt));
/** Siden der spilleren velger aktivitet nå. */
export const meldside = () => (tilstand.okt2 || (bestemt(tilstand.okt) && tilstand.okt.del !== 2 && !erStartet(tilstand.okt)) ? 'meld' : 'aktivitet');
const gjelder = d => (d === 2 ? { okt: tilstand.okt2, pameldte: tilstand.pameldte2 } : { okt: tilstand.okt, pameldte: tilstand.pameldte });

// ---------- Velge aktivitet i en del ----------
// valgt: { spiller, kveld, 1: valg | null, 2: valg | 'samme' | null }. Det som er trykket, men ikke lagret.
let valgt = {};
/** Valgene i Americano. Bestemmer tabellen nivåene i del 2, kan ingen spille fast med fire: da sier ikke poengene noe om nivået mot de andre. */
export const maater = naa => MAATER.filter(m => m.id !== 'fire' || naa === 'fire' || !etterTabell(tilstand.okt2));
const klar = v => v === 'samme' || (!!v && (medMakker(v.sone) ? v.med.filter(Boolean).length === finn(MAATER, v.maate).andre : v.sone !== 'teknikk' || !!v.ovelse));
const rent = v => ({ ...v, med: (v.med ?? []).filter(Boolean) });
const likt = (a, b) => !!a && !!b && ['sone', 'maate', 'ovelse'].every(k => (a[k] ?? null) === (b[k] ?? null)) && [...a.med].sort().join() === [...b.med].sort().join();

function delvalg(d) {
  const { okt, pameldte } = gjelder(d), v = valgt[d] === 'samme' ? null : valgt[d];
  return REKKE.filter(s => okt.soner.includes(s.id)).map(s => {
    const pa = v?.sone === s.id, ovelser = OVELSER.filter(o => okt.ovelser.includes(o.id)), { andre } = pa && medMakker(s.id) ? finn(MAATER, v.maate) : {};
    return `<button class="valg delsone ${s.id}" data-gjor="delSone" data-del="${d}" data-id="${s.id}" aria-pressed="${pa}"><strong class="vokser ${s.id}tekst">${sonenavn(s.id, okt)}</strong><span class="dempet liten">${pameldte.filter(p => p.sone === s.id).length} ${d === 2 ? 'valgt' : 'påmeldt'}</span></button>
    ${pa && s.id === 'niva' && utenRating(okt) ? `<p class="liten undervalg">${TELLER_IKKE}.</p>` : ''}${pa && s.id === 'sosial' && okt.dynamisk ? `<div class="stabel undervalg">${slikBlirKvelden(okt.dynamisk)}</div>` : pa && s.id === 'sosial' && okt.delt ? `<p class="liten undervalg">${okt.felles ? sonetekst('sosial', okt) : 'Du møter spillere på omtrent ditt eget nivå, og melder deg på alene.'}${etterTabell(okt) ? ` ${avgjor(okt)}.` : ''}</p>` : pa && medMakker(s.id) ? `<div class="stabel undervalg">${s.id === 'test' ? `<p class="liten">${testplan(okt)}</p>` : ''}<div class="velger ${s.id === 'test' || maater(v.maate).length < 3 ? 'to' : ''}" role="group" aria-label="Hvem vil du være sammen med?">${(s.id === 'test' ? ['miks', 'venn'] : maater(v.maate).map(m => m.id)).map(m => `<button data-gjor="delMaate" data-del="${d}" data-id="${m}" aria-pressed="${v.maate === m}">${{ miks: s.id === 'test' ? 'Finn en til meg' : 'Miks meg', venn: 'Med en venn', fire: 'Fast med fire' }[m]}</button>`).join('')}</div>
      ${d === 1 && s.id === 'sosial' && etterTabell(tilstand.okt2) ? `<p class="liten">Tabellen avgjør ${tilstand.okt2.felles ? 'hvem du møter' : 'nivået ditt'} i del 2.</p>` : ''}
      ${Array.from({ length: andre }, (_, i) => `<button class="valg ${v.med[i] ? '' : 'tom'}" data-gjor="delMed" data-del="${d}" data-id="${i}"><span class="vokser">${v.med[i] ? esc(navn(v.med[i])) : 'Velg spiller'}</span>${v.med[i] ? '<span class="dempet">Bytt</span>' : ''}</button>`).join('')}</div>` : ''}
    ${pa && s.id === 'teknikk' && ovelser.length > 1 ? `<div class="fliser undervalg" role="group" aria-label="Kategori">${ovelser.map(o => `<button class="flis teknikkflis" data-gjor="delOvelse" data-del="${d}" data-id="${o.id}" aria-pressed="${v.ovelse === o.id}">${o.navn}${valgt.spiller === hentMeg() && minTest(o.id)?.anbefalt ? '<small>Anbefalt for deg</small>' : ''}</button>`).join('')}</div>` : ''}`;
  }).join('');
}
const under = (o, kl = 'dempet liten') => (planinfo(o) ? `<br><span class="${kl}">${planinfo(o)}</span>` : '');
const planboks = o => `<div class="kort plan ${o.soner.length === 1 ? `${o.soner[0]}plan` : ''}"><strong>${plantekst(o)}</strong>${under(o, 'liten')}</div>`;
const delhode = (d, o) => `<div class="rad"><h2 class="vokser">${tilstand.okt2 ? `Del ${d}` : 'Treningen'}</h2>${bestemt(o) ? '' : '<span class="liten velgselv">Velg selv</span>'}</div>`;
/** Må admin sette en bestemt aktivitet på spilleren? Det gjelder dem som kommer sent til en del med flere aktiviteter. */
const adminVelger = d => d === 1 && tilstand.admin && bestemt(tilstand.okt) && tilstand.okt.soner.length > 1 && erStartet(tilstand.okt);

function friskOpp(id) {
  const { okt, okt2, kart2 } = tilstand, a = i1(id), eget = kart2?.[id];
  valgt = { spiller: id, kveld: okt.id, 1: a && a.sone !== KOMMER ? rent(a) : null, 2: okt2 && egetValg(okt2, eget) ? rent(eget) : bestemt(okt) || (!a && tilstand.fase === 'pause') ? null : 'samme' };
}

export function meld(id = hentMeg(), ny) {
  const { okt, okt2, pameldte2, admin, fase } = tilstand, nei = stopp(id, 'Meld deg på', okt2?.apen && !!i1(id));
  if (nei) return nei;
  if (okt2 && !pameldte2) return `${topp('Meld deg på', '')}<p class="laster">Henter …</p>`;
  if (ny || valgt.spiller !== id || valgt.kveld !== okt.id) friskOpp(id);
  const min = i1(id), pause = fase === 'pause', kan1 = !pause && (okt.apen || admin), fri1 = !bestemt(okt) || adminVelger(1), fri2 = okt2 && !bestemt(okt2);
  // Det som ikke går an lenger, må velges på nytt.
  const kan2 = !!okt2 && fri2 && (okt2.apen || admin), ingenting = min && !(kan1 && fri1) && !kan2;
  const ok = (!kan1 || !fri1 || klar(valgt[1])) && (!kan2 || klar(valgt[2]));
  return `${topp(min ? 'Bytt' : 'Meld deg på', id === hentMeg() ? datotekst(okt.dato) : `For ${navn(id)}`, id === hentMeg() ? '#hjem' : '#pameldte')}
  ${pause ? '' : `<section class="stabel">${delhode(1, okt)}${fri1 && kan1 ? delvalg(1) : fri1 ? `<p class="kort">${esc(valgtekst(min))}. Del 1 er i gang, så snakk med admin hvis du må bytte.</p>` : planboks(okt)}</section>`}
  ${okt2 ? `<section class="stabel">${delhode(2, okt2)}${!fri2 ? planboks(okt2) : `
    ${bestemt(okt) || (pause && !min) ? '' : `<button class="valg" data-gjor="delSamme" aria-pressed="${valgt[2] === 'samme'}"><strong>Fortsett med det samme</strong></button>`}${delvalg(2)}
    <p class="dempet liten">Du kan bytte i pausen, helt til admin starter del 2.</p>`}</section>` : ''}
  ${!fri1 && !fri2 ? `<p class="dempet">Du trenger ikke velge noe. Si bare fra om du kommer, så ordner admin resten.</p>` : ''}
  <div class="bunn">${ingenting ? '<p class="dempet midt">Det er ingenting å velge her.</p>' : `<button class="knapp hoved" data-gjor="delLagre" data-id="${esc(id)}" ${ok ? '' : 'disabled'}>${min ? 'Lagre' : !fri1 && !fri2 ? 'Jeg kommer' : 'Meld på'}</button>`}</div>`;
}

/** Lagrer del 2. 'samme' fjerner det spilleren har valgt selv. */
async function lagreDel2(id, v) {
  const { okt2, kart2 } = tilstand;
  if (v === 'samme') { if (kart2[id]) await data.meldPa(okt2.id, id, null, navn); return; }
  if (!likt(rent(v), egetValg(okt2, kart2[id]) ? rent(kart2[id]) : null)) await data.meldPa(okt2.id, id, rent(v), navn);
}

// ---------- Forsiden og påmeldingen min ----------
const trinn = (d, farge, linje, mer, tall = '') => `<li class="${farge}"><i aria-hidden="true"></i><div><strong>Del ${d}</strong><br>${linje}${mer ? `<br><span class="dempet liten">${mer}</span>` : ''}${tall}</div></li>`;
const brikker = (o, liste) => (bestemt(o) || !liste ? '' : `<span class="brikker">${SONER.filter(s => o.soner.includes(s.id)).map(s => `<span class="brikke ${s.id}tekst">${s.id === 'sosial' ? 'Americano' : s.navn} ${liste.filter(p => p.sone === s.id).length}</span>`).join('')}</span>`);
function mittTrinn(d, o, p, liste) {
  if (!p) return trinn(d, bestemt(o) && o.soner.length === 1 ? o.soner[0] : bestemt(o) ? 'senere' : 'velg', plantekst(o), planinfo(o), brikker(o, liste));
  if (p.sone === KOMMER) return trinn(d, bestemt(o) ? 'senere' : 'velg', bestemt(o) ? plantekst(o) : 'Du har ikke valgt ennå', planinfo(o));
  const eget = etterTabell(o) ? avgjor(o) : !bestemt(o) && d === 2 && tilstand.okt2 && !egetValg(o, tilstand.kart2?.[p.id]) ? 'Det samme som i del 1' : '';
  return trinn(d, p.sone, esc(sonenavn(p.sone, o) + (p.sone === 'teknikk' ? `, ${finn(OVELSER, p.ovelse)?.navn}` : '')), [p.med.length ? `Med ${esc(og(p.med.map(navn)))}` : '', eget, p.sone === 'niva' && utenRating(o) ? TELLER_IKKE : ''].filter(Boolean).join('. '));
}

/** Kveldens deler på forsiden. min er påmeldingen til spilleren, om han har en. */
export function tidslinje(min) {
  const { okt, okt2, pameldte, pameldte2 } = tilstand;
  if (okt.del === 2) return `<ol class="tidslinje">${trinn(1, 'ferdig', 'Ferdig', `<a class="lenketekst" href="#arkiv/${encodeURIComponent(okt.kveld)}">Se resultatene</a>`)}${mittTrinn(2, okt, min, pameldte)}</ol>`;
  if (!okt2) return min && min.sone !== KOMMER ? `<p>Du er påmeldt <strong>${esc(valgtekst(min))}</strong>.${min.sone === 'niva' && utenRating(okt) ? ` ${TELLER_IKKE}.` : ''}</p>` : `<p><strong>${plantekst(okt)}</strong>${under(okt)}</p>`;
  return `<ol class="tidslinje">${mittTrinn(1, okt, min, pameldte)}${mittTrinn(2, okt2, min && i2(min.id), pameldte2)}</ol>`;
}

/** Beskjed når admin har endret planen siden spilleren så den sist. */
export function planvarsel(min) {
  const { okt, okt2, fase, kart2 } = tilstand, kveld = okt.kveld ?? okt.id;
  const naa = { kveld, spiller: min.id, 1: planmerke(okt.del === 2 ? { valg: 'fri' } : okt), 2: okt.del === 2 ? planmerke(okt) : okt2 ? planmerke(okt2) : null };
  const sist = hentPlan(kveld);
  if (sist?.kveld !== kveld || sist.spiller !== min.id || okt.del === 2 || fase === 'pause') { if (JSON.stringify(sist) !== JSON.stringify(naa)) settPlan(kveld, naa); return ''; }
  const endret = [[1, okt], [2, okt2]].filter(([d]) => sist[d] !== naa[d] && !(d === 1 && erStartet(okt)));
  if (!endret.length) return '';
  const linje = ([d, o]) => {
    if (!o) return 'Det blir bare én del.';
    const eget = d === 2 && bestemt(o) && kart2?.[min.id], hadde = eget && eget.sone !== KOMMER && !o.soner.includes(eget.sone) ? ` Du hadde valgt ${NAVN[eget.sone]}.` : '';
    return `${okt2 ? `Del ${d}: ` : ''}<strong>${bestemt(o) ? plantekst(o) : 'Nå kan du velge selv'}</strong>.${etterTabell(o) ? ` ${avgjor(o)}.` : ''}${bestemt(o) && utenRating(o) ? ' Nivåspill teller ikke på ratingen.' : ''}${hadde}`;
  };
  return `<section class="kort stabel varselkort"><div><h3>Planen er endret</h3>${endret.map(e => `<p>${linje(e)}</p>`).join('')}</div><button class="knapp" data-gjor="planSett">Den er grei</button></section>`;
}

/** Påmeldingen min når det er to deler, eller admin bestemmer. */
export function pameldtDelt(min) {
  const { okt, okt2, admin, fase } = tilstand, plakat = (d, o, p) => {
    if (!p || p.sone === KOMMER) return `<section class="kort plan"><strong>${d ? `Del ${d}: ` : ''}${bestemt(o) ? plantekst(o) : 'Du har ikke valgt ennå'}</strong>${under(o)}</section>`;
    const b = banetekst(synligeBaner(o)[p.sone]);
    return `<section class="plakat delplakat ${p.sone}">${d ? `<strong>Del ${d}</strong>` : ''}<div class="plakattittel">${sonenavn(p.sone, o)}</div><strong>${esc([p.med.length ? `Med ${og(p.med.map(navn))}` : p.sone === 'teknikk' ? finn(OVELSER, p.ovelse)?.navn : p.sone === 'test' ? testplan(o) : p.sone === 'sosial' ? (etterTabell(o) ? avgjor(o) : o.dynamisk ? 'Kampene blir jevnere for hver runde' : o.delt ? (o.felles ? 'Alle kjemper om å vinne kvelden' : 'Du møter spillere på ditt nivå') : 'Miks meg') : `Du får bane etter rating${utenRating(o) ? `. ${TELLER_IKKE}` : ''}`].filter(Boolean).join('. '))}</strong>${b ? `<span>${b}</span>` : ''}</section>`;
  };
  const kan = okt2 ? ((okt.apen || admin) && !bestemt(okt)) || ((okt2.apen || admin) && !bestemt(okt2)) : false;
  return `${topp('Du er påmeldt', `${datotekst(okt.dato)}, ${klokke(okt.fra)}`)}
  ${okt.del === 2 ? '' : plakat(okt2 ? 1 : 0, okt, min)}${okt2 ? plakat(2, okt2, i2(min.id)) : okt.del === 2 ? plakat(2, okt, min) : ''}
  ${makkerkort(min)}
  ${[okt, okt2].filter(o => o?.dynamisk && (o === okt ? min : i2(min.id))?.sone === 'sosial').map(o => `<h2>Slik blir ${okt2 ? `del ${o === okt ? 1 : 2}` : 'kvelden'}</h2>${slikBlirKvelden(o.dynamisk)}`).join('')}
  ${okt2 && fase === 'del1' ? `<section class="kort stabel"><h3>Slik blir det</h3><p>Når del 1 er ferdig, viser appen deg hva du skal i del 2. ${bestemt(okt2) ? 'Du trenger ikke gjøre noe selv.' : 'Du kan ombestemme deg i pausen.'}</p></section>` : ''}
  ${okt2 || okt.del === 2 ? (fase === 'del1' ? '' : '<a class="knapp hoved" href="#del2">Gå til del 2</a>') : ''}
  <a class="knapp" href="#pameldte">Se hvem som kommer</a>
  <div class="bunn">${kan ? `<a class="knapp" href="#meld">Bytt</a>` : ''}
    ${okt.apen || admin ? `<button class="knapp fare" data-gjor="meldAv" data-id="${esc(min.id)}">Meld meg av</button>` : '<p class="dempet">Påmeldingen er stengt. Snakk med admin hvis noe må endres.</p>'}</div>`;
}

// ---------- Pausen og starten på del 2 ----------
const RESULTAT = { sosial: 'stilling', niva: 'nivaresultat', teknikk: 'teknikkbane', test: 'testbane' };
const BANE = { sosial: 'bane', niva: 'nivabane', teknikk: 'teknikkbane', test: 'testbane' };

export function del2side(_, ny) {
  const { okt, okt2, pameldte, pameldte2, runder, spillere, fase } = tilstand, id = hentMeg();
  if (okt === undefined || (okt && !(pameldte && runder && spillere)) || (okt2 && !pameldte2)) return `${topp('Del 2', '')}<p class="laster">Henter …</p>`;
  if (!okt || !fase) return `${topp('Del 2', '')}<p>${okt ? 'Treningen har bare én del.' : 'Ingen trening er åpnet.'}</p><a class="knapp" href="#hjem">Til forsiden</a>`;
  const min = i1(id), p = okt2 ? i2(id) : min, o = okt2 ?? okt;
  if (!min) return `${topp('Del 2', '')}<p>Du er ikke påmeldt. Snakk med admin hvis du vil være med.</p><a class="knapp" href="#hjem">Til forsiden</a>`;
  const sone1 = okt2 && okt[min.sone]?.status === 'ferdig' ? min.sone : null;
  const bunn = okt2 ? (sone1 ? `<a class="knapp" href="#${RESULTAT[sone1]}">Se resultatet fra del 1</a>` : '') : `<a class="knapp" href="#arkiv/${encodeURIComponent(okt.kveld)}">Se resultatet fra del 1</a>`;
  if (fase === 'del2' && okt[p.sone]) return banen(p, bunn);
  if (okt2 && !bestemt(okt2) && okt2.apen) {
    if (ny || valgt.spiller !== id || valgt.kveld !== okt.id) { friskOpp(id); if (valgt[2] === 'samme') valgt[2] = p.sone === KOMMER ? null : rent(p); }
    const som = p.sone !== KOMMER && !egetValg(okt2, tilstand.kart2[id]);
    return `${topp(fase === 'pause' ? 'Hva vil du gjøre nå?' : 'Del 2', fase === 'pause' ? 'Del 1 er ferdig' : 'Velg når du vil, helt til admin starter')}
    <div class="stabel">${delvalg(2)}</div>
    <p class="kort">${klar(valgt[2]) ? (som ? `Gjør du ingenting, fortsetter du med <strong>${sonenavn(p.sone, okt2)}</strong>.` : `Du har valgt <strong>${p.sone === KOMMER ? '' : sonenavn(p.sone, okt2)}</strong>.`) + ' Du kan ombestemme deg til admin starter del 2.' : valgt[2] ? 'Velg ferdig, så lagres det.' : 'Trykk på det du vil gjøre i del 2.'}</p>
    <div class="bunn">${bunn}</div>`;
  }
  const uten = p.sone === KOMMER;
  return `${topp('Del 2', fase === 'pause' ? 'Del 1 er ferdig' : 'Starter snart')}
  <section class="plakat ${uten ? 'ventplakat' : p.sone}"><strong>${uten ? 'Neste' : 'Nå blir det'}</strong><div class="plakattittel">${uten ? (bestemt(o) ? plantekst(o) : 'Ikke valgt') : sonenavn(p.sone, o)}</div>
    ${!uten && p.sone === 'teknikk' ? `<strong>${finn(OVELSER, p.ovelse)?.navn}</strong>` : !uten && p.sone === 'test' ? `<strong>${testplan(o)}</strong>` : ''}${p.med.length ? `<strong>Med ${esc(og(p.med.map(navn)))}</strong>` : ''}</section>
  <p class="kort">${uten ? (okt.del === 2 ? 'Snakk med admin, så får du en plass.' : o.soner.length ? 'Spillerne fordeles nå. Du får beskjed her.' : 'Planen kommer her så snart admin har bestemt seg.') : 'Banen din kommer her når admin starter.'}</p>
  <div class="bunn">${bunn}</div>`;
}

/** Hvor spilleren begynner i del 2. */
function banen(p, bunn) {
  const id = p.id, { okt } = tilstand, r = ['teknikk', 'test'].includes(p.sone) ? null : runderI(p.sone).at(-1);
  let bane = null, med = [], under = '';
  if (p.sone === 'niva') {
    const b = r && banerI(r).find(x => x.ider.includes(id));
    if (b) { bane = `Bane ${b.bane}`; med = b.ider; under = 'Alle spiller med alle. Vinneren rykker opp, og den siste rykker ned.'; }
  } else if (p.sone === 'sosial') {
    const k = minKamp(r, id);
    if (k) { const [mitt, deres] = k.a.includes(id) ? [k.a, k.b] : [k.b, k.a]; bane = `Bane ${k.bane}`; med = [...mitt, ...deres]; under = `Du spiller med ${navn(mitt.find(x => x !== id))}.`; }
  } else if (p.sone === 'test') {
    const g = okt.test.grupper?.find(x => x.spillere.includes(id));
    if (g) { bane = `Bane ${banenr(g.bane)}`; med = g.spillere; under = `${halvdel(g.bane)[0].toUpperCase()}${halvdel(g.bane).slice(1)}. ${testplan(okt)}.`; }
  } else {
    const g = okt.teknikk.grupper?.find(x => x.baner.some(b => b.spillere.includes(id))), b = g?.baner.find(x => x.spillere.includes(id));
    if (b) { bane = `Bane ${medPlass(g, b.bane)}`; med = b.spillere; under = `${finn(OVELSER, g.ovelse).navn}.${g.baner.length > 1 ? ` Tallet i parentes viser plassen, og (1) er øverst.` : ''}`; }
  }
  const ferdig = okt[p.sone].status === 'ferdig';
  return `${topp('Del 2', NAVN[p.sone])}
  <section class="plakat ${p.sone}"><strong>Nå er det ${NAVN[p.sone]}</strong><span>${bane ? (r?.nr > 1 || ferdig ? 'Banen din er' : 'Du starter på') : ''}</span><span class="plakatstor">${bane ?? (r?.hviler.includes(id) ? 'Du venter' : 'Snart')}</span></section>
  ${bane ? `<section class="kort"><h3>På banen din</h3><p class="navneliste">${med.map(x => `<span class="${x === id ? 'gul' : ''}">${esc(navn(x))}</span>`).join('')}</p></section><p>${esc(under)}</p>` : `<p class="kort">${r ? 'Du er med fra neste runde.' : 'Snakk med admin, så får du en plass.'}</p>`}
  <div class="bunn">${bunn}<a class="knapp hoved" href="#${ferdig ? RESULTAT[p.sone] : BANE[p.sone]}">${ferdig ? 'Se resultatet' : 'Se banen min'}</a></div>`;
}

/** Smal linje øverst på andre skjermer i pausen, så ingen går glipp av del 2. */
export function pauselinje(skjerm) {
  if (tilstand.fase !== 'pause' || !i1(hentMeg()) || !['bane', 'stilling', 'nivabane', 'nivaresultat', 'teknikkbane', 'testbane', 'poeng'].includes(skjerm)) return '';
  return `<a class="knapp hoved" href="#del2">${bestemt(tilstand.okt2) ? 'Se hva du skal i del 2' : 'Velg hva du vil i del 2'}</a>`;
}

/** Når pausen begynner og når del 2 starter, flyttes de påmeldte dit. Admin og storskjermen blir der de er. */
let sistFase = null;
export function folgFase(skjerm) {
  const { okt, fase, pameldte } = tilstand, min = i1(hentMeg());
  if (!okt || !fase || !pameldte) return;
  const naa = `${okt.kveld ?? okt.id}/${fase}`, [kveld] = (sistFase ?? '').split('/');
  const nytt = sistFase && sistFase !== naa && kveld === naa.split('/')[0] && fase !== 'del1';
  sistFase = naa;
  if (nytt && min && ['hjem', 'mer', 'banene', 'bane', 'stilling', 'nivabane', 'nivaresultat', 'teknikkbane', 'testbane', 'pameldt', 'pameldte', 'meld', 'arkiv'].includes(skjerm) && !(tilstand.admin && skjerm === 'pameldte')) location.hash = '#del2';
}

// ---------- Admin: del 2 under Styr treningen ----------
function deltall(liste, o) {
  const n = tell(liste);
  return SONER.filter(s => n[s.id]).map(s => `<span class="${s.id}tekst"><strong>${sonenavn(s.id, o)}</strong> ${n[s.id]}</span>`).join(' · ');
}
/** Planen for delen som ikke er startet, og kortet for del 2. */
export function delkort() {
  const { okt, okt2, pameldte, pameldte2, fase } = tilstand;
  const flere = (d, o, liste) => {
    if (!bestemt(o) || o.soner.length < 2) return '';
    const uten = liste.filter(p => p.sone === KOMMER).length;
    return `${uten ? `<p class="varsel">${uten} ${uten === 1 ? 'spiller' : 'spillere'} har ikke fått aktivitet ennå.</p>` : ''}<a class="knapp" href="#fordel/${d}">Fordel spillerne</a>`;
  };
  const en = bestemt(okt) && !erStartet(okt) ? `<section class="kort stabel"><h2>${okt2 ? 'Del 1' : okt.del === 2 ? 'Del 2' : 'Planen'}</h2><p><strong>${plantekst(okt)}</strong></p>
    ${okt.soner.length ? '' : `<p class="varsel">Bestem hva spillerne skal gjøre før du starter. ${pameldte.length} kommer.</p><a class="knapp" href="#trening">Bestem planen</a>`}${flere(1, okt, pameldte)}</section>` : '';
  if (!okt2) return { en, to: '' };
  const spiller = SONER.filter(s => okt[s.id]?.status === 'spiller').map(s => sonenavn(s.id, okt)), uvalgt = pameldte2.filter(p => p.sone === KOMMER), kan = !spiller.length && erStartet(okt) && (!bestemt(okt2) || okt2.soner.length);
  const antall = sumBaner(okt2.fordeling), linjer = baneneIDel2(), feil = banefeil(okt2, pameldte2);
  const to = `<section class="kort stabel ${fase === 'pause' ? 'pausekort' : ''}"><div class="rad"><h2 class="vokser">Del 2</h2><span class="liten ${fase === 'pause' ? 'velgselv' : 'dempet'}">${fase === 'pause' ? 'Klar til start' : 'Etter del 1'}</span></div>
    <p><strong>${bestemt(okt2) ? plantekst(okt2) : 'Spillerne velger selv'}</strong>${bestemt(okt2) && okt2.soner.length === 1 ? `<br>${pameldte2.length} spillere${antall ? ` på ${antall} ${antall === 1 ? 'bane' : 'baner'}` : ''}` : ''}</p>
    ${bestemt(okt2) && okt2.soner.length < 2 || uvalgt.length === pameldte2.length ? '' : `<p>${deltall(pameldte2, okt2)}</p>`}
    ${!bestemt(okt2) && uvalgt.length ? `<p class="varsel">Har ikke valgt: ${esc(og(uvalgt.map(p => p.navn)))}</p>` : ''}${flere(2, okt2, pameldte2)}
    ${etterTabell(okt2) ? `<p class="liten">Nivåene settes etter tabellen i del 1.</p>${(n => (n ? `<p class="varsel liten">${n} spillere er påmeldt fast med fire. De møter bare hverandre, så poengene deres sier lite om nivået.</p>` : ''))(pameldte.filter(p => p.maate === 'fire').length)}` : ''}
    ${kan ? `<button class="knapp hoved" data-gjor="startDel2">Start del 2</button>` : `<p class="dempet liten">${spiller.length ? `Avslutt ${og(spiller)} før du starter del 2.` : !erStartet(okt) ? 'Du kan starte del 2 når del 1 er ferdig.' : 'Bestem planen før du starter.'}</p>`}
    ${okt2.soner.length ? `<a class="valg" href="#baner/2"><span class="vokser"><strong>Baner og poeng i del 2</strong><br><span class="dempet liten">${linjer.join('<br>') || 'Ingen baner er i bruk ennå'}${okt2.auto ? '<br>Fordeles automatisk' : ''}</span>${feil.map(x => `<br><span class="varsel liten">${sonenavn(x.sone, okt2)}: ${x.tekst}</span>`).join('')}</span>${ikon('videre')}</a>` : ''}
    <a class="knapp" href="#trening">Endre planen for del 2</a></section>`;
  return { en, to };
}

// ---------- Admin: fordele spillerne på flere aktiviteter ----------
let utkast = null;
export function fordel(del) {
  const d = del === '2' ? 2 : 1, { okt: o, pameldte } = gjelder(d);
  if (!tilstand.admin) return `${topp('Fordel spillerne', 'Bare for admin')}<p>Lås opp admin på forsiden for å se denne siden.</p>`;
  if (!o || !pameldte || !tilstand.spillere) return `${topp('Fordel spillerne', '', '#styr')}<p class="laster">Henter …</p>`;
  if (!bestemt(o) || o.soner.length < 2) return `${topp('Fordel spillerne', '', '#styr')}<p>Her er det ingenting å fordele.</p>`;
  if (utkast?.okt !== o.id || utkast.soner !== o.soner.join()) utkast = { okt: o.id, soner: o.soner.join(), valg: {} };
  const naa = p => utkast.valg[p.id] ?? (o.soner.includes(p.sone) ? p.sone : null), soner = SONER.filter(s => o.soner.includes(s.id));
  return `${topp(tilstand.okt2 || o.del === 2 ? `Fordel del ${o.del ?? d}` : 'Fordel spillerne', `${pameldte.length} spillere`, '#styr')}
  <div class="soner fordeling">${soner.map(s => `<span class="sone ${s.id}"><b>${pameldte.filter(p => naa(p) === s.id).length}</b>${sonenavn(s.id, o)}</span>`).join('')}</div>
  <button class="knapp" data-gjor="fordelForslag" data-id="${d}">Foreslå fordeling etter rating</button>
  <p class="dempet liten">Trykk på en spiller for å flytte.</p>
  <ul class="liste">${pameldte.map(p => { const s = naa(p); return `<li><button class="valg" data-gjor="fordelFlytt" data-id="${esc(p.id)}" data-del="${d}"><span class="vokser">${esc(p.navn)}</span><span class="brikke ${s ? `${s}tekst` : 'dempet'}">${s ? (s === 'sosial' ? 'Americano' : NAVN[s]) : 'Velg'}</span></button></li>`; }).join('') || '<li class="dempet">Ingen er påmeldt ennå.</li>'}</ul>
  <div class="bunn festet"><button class="knapp hoved" data-gjor="fordelLagre" data-id="${d}" ${Object.keys(utkast.valg).length ? '' : 'disabled'}>Lagre</button></div>`;
}

// ---------- Knapper ----------
/** I pausen lagres valget med en gang det er ferdig. Ellers venter det til spilleren trykker på knappen. */
async function endretValg(d) {
  const id = valgt.spiller;
  tilstand.tegn();
  if (!location.hash.startsWith('#del2') || d !== 2 || !klar(valgt[2])) return;
  try { await lagreDel2(id, valgt[2]); toast(`Del 2: ${sonenavn(valgt[2].sone, tilstand.okt2)}`); } catch (e) { toast(feiltekst(e)); friskOpp(id); }
  tilstand.tegn();
}
const sett = (el, felter) => { const d = Number(el.dataset.del); valgt[d] = { ...valgt[d], ...felter }; return endretValg(d); };

async function vent(sjekk) {
  for (let i = 0; i < 60 && !sjekk(); i++) await new Promise(r => setTimeout(r, 100));
  if (!sjekk()) throw brukerfeil('Del 2 er klar, men banene kom ikke i gang. Start aktivitetene under Styr treningen.');
}

export const delerValg = {
  delSone: el => {
    const d = Number(el.dataset.del), { okt } = gjelder(d), sone = el.dataset.id, for_ = valgt[d];
    if (for_?.sone === sone) return;
    // Trykker du deg tilbake, beholder du vennen du alt er satt opp med.
    const naa = d === 2 ? i2(valgt.spiller) : i1(valgt.spiller);
    valgt[d] = naa?.sone === sone ? rent(naa) : standard(sone, okt.ovelser.length === 1 ? okt.ovelser[0] : null);
    return endretValg(d);
  },
  delSamme: () => { valgt[2] = 'samme'; tilstand.tegn(); },
  delMaate: el => sett(el, { maate: el.dataset.id, med: valgt[Number(el.dataset.del)].med.slice(0, finn(MAATER, el.dataset.id).andre) }),
  delOvelse: el => sett(el, { ovelse: el.dataset.id }),
  delMed: el => {
    const d = Number(el.dataset.del), i = Number(el.dataset.id), jeg = valgt.spiller, andre = valgt[d].med.filter((x, j) => x && j !== i);
    const { okt2, kart, kart2, pameldte2, admin } = tilstand, { sone } = valgt[d], sjekk = d === 2 ? laaste(pameldte2, kart2, okt2, sone) : kart;
    velgSpiller('Velg spiller', [jeg, ...andre], m => (d === 2 && !i1(m) ? 'Ikke påmeldt i dag' : opptatt(sjekk, [jeg, ...andre, m], m, navn, admin, sone)), m => {
      valgt[d] = { ...valgt[d], med: [...andre.slice(0, i), m, ...andre.slice(i)] };
      endretValg(d);
    });
  },
  delLagre: el => lagre(el, async () => {
    const { id } = el.dataset, { okt, okt2, admin, fase } = tilstand, min = i1(id), v = valgt;
    if (fase !== 'pause' && (okt.apen || admin)) {
      const nytt = bestemt(okt) && !adminVelger(1) ? (min ? null : { sone: KOMMER, maate: null, ovelse: null, med: [] }) : rent(v[1]);
      if (nytt && !likt(nytt, min)) {
        // Bytter admin aktivitet for en som er på en bane, må noen ta plassen først.
        const naa = spillerNaa(id);
        if (admin && naa && naa !== nytt.sone && avPaBane(id, nytt)) return;
        await data.meldPa(okt.id, id, nytt, navn);
        if (nytt.sone === 'niva') await settInnNye([id]); else if (nytt.sone === 'sosial') await settInnAmericano([id, ...nytt.med]);
      }
    }
    // Den som kommer i pausen, må stå på listen for kvelden før han kan være med i del 2.
    if (fase === 'pause' && !min) await data.meldPa(okt.id, id, { sone: KOMMER, maate: null, ovelse: null, med: [] }, navn);
    if (okt2 && !bestemt(okt2) && (okt2.apen || admin)) {
      await lagreDel2(id, v[2]).catch(e => { throw e.tilBruker && !min ? brukerfeil(`Du er påmeldt, men del 2 ble ikke lagret: ${e.message}`) : e; });
    }
    valgt = {};
    toast(min ? 'Lagret' : id === hentMeg() ? 'Du er påmeldt' : `${navn(id)} er påmeldt`);
    location.hash = id === hentMeg() ? '#pameldt' : '#pameldte';
  }),
  planSett: () => { settPlan(tilstand.okt.kveld ?? tilstand.okt.id, null); tilstand.tegn(); },
  fordelFlytt: el => {
    const { okt: o, pameldte } = gjelder(Number(el.dataset.del)), id = el.dataset.id, soner = SONER.map(s => s.id).filter(s => o.soner.includes(s));
    const naa = utkast.valg[id] ?? pameldte.find(p => p.id === id).sone;
    utkast.valg[id] = soner[(soner.indexOf(naa) + 1) % soner.length];
    tilstand.tegn();
  },
  fordelForslag: el => {
    const { okt: o, pameldte } = gjelder(Number(el.dataset.id));
    utkast.valg = foreslaFordeling(pameldte.map(p => p.id), o.soner, rating);
    tilstand.tegn();
  },
  fordelLagre: async el => {
    const { okt: o, pameldte } = gjelder(Number(el.dataset.id));
    // Påmeldte som har meldt seg av i mellomtiden, skal ikke legges inn igjen.
    const kart = Object.fromEntries(Object.entries(utkast.valg).filter(([id, s]) => pameldte.some(p => p.id === id && p.sone !== s)).map(([id, s]) => [id, standard(s, o.ovelser[0])]));
    if (!await lagre(el, () => data.fordelSpillere(o.id, kart))) return;
    utkast = null;
    toast('Spillerne er fordelt');
    location.hash = '#styr';
  },
  startDel2: () => {
    const { okt, okt2, pameldte, pameldte2 } = tilstand, uten = pameldte2.filter(p => p.sone === KOMMER), igjen = ikkeStartet(okt, pameldte);
    dialog(`<h2>Starte del 2?</h2>
      <p>${bestemt(okt2) && okt2.soner.length === 1 ? `<strong>${plantekst(okt2)}</strong>, ${pameldte2.length} spillere.` : deltall(pameldte2, okt2)}</p>
      ${igjen.length ? `<p class="varsel">${og(igjen.map(s => NAVN[s]))} i del 1 er ikke startet, og blir hoppet over.</p>` : ''}
      ${uten.length ? `<p class="varsel">Uten aktivitet: ${esc(og(uten.map(p => p.navn)))}. Du kan sette dem inn under Påmeldte etterpå.</p>` : ''}
      ${(f => (f.length ? `<p class="varsel">Se over banene du har satt opp. ${f.map(x => `${sonenavn(x.sone, okt2)}: ${x.tekst}`).join('. ')}.</p>` : ''))(banefeil(okt2, pameldte2))}
      <p class="dempet liten">Resultatene fra del 1 kan ikke rettes etterpå. Alle får beskjed på telefonen og storskjermen.</p>
      <button class="knapp hoved" type="submit" value="start">Start med en gang</button>
      <button class="knapp" type="submit" value="baner">Se banene først</button>`, async (f, knapp) => {
      const kart = Object.fromEntries(Object.keys(tilstand.kart2).map(id => [id, null]));
      tilstand.pameldte2.forEach(({ id, sone, maate, ovelse, med }) => { kart[id] = { sone, maate, ovelse, med }; });
      // Det admin har satt opp for del 2, blir stående. Ellers fordeles banene automatisk.
      const plan = tilstand.okt2, { fordeling } = plan;
      // Tabellen følger med til del 2, så nivåene kan settes etter den uten å lese del 1 på nytt.
      const tabell = okt.sosial && !okt.delt && !okt.dynamisk && okt2.delt ? deltabell(runderI('sosial')) : [];
      await data.startDel2(okt.id, okt2.id, kart, {
        ...(plan.auto ? { fordeling: null } : {}), baner: tilstand.okt.baner, ...(tabell.length ? { tabell } : {}),
        // Bestemmer tabellen nivåene, er det bare antallet nivåer og baner som gjelder fra før.
        ...(tabell.length && etterTabell(plan) && plan.grupper ? { grupper: plan.grupper.map(({ baner }) => ({ baner, spillere: [] })) } : {}),
      });
      location.hash = '#styr';
      if (knapp?.value !== 'start') { toast('Del 2 er klar. Start aktivitetene når banene er i orden.'); return; }
      await vent(() => tilstand.okt?.id === okt2.id && tilstand.pameldte && tilstand.runder);
      const feil = [], satt = !etterTabell(okt2) && !!plan.grupper?.some(g => g.spillere.length);
      for (const s of SONER.map(x => x.id).filter(x => fordeling[x])) {
        try { if (s === 'teknikk') await startTeknikkNaa(); else if (s === 'test') await startTestNaa(); else if (s === 'sosial' && okt2.delt && (!satt || hindring(s))) { feil.push(`Sjekk nivåene, og start ${NAVN.sosial}.`); location.hash = '#grupper'; } else if (!hindring(s)) await data.startSone(okt2.id, krevRunde(s), laasBaner(tilstand.okt)); } catch (e) { feil.push(`${NAVN[s]}: ${feiltekst(e)}`); }
      }
      toast(feil.length ? feil.join(' ') : 'Del 2 er i gang');
    });
  },
};
