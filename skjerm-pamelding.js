// Velge aktivitet, melde seg på og av, og se hvem som kommer.
// Skjermene gjelder deg selv, eller spilleren i adressen når admin hjelper noen.
import { esc, topp, toast, dialog, lagre, feiltekst, apnetFra } from './ui.js';
import { tilstand } from './tilstand.js';
import { hentMeg, hentMakker, settMakker } from './lager.js';
import { data } from './data.js';
import { SLETTET } from './rydd.js';
import { avPaBane, spillerNaa } from './skjerm-endre.js';
import { settInnNye, settInnAmericano } from './skjerm-underveis.js';
import { KOMMER, bestemt, erStartet, etterTabell } from './deler.js';
import { harPlan, meldside, pameldtDelt, maater } from './skjerm-deler.js';
import { navnefeil, ryddNavn, sokSpillere } from './navn.js';
import { testkrav, testplan, testnavn, vis } from './tester.js';
import { minTest } from './skjerm-tester.js';
import { synligeBaner } from './autobaner.js';
import { SONER, MAATER, OVELSER, finn, datotekst, klokke, banetekst, opptatt, medMakker, sonenavn, sonetekst, alene, utenRating, TELLER_IKKE } from './pamelding.js';
import { slikBlirKvelden } from './skjerm-dynamisk.js';
import { gruppeAv, gruppenavn, visNiva } from './nivagrupper.js';

export const navn = id => tilstand.alle?.find(s => s.id === id)?.navn ?? (id?.startsWith(SLETTET) ? 'Slettet spiller' : 'Spilleren');
const fornavn = id => navn(id).split(' ')[0];
export const og = liste => (liste.length > 1 ? `${liste.slice(0, -1).join(', ')} og ${liste.at(-1)}` : liste[0] ?? '');
const lenke = (skjerm, id) => `#${skjerm}${id === hentMeg() ? '' : `/${encodeURIComponent(id)}`}`;
const pamelding = id => tilstand.pameldte?.find(p => p.id === id);

/** 'Sosial Americano, sammen med Cato Moe' */
export function valgtekst(p, okt = tilstand.okt) {
  if (p.sone === KOMMER) return 'Kommer';
  if (p.sone === 'niva') return 'Nivåspill';
  if (p.sone === 'teknikk') return `Teknikk, ${finn(OVELSER, p.ovelse)?.navn ?? ''}`;
  if (p.sone === 'test') return `Ferdighetstest${p.med.length ? `, sammen med ${og(p.med.map(navn))}` : ''}`;
  if (alene(okt)) return sonenavn('sosial', okt);
  return `Sosial Americano, ${p.med.length ? `sammen med ${og(p.med.map(navn))}` : 'Miks meg'}`;
}

// ---------- Venn og fast gruppe ----------
let selv = 0;   // når spilleren sist valgte bort de andre på denne telefonen

/** Er spilleren blitt Miks meg fordi noen andre ombestemte seg? */
function mistetMakker(okt, min) {
  const samme = hentMakker(okt.id) === min.id;
  if (min.med.length) {
    if (!samme) settMakker(okt.id, min.id);
    return false;
  }
  if (samme && (!medMakker(min.sone) || Date.now() - selv < 15000)) { settMakker(okt.id, null); return false; }
  return samme;
}

/** Hvem du spiller med og en vei ut av det, eller beskjed når det ikke gjelder lenger. */
export function makkerkort(min) {
  const { okt, admin } = tilstand, test = min.sone === 'test';
  // Er testene i gang, står makkeren på siden med banen.
  if (test && okt.test) return '';
  if (mistetMakker(okt, min)) {
    return `<section class="kort stabel"><p>${test ? '<strong>Dere er ikke lenger satt opp sammen.</strong> Appen finner en ny makker til deg.' : '<strong>Du spiller nå som Miks meg.</strong> Dere er ikke lenger satt opp sammen. Appen finner makker til deg i hver kamp.'}</p>
      <button class="knapp" data-gjor="makkerSett">Den er grei</button></section>`;
  }
  if (!min.med.length) return '';
  return `<section class="kort stabel"><p>${test ? 'Du tar testene med' : 'Du spiller med'} <strong>${esc(og(min.med.map(navn)))}</strong>.</p>
    ${okt.apen || admin ? '<button class="knapp" data-gjor="spillMedAndre">' + (test ? 'Ta testene med en annen' : 'Spill med andre i stedet') + '</button>' : ''}</section>`;
}

/** Felles sjekk. Gir en ferdig side når påmelding ikke er mulig, ellers null. likevel: også når påmeldingen er stengt. */
export function stopp(id, tittel, likevel = false) {
  const { okt, pameldte, spillere, admin } = tilstand;
  const side = tekst => `${topp(tittel, '')}<p>${tekst}</p><a class="knapp" href="#hjem">Til forsiden</a>`;
  if (okt === undefined || !spillere || (okt && !pameldte)) return `${topp(tittel, '')}<p class="laster">Henter …</p>`;
  if (!okt) return side('Ingen trening er åpnet.');
  if (!spillere.some(s => s.id === id)) return side('Velg hvem du er på forsiden først.');
  if (!okt.apen && !admin && !likevel) return side('Påmeldingen er stengt. Snakk med admin hvis noe må endres.');
  return null;
}
const forHvem = (id, ellers) => (id === hentMeg() ? ellers : `For ${navn(id)}`);

export function aktivitet(id = hentMeg()) {
  const nei = stopp(id, 'Hva vil du gjøre?');
  if (nei) return nei;
  const { okt, pameldte } = tilstand, min = pamelding(id);
  return `${topp('Hva vil du gjøre?', forHvem(id, datotekst(okt.dato)), id === hentMeg() ? '#hjem' : '#pameldte')}
  ${['sosial', 'niva', 'teknikk', 'test'].filter(s => okt.soner.includes(s)).map(x => finn(SONER, x)).map(s => {
    const inne = `<span class="rad"><span class="vokser sonenavn">${sonenavn(s.id, okt)}</span><span class="liten">${pameldte.filter(p => p.sone === s.id).length} påmeldt</span></span>
      <span>${sonetekst(s.id, okt)}</span>${min?.sone === s.id ? '<strong class="liten">Valgt nå</strong>' : ''}`;
    return s.id === 'niva' ? `<button class="sonekort niva" data-gjor="meldNiva" data-id="${esc(id)}">${inne}</button>`
      : s.id === 'sosial' && okt.delt && !okt.dynamisk ? `<button class="sonekort sosial" data-gjor="meldNivaAmericano" data-id="${esc(id)}">${inne}</button>`
      : `<a class="sonekort ${s.id}" href="${lenke(s.id === 'test' ? 'meldtest' : s.id, id)}">${inne}</a>`;
  }).join('')}
  <p class="dempet liten midt bunn">Du kan være med på én aktivitet om gangen, og bytte så lenge påmeldingen er åpen.</p>`;
}

// ---------- Sosial Americano ----------
let utkast = { maate: 'miks', med: [] };

export function sosial(id = hentMeg(), ny) {
  const nei = stopp(id, 'Sosial Americano');
  if (nei) return nei;
  if (tilstand.okt.dynamisk) {
    return `${topp('Dynamisk Americano', forHvem(id, datotekst(tilstand.okt.dato)), lenke('aktivitet', id))}${slikBlirKvelden(tilstand.okt.dynamisk)}
    <div class="bunn"><button class="knapp hoved" data-gjor="meldNivaAmericano" data-id="${esc(id)}">${knapp(id, 'sosial')}</button></div>`;
  }
  if (tilstand.okt.delt) {
    return `${topp(sonenavn('sosial', tilstand.okt), forHvem(id, datotekst(tilstand.okt.dato)), lenke('aktivitet', id))}<p class="kort">${sonetekst('sosial', tilstand.okt)}</p>
    <div class="bunn"><button class="knapp hoved" data-gjor="meldNivaAmericano" data-id="${esc(id)}">${knapp(id, 'sosial')}</button></div>`;
  }
  if (ny || utkast.id !== id || utkast.sone) {
    const min = pamelding(id);
    utkast = min?.sone === 'sosial' ? { id, maate: min.maate, med: [...min.med] } : { id, maate: 'miks', med: [] };
  }
  const { andre } = finn(MAATER, utkast.maate);
  return `${topp('Sosial Americano', forHvem(id, 'Hvordan vil du spille?'), lenke('aktivitet', id))}
  <div class="stabel" role="group" aria-label="Hvordan vil du spille?">
  ${maater(utkast.maate).map(m => `<button class="valg to sosialvalg" data-gjor="maate" data-id="${m.id}" aria-pressed="${m.id === utkast.maate}"><strong>${m.navn}</strong><span class="dempet">${m.tekst}</span></button>`).join('')}</div>
  ${andre ? `<div class="stabel"><h3>${andre === 1 ? 'Hvem spiller du med?' : 'Hvem er de tre andre?'}</h3>
    ${Array.from({ length: andre }, (_, i) => {
    const m = utkast.med[i];
    return `<button class="valg ${m ? '' : 'tom'}" data-gjor="velgMed" data-id="${i}" data-spiller="${esc(id)}"><span class="vokser">${m ? esc(navn(m)) : 'Velg spiller'}</span>${m ? '<span class="dempet">Bytt</span>' : ''}</button>`;
  }).join('')}
    <p class="dempet liten">${andre === 1 ? 'Den du velger, blir meldt på sammen med deg, og kan velge Miks meg hvis det ikke passer.' : 'Alle fire blir meldt på samtidig. Passer det ikke for en av dere, går alle over til Miks meg.'}</p></div>`
    : '<p class="kort">Du trenger ikke velge noen. Appen trekker lag når treningen starter.</p>'}
  <div class="bunn"><button class="knapp hoved" data-gjor="meldSosial" data-id="${esc(id)}">${knapp(id, 'sosial')}</button></div>`;
}
const knapp = (id, sone) => (pamelding(id)?.sone === sone ? 'Lagre' : pamelding(id) ? 'Bytt aktivitet' : 'Meld på');

/** Søk og velg en spiller. grunn(id) gir en tekst når spilleren ikke kan velges. forst: { id: tekst } står øverst. */
export function velgSpiller(tittel, utelat, grunn, ferdig, forst = new Map()) {
  let treff = [];
  const rang = [...new Set(forst.values())];   // de som er nevnt først, står øverst
  const velg = async id => {
    await ferdig(id);
    // ferdig kan ha åpnet et nytt spørsmål i samme dialog.
    if (form.isConnected) document.getElementById('dialog').close();
  };
  const form = dialog(`<h2>${tittel}</h2>
    <div><label for="finn">Søk etter navn</label><input id="finn" type="search" autocomplete="off"></div>
    <ul class="liste rull" id="finntreff"></ul>`, async f => {
    // Enter i søkefeltet velger når det bare er ett treff.
    const mulige = treff.filter(s => !grunn(s.id));
    if (mulige.length === 1 && ryddNavn(f.finn.value)) await velg(mulige[0].id);
  });
  const vis = () => {
    const sok = ryddNavn(form.finn.value);
    treff = sokSpillere(tilstand.spillere ?? [], sok).filter(s => !utelat.includes(s.id)).map(s => [s, grunn(s.id) ? rang.length + 1 : forst.has(s.id) ? rang.indexOf(forst.get(s.id)) : rang.length]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
    const rader = treff.map(s => {
      const g = grunn(s.id) ?? forst.get(s.id);
      return `<li><button type="button" class="valg to" data-velg="${esc(s.id)}" ${grunn(s.id) ? 'disabled' : ''}><span>${esc(s.navn)}</span>${g ? `<span class="dempet liten">${esc(g)}</span>` : ''}</button></li>`;
    }).join('');
    form.querySelector('#finntreff').innerHTML = rader || (sok && !navnefeil(sok)
      ? `<li class="dempet">Ingen treff. Skriv hele navnet for å legge til en ny spiller.</li><li><button type="button" class="valg tom" data-nytt>Legg til «${esc(sok)}»</button></li>`
      : '<li class="dempet">Ingen treff.</li>');
  };
  form.finn.oninput = vis;
  form.querySelector('#finntreff').onclick = async e => {
    const k = e.target.closest('button');
    if (!k) return;
    k.disabled = true;
    try { await velg(k.dataset.velg ?? await data.leggTilSpiller(form.finn.value)); } catch (f) {
      form.querySelector('.feil').textContent = feiltekst(f);
      k.disabled = false;
    }
  };
  vis();
}

// ---------- Teknikk ----------
export function teknikk(id = hentMeg()) {
  const nei = stopp(id, 'Teknikk');
  if (nei) return nei;
  const { okt, pameldte } = tilstand, min = pamelding(id), ovelser = OVELSER.filter(o => okt.ovelser.includes(o.id));
  // Testene hentes bare for spilleren selv, ikke når vi melder på en annen.
  const tester = Object.fromEntries(ovelser.map(o => [o.id, id === hentMeg() ? minTest(o.id) : null]));
  const under = o => { const t = tester[o.id]; return t ? `Testen ${t.test.navn}: ${vis(t.verdi)} av 10` : o.id === 'singles' ? 'Kamp på halv bane' : ''; };
  return `${topp('Teknikk', forHvem(id, 'Velg hva du vil øve på'), lenke('aktivitet', id))}
  <div class="stabel">${ovelser.map(o => `<button class="valg teknikkvalg" data-gjor="meldTeknikk" data-id="${o.id}" data-spiller="${esc(id)}" aria-pressed="${min?.ovelse === o.id}">
    <span class="vokser"><strong>${o.navn}</strong>${under(o) ? `<br><span class="dempet liten">${under(o)}</span>` : ''}${tester[o.id]?.anbefalt ? '<br><span class="brikke anbefalt">Anbefalt for deg</span>' : ''}</span><span class="tall">${pameldte.filter(p => p.ovelse === o.id).length}</span></button>`).join('')}</div>
  ${ovelser.some(o => tester[o.id]?.anbefalt) ? '<p class="dempet liten">Anbefalingene kommer fra de siste testene dine. Du velger selv.</p>' : ''}
  <p class="dempet liten">Trykk på en kategori for å melde på. Tallet viser hvor mange som er påmeldt. Det må være minst fire i samme kategori for at den skal gi rating.</p>
  <a class="knapp" href="#ovelser">Se øvelsene</a>`;
}

// ---------- Ferdighetstest ----------
export function meldtest(id = hentMeg(), ny) {
  const nei = stopp(id, 'Ferdighetstest');
  if (nei) return nei;
  if (!tilstand.okt.soner.includes('test')) return `${topp('Ferdighetstest', '')}<p>Ferdighetstest er ikke med i dag.</p><a class="knapp" href="#hjem">Til forsiden</a>`;
  if (ny || utkast.id !== id || utkast.sone !== 'test') {
    const min = pamelding(id);
    utkast = { id, sone: 'test', maate: 'miks', med: [], ...(min?.sone === 'test' ? { maate: min.maate, med: [...min.med] } : {}) };
  }
  const m = utkast.med[0], valgene = [['miks', 'Finn en til meg', 'Appen finner en med omtrent samme rating.'], ['venn', 'Jeg velger en venn', 'Vennen blir meldt på sammen med deg, og kan velge en annen.']];
  return `${topp('Ferdighetstest', forHvem(id, datotekst(tilstand.okt.dato)), lenke('aktivitet', id))}
  <section class="kort testplan"><span class="liten">${testkrav(tilstand.okt) < tilstand.okt.tester.length ? `I dag tar du ${['', 'én', 'to', 'tre'][testkrav(tilstand.okt)]} av disse. Dere velger på banen.` : 'I dag tar vi'}</span><br><strong>${testnavn(tilstand.okt.tester)}</strong></section>
  <h3>Hvem vil du ta testene med?</h3>
  <div class="stabel" role="group" aria-label="Hvem vil du ta testene med?">${valgene.map(([v, navnet, tekst]) => `<button class="valg to testvalgt" data-gjor="maate" data-id="${v}" aria-pressed="${v === utkast.maate}"><strong>${navnet}</strong><span class="dempet">${tekst}</span></button>`).join('')}</div>
  ${utkast.maate === 'venn' ? `<button class="valg ${m ? '' : 'tom'}" data-gjor="velgMed" data-id="0" data-spiller="${esc(id)}"><span class="vokser">${m ? esc(navn(m)) : 'Velg spiller'}</span>${m ? '<span class="dempet">Bytt</span>' : ''}</button>` : ''}
  <div class="bunn"><button class="knapp hoved" data-gjor="meldTest" data-id="${esc(id)}" ${utkast.maate === 'venn' && !m ? 'disabled' : ''}>${knapp(id, 'test')}</button></div>`;
}

// ---------- Påmeldt ----------
const SLIK = {
  niva: 'De med høyest rating starter på bane 1. På banen spiller du én kamp sammen med hver av de andre. Vinneren av banen rykker opp, og den siste rykker ned.',
  sosial: 'Når admin starter treningen, viser appen bane og motstandere. Dere trenger ikke avtale noe på forhånd.',
  tabell: 'Tabellen fra del 1 avgjør nivået ditt. Du spiller Americano mot dem som havnet omtrent like høyt, med ny makker i hver kamp og så jevne lag som mulig. Alle begynner på 0 poeng.',
  tabellfelles: 'Tabellen fra del 1 avgjør hvem du møter. Du får ny makker i hver kamp, og lagene blir så jevne som mulig. Alle begynner på 0 poeng og kjemper om å vinne kvelden.',
  felles: 'Du møter spillere som er omtrent like gode som deg. Du får ny makker i hver kamp, og lagene blir så jevne som mulig. Alle er med i samme tabell og kjemper om å vinne kvelden.',
  delt: 'Spillerne deles i nivåer etter Allround-ratingen i Teknikk. Du spiller Americano på nivået ditt, med ny makker i hver kamp og så jevne lag som mulig. Når admin starter, viser appen nivå, bane og motstandere.',
  teknikk: 'To par deler en pickleballbane, med hver sin halvdel. Når admin starter treningen, ser du hvilken halvdel du begynner på.',
  test: 'To og to deler en halv bane. Når admin starter, ser du banen og makkeren din. Dere fører hver deres resultat på hver sin telefon.',
};
export function pameldt() {
  const { okt, pameldte, admin } = tilstand, id = hentMeg(), min = pamelding(id);
  if (!okt || !pameldte || !min) {
    return `${topp('Påmelding', '')}<p>${okt === undefined || (okt && !pameldte) ? 'Henter …' : okt ? 'Du er ikke påmeldt.' : 'Ingen trening er åpnet.'}</p><a class="knapp" href="#hjem">Til forsiden</a>`;
  }
  if (harPlan()) return pameldtDelt(min);
  const s = finn(SONER, min.sone), baner = banetekst(synligeBaner(okt)[min.sone]);
  const linje = { niva: `Du får bane etter rating${utenRating(okt) ? `. ${TELLER_IKKE}` : ''}`, teknikk: finn(OVELSER, min.ovelse)?.navn, sosial: okt.dynamisk ? 'Kampene blir jevnere for hver runde' : okt.delt ? (okt.felles ? 'Alle kjemper om å vinne kvelden' : 'Du møter spillere på ditt nivå') : finn(MAATER, min.maate)?.navn, test: testplan(okt) }[min.sone];
  return `${topp('Du er påmeldt', `${datotekst(okt.dato)}, ${klokke(okt.fra)}`)}
  <section class="plakat ${min.sone}"><div class="plakattittel">${sonenavn(s.id, okt)}</div><strong>${esc(linje)}</strong>
    ${baner ? `<span class="plakatbane">${baner}</span>` : ''}</section>
  ${makkerkort(min)}
  ${min.sone === 'sosial' && okt.dynamisk ? `<h2>Slik blir kvelden</h2>${slikBlirKvelden(okt.dynamisk)}` : `<section class="kort stabel"><h3>Slik blir det</h3><p>${min.sone === 'sosial' && okt.delt ? SLIK[etterTabell(okt) ? (okt.felles ? 'tabellfelles' : 'tabell') : okt.felles ? 'felles' : 'delt'] : SLIK[min.sone]}</p></section>`}
  ${okt[min.sone] ? `<a class="knapp hoved" href="#${{ niva: 'nivabane', sosial: 'bane', teknikk: 'teknikkbane', test: 'testbane' }[min.sone]}">${okt[min.sone].status === 'ferdig' ? 'Se resultatet' : 'Se banen min'}</a>` : ''}
  <a class="knapp" href="#pameldte">Se hvem som kommer</a>
  ${okt.apen || admin ? `<div class="bunn"><a class="knapp" href="#aktivitet">Bytt aktivitet</a>
    <button class="knapp fare" data-gjor="meldAv" data-id="${esc(id)}">Meld meg av</button></div>`
    : '<p class="dempet">Påmeldingen er stengt. Snakk med admin hvis noe må endres.</p>'}`;
}

// ---------- Hvem kommer ----------
const listeFra = apnetFra(/^#pameldte\b/, /^#(hjem|mer|dag|styr|innstillinger|pameldt)\b/, '#hjem');
export function pameldte(del) {
  const { okt2, fase, admin } = tilstand, to = okt2 && (del ? del === '2' : fase === 'pause');
  const okt = to ? okt2 : tilstand.okt, alle = to ? tilstand.pameldte2 : tilstand.pameldte;
  if (!okt || !alle) return `${topp('Påmeldte', '')}<p>${okt === null ? 'Ingen trening er åpnet.' : 'Henter …'}</p>`;
  const rad = p => {
    const info = p.sone === 'teknikk' ? finn(OVELSER, p.ovelse)?.navn : p.sone === 'sosial' ? (p.med.length ? `Med ${og(p.med.map(fornavn))}` : !alene(okt) ? 'Miks meg' : okt.dynamisk ? '' : (admin || (okt.sosial && visNiva(okt))) && gruppeAv(okt.grupper, p.id) >= 0 ? gruppenavn(gruppeAv(okt.grupper, p.id)) : '') : p.sone === 'test' && p.med.length ? `Med ${og(p.med.map(fornavn))}` : '';
    const inne = `<span class="vokser">${esc(p.navn)}</span><span class="dempet liten">${esc(info)}</span>`;
    return `<li>${admin ? `<button class="valg" data-gjor="endrePameldt" data-id="${esc(p.id)}">${inne}</button>` : `<div class="valg">${inne}</div>`}</li>`;
  };
  const kommer = alle.filter(p => p.sone === KOMMER);
  return `${topp('Påmeldte', `${alle.length} til ${datotekst(okt.dato).toLowerCase()}`, listeFra())}
  ${okt2 ? `<nav class="faner to" aria-label="Del"><a class="delfane" href="#pameldte/1" ${to ? '' : 'aria-current="page"'}>Del 1</a><a class="delfane" href="#pameldte/2" ${to ? 'aria-current="page"' : ''}>Del 2</a></nav>` : ''}
  ${admin ? `<p class="dempet liten">Trykk på en spiller for å bytte aktivitet eller melde av.${[okt.sosial, okt.niva, okt.teknikk, okt.test].some(x => x?.status === 'spiller') ? ' I Nivåspill går nye spillere rett inn der det er plass. I Americano er de med fra neste runde. I Teknikk og Ferdighetstest må du også oppdatere banene under Styr treningen.' : ''}</p>` : ''}
  ${SONER.filter(s => okt.soner.includes(s.id)).map(s => {
    const her = alle.filter(p => p.sone === s.id);
    return `<section class="stabel"><h2 class="${s.id}tekst">${sonenavn(s.id, okt)} <span class="tall">${her.length}</span></h2>
      <ul class="liste">${her.map(rad).join('') || '<li class="dempet">Ingen ennå.</li>'}</ul></section>`;
  }).join('')}
  ${kommer.length ? `<section class="stabel"><h2>${!bestemt(okt) ? 'Har ikke valgt' : okt.soner.length ? 'Ikke fordelt ennå' : 'Kommer'} <span class="tall">${kommer.length}</span></h2><ul class="liste">${kommer.map(rad).join('')}</ul></section>` : ''}
  ${admin && bestemt(okt) && okt.soner.length > 1 && !erStartet(okt) ? `<a class="knapp" href="#fordel/${to ? 2 : 1}">Fordel spillerne</a>` : ''}
  ${admin ? '<div class="bunn"><a class="knapp hoved" href="#meldflere">Meld på flere</a><button class="knapp" data-gjor="meldPaAndre">Meld på en spiller</button></div>' : ''}`;
}

// ---------- Knapper ----------
async function meld(el, id, valg) {
  if (id === hentMeg() && !valg.med?.length) selv = Date.now();
  // Bytter admin aktivitet for en som er på en bane, må noen ta plassen først.
  const naa = spillerNaa(id);
  let venter = false;
  if (!await lagre(el, async () => {
    venter = tilstand.admin && naa && naa !== valg.sone && avPaBane(id, valg);
    if (!venter) await data.meldPa(tilstand.okt.id, id, valg, navn);
  }) || venter) return;
  toast(id === hentMeg() ? 'Du er påmeldt' : `${navn(id)} er påmeldt`);
  if (valg.sone === 'niva') settInnNye([id]); else if (valg.sone === 'sosial') settInnAmericano([id, ...(valg.med ?? [])]);
  location.hash = id === hentMeg() ? '#pameldt' : '#pameldte';
}
function bekreftAv(id) {
  if (avPaBane(id)) return;
  const med = pamelding(id)?.med ?? [];
  dialog(`<h2>${id === hentMeg() ? 'Melde deg av?' : `Melde av ${esc(navn(id))}?`}</h2>
    ${med.length ? `<p>${esc(og(med.map(navn)))} er fortsatt påmeldt, og ${pamelding(id).sone === 'test' ? 'får en ny makker' : 'går over til Miks meg'}.</p>` : ''}
    ${spillerNaa(id) ? '<p class="varsel">Du er på en bane nå. Si fra til admin, så noen kan ta plassen din.</p>' : ''}
    <button class="knapp fare" type="submit">Meld av</button>`, async () => {
    await data.meldPa(tilstand.okt.id, id, null, navn);
    toast(id === hentMeg() ? 'Du er meldt av' : `${navn(id)} er meldt av`);
    if (id === hentMeg() && location.hash === '#pameldt') location.hash = '#hjem';
  });
}

export const pameldingValg = {
  meldNiva: el => meld(el, el.dataset.id, { sone: 'niva' }),
  meldNivaAmericano: el => meld(el, el.dataset.id, { sone: 'sosial', maate: 'miks', med: [] }),
  meldTeknikk: el => meld(el, el.dataset.spiller, { sone: 'teknikk', ovelse: el.dataset.id }),
  meldSosial: el => meld(el, el.dataset.id, { sone: 'sosial', maate: utkast.maate, med: utkast.med.filter(Boolean) }),
  meldTest: el => meld(el, el.dataset.id, { sone: 'test', maate: utkast.maate, med: utkast.maate === 'venn' ? utkast.med.filter(Boolean) : [] }),
  maate: el => {
    utkast.maate = el.dataset.id;
    utkast.med = utkast.med.slice(0, finn(MAATER, utkast.maate).andre);
    tilstand.tegn();
  },
  velgMed: el => {
    const i = Number(el.dataset.id), jeg = el.dataset.spiller, andre = utkast.med.filter((x, j) => x && j !== i);
    velgSpiller('Velg spiller', [jeg, ...andre], m => opptatt(tilstand.kart, [jeg, ...andre, m], m, navn, tilstand.admin, utkast.sone), m => {
      utkast.med = [...andre.slice(0, i), m, ...andre.slice(i)];
      tilstand.tegn();
    });
  },
  makkerSett: () => { settMakker(tilstand.okt.id, null); tilstand.tegn(); },
  spillMedAndre: () => {
    const id = hentMeg(), min = pamelding(id), med = min?.med ?? [];
    if (min?.sone === 'test') { location.hash = `#${meldside() === 'meld' ? 'meld' : 'meldtest'}`; return; }
    dialog(`<h2>Spille med andre?</h2>
      <p>Du og ${esc(og(med.map(navn)))} går over til Miks meg. Dere er fortsatt påmeldt, og får ny makker i hver kamp.</p>
      <button class="knapp hoved" type="submit">Ja, bruk Miks meg</button>`, async () => {
      selv = Date.now();
      await data.meldPa(tilstand.okt.id, id, { sone: 'sosial', maate: 'miks', med: [] }, navn);
      toast('Du spiller nå som Miks meg');
    });
  },
  meldAv: el => bekreftAv(el.dataset.id),
  meldPaAndre: () => velgSpiller('Meld på en spiller', [], id => (pamelding(id) ? 'Alt påmeldt' : null), id => { location.hash = `#${meldside()}/${encodeURIComponent(id)}`; }),
  endrePameldt: el => {
    const p = pamelding(el.dataset.id);
    if (!p) return;
    const form = dialog(`<h2>${esc(p.navn)}</h2><p>${esc(valgtekst(p))}</p>
      <button class="knapp hoved" type="submit">Bytt aktivitet</button>
      <button class="knapp fare" type="button" data-av>Meld av</button>`, () => { location.hash = `#${meldside()}/${encodeURIComponent(p.id)}`; });
    form.querySelector('[data-av]').onclick = () => bekreftAv(p.id);
  },
};
