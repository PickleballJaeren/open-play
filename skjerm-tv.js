// Storskjermen i hallen: alle banene samlet, uten innlogging. Adressen er #storskjerm.
// Mens noen spiller, veksler den mellom banene og livetabellene. Når en runde er ny eller straks starter, vises bare banene.
// Skjermen står alltid på, så den starter også neste runde når alle telefonene er låst (se neste-runde.js).
import { esc } from './ui.js';
import { tilstand } from './tilstand.js';
import { KLUBB } from './konfig.js';
import { synligeBaner, numreI } from './autobaner.js';
import { SONER, OVELSER, finn, sonenavn, datotekst, klokke, banetekst } from './pamelding.js';
import { NAVN, runderI, sekunder, nedtelling, trekk, rating } from './neste-runde.js';
import { erFerdig, res, resultattekst } from './runde.js';
import { baneneNaa, rangering, flytting } from './nivaspill.js';
import { stillinger, gruppeAv, gruppenavn } from './nivagrupper.js';
import { pluss } from './skjerm-niva.js';
import { navn } from './skjerm-pamelding.js';
import { KOMMER, bestemt, plantekst } from './deler.js';
import { testnavn, testkrav } from './tester.js';
import { banenr } from './testbane.js';
import { nivaliste } from './skjerm-live.js';
import { hentTabeller, settTabeller } from './lager.js';
import { VEKSLE, side as tabellside, merkRunder, erNy, rutenett, skrift, delTabeller, sluttid } from './storskjerm.js';

/** Fullt navn når det er plass, ellers fornavn og etternavn, og til slutt fornavn og forbokstav. */
export function kortnavn(navn, plass = 19) {
  const deler = navn.split(' ');
  if (navn.length <= plass || deler.length < 2) return navn;
  const kort = `${deler[0]} ${deler.at(-1)}`;
  return kort.length <= plass ? kort : `${deler[0]} ${deler.at(-1)[0]}.`;
}
const n = (id, plass) => esc(kortnavn(navn(id), plass));
const KORT = 14, SMAL = 0.62;   // tegn i et navn på banene, og høyden på en liten linje i forhold til et navn
const lengde = (id, plass = KORT) => kortnavn(navn(id), plass).length;
const liten = (tekst, kl = '') => `<em class="${kl}">${tekst}</em>`;
/** En rute. linjer og tegn sier hvor mye som skal få plass, og kl er hvordan den ser ut. nivaa er nivået i Nivå Americano. */
const rute = (sone, nr, info, inne, { linjer, tegn, kl = '', nivaa = -1 }) => ({ sone, nr, info, inne, linjer, tegn, kl, nivaa });

function kampflis(sone, bane, info, k, x, { under = '', ...mer } = {}) {
  const alle = [...k.a, ...k.b], ferdig = x && !x.strok, l = ider => ider.map(id => `<div>${n(id, KORT)}</div>`).join('');
  return rute(sone, bane, info, `${l(k.a)}${ferdig ? `<strong class="tvres">${resultattekst(x)}</strong>` : liten(x ? 'strøket' : 'mot')}${l(k.b)}${under ? liten(under, 'tvunder') : ''}`,
    { linjer: 4 * 1.14 + (ferdig ? 1.1 : SMAL + 0.1) + (under ? SMAL + 0.2 : 0), tegn: Math.max(...alle.map(id => lengde(id)), 10), kl: x ? 'tvferdig' : '', ...mer });
}
/** Bare hvem som er på banen, når de skal finne den. vei(id) er 'opp', 'ned' eller noe annet. */
const nyflis = (sone, bane, info, ider, vei = () => '') => rute(sone, bane, info, ider.map(id => { const m = { opp: '<small>▲ opp</small>', ned: '<small>▼ ned</small>' }[vei(id)] ?? ''; return `<div><span>${n(id, KORT)}</span>${m}</div>`; }).join(''),
  { linjer: ider.length * 1.14, tegn: Math.max(...ider.map(id => lengde(id) + (vei(id) === 'opp' || vei(id) === 'ned' ? 4.5 : 0)), 10), kl: 'tvny' });

// Når skjermen så at del 2 var i gang. Oversikten over banene står til første kamp er ført, men høyst i fem minutter.
let del2Fra = null;
function finnBane() {
  const { okt, runder } = tilstand, alle = [...runder.niva, ...runder.sosial];
  if (okt.del !== 2 || !alle.length || alle.some(r => r.nr > 1 || Object.keys(r.resultat).length)) { if (okt.del !== 2) del2Fra = null; return false; }
  del2Fra ??= Date.now();
  return Date.now() - del2Fra < 5 * 60e3;
}

// ---------- Banene ----------
let sett = null;   // når skjermen så rundene som pågår, se merkRunder
const ny = sone => tilstand.okt[sone]?.status === 'spiller' && erNy(sett?.[sone], Date.now());
const spilles = s => tilstand.okt[s]?.status === 'spiller' && (s === 'teknikk' || s === 'test' || runderI(s).length > 0);
const iGang = () => ['niva', 'sosial', 'teknikk', 'test'].filter(spilles);
/** Navnet på aktiviteten står på ruten når det er flere i gang. */
const medNavn = (kort, info) => [iGang().length > 1 ? kort : '', info].filter(Boolean).join('<br>');

function nivafliser() {
  const r = runderI('niva').at(-1), neste = sekunder('niva') !== null ? trekk('niva') : null, info = x => medNavn('Nivåspill', x);
  // I starten av del 2 leter alle etter banen sin.
  if (finnBane()) return baneneNaa(r).map(b => nyflis('niva', b.bane, info('Runde 1'), b.ider));
  if (neste) { const f = flytting(r, neste); return baneneNaa(neste).map(b => nyflis('niva', b.bane, info(`Runde ${neste.nr}`), b.ider, id => f[id].vei)); }
  return baneneNaa(r).map(b => {
    const i = b.kamper.findIndex(k => !res(r, k));
    if (i < 0) return rute('niva', b.bane, info('ferdig'), rangering(r, b, rating).map((x, j) => `<div><span>${n(x.id, KORT)}</span><i>${j + 1}</i></div>`).join(''), { linjer: b.ider.length * 1.14, tegn: Math.max(...b.ider.map(id => lengde(id) + 2)), kl: 'tvferdig' });
    const k = b.kamper[i], forrige = b.kamper.map(x => res(r, x)).findLast(x => x && !x.strok);
    const under = [k.hviler ? `${n(k.hviler, KORT)} hviler` : '', forrige ? `${k.hviler ? 'Forrige' : 'Forrige kamp'}: ${resultattekst(forrige)}` : ''].filter(Boolean).join('. ');
    return kampflis('niva', b.bane, info(`kamp ${i + 1} av ${b.kamper.length}${iGang().length > 1 ? '' : r.format === 'best3' ? '<br>best av 3' : `<br>til ${k.poeng}`}`), k, null, { under, ...(ny('niva') ? { kl: 'tvny' } : {}) });
  });
}
function americanofliser() {
  const { okt } = tilstand, r = runderI('sosial').at(-1);
  return r.kamper.map(k => {
    const x = res(r, k), nivaa = okt.delt ? gruppeAv(okt.grupper, k.a[0]) : -1;
    return kampflis('sosial', k.bane, nivaa >= 0 ? medNavn('Americano', '') : medNavn('Americano', x ? 'ferdig' : `til ${k.poeng ?? r.poeng}`), k, x, { nivaa, ...(ny('sosial') && !x ? { kl: 'tvny' } : {}) });
  });
}
/** To halvdeler på en bane, under hverandre: [[overskrift, ider]] */
const halvflis = (sone, nr, info, deler) => rute(sone, nr, info, deler.map(([tittel, ider]) => `${liten(tittel)}${ider.length ? ider.map(id => `<div>${n(id, KORT)}</div>`).join('') : '<div class="dempet">Ledig</div>'}`).join(''),
  { linjer: deler.reduce((t, [, ider]) => t + SMAL + 0.15 + Math.max(1, ider.length) * 1.14, 0), tegn: Math.max(10, ...deler.flatMap(([, ider]) => ider.map(id => lengde(id)))) });
function teknikkfliser() {
  const per = new Map();
  for (const g of tilstand.okt.teknikk.grupper) for (const b of g.baner) {
    const nr = parseInt(b.bane, 10);
    per.set(nr, [...(per.get(nr) ?? []), { ...b, ovelse: finn(OVELSER, g.ovelse).navn }]);
  }
  return [...per].map(([nr, h]) => {
    const like = new Set(h.map(x => x.ovelse)).size === 1;
    return halvflis('teknikk', nr, like ? medNavn('Teknikk', h[0].ovelse) : 'Teknikk', h.sort((a, b) => (a.bane < b.bane ? -1 : 1)).map(x => [like ? x.bane : `${x.bane} ${x.ovelse}`, x.spillere]));
  });
}
/** Bare hvem som er hvor, ingen resultater. */
function testfliser() {
  const { okt } = tilstand, per = new Map(), krav = testkrav(okt);
  for (const g of okt.test.grupper) per.set(banenr(g.bane), [...(per.get(banenr(g.bane)) ?? []), g]);
  return [...per].map(([nr, grupper]) => halvflis('test', nr, medNavn('Test', krav < okt.tester.length ? `${krav} ${krav === 1 ? 'valgfri' : 'valgfrie'}` : okt.tester.length > 2 ? 'Alle testene' : testnavn(okt.tester, 'kort')),
    ['A', 'B'].map(h => [h === 'A' ? 'Venstre' : 'Høyre', grupper.find(x => x.bane === `${nr}${h}`)?.spillere ?? []])));
}

/** Banene i bruk i rekkefølge, og numrene på dem som er ledige. */
function fliser() {
  const { okt } = tilstand, alle = [];
  if (spilles('niva')) alle.push(...nivafliser());
  if (spilles('sosial')) alle.push(...americanofliser());
  if (spilles('teknikk')) alle.push(...teknikkfliser());
  if (spilles('test')) alle.push(...testfliser());
  const brukt = new Set(alle.map(f => f.nr)), plan = numreI(okt), ledige = [];
  for (let nr = 1; nr <= okt.baner; nr++) {
    if (brukt.has(nr)) continue;
    const s = SONER.find(x => !okt[x.id] && plan[x.id].includes(nr));
    if (s) alle.push(rute(s.id, nr, 'Starter snart', `<strong class="tvsone">${sonenavn(s.id, okt)}</strong>`, { linjer: 3, tegn: 16 })); else ledige.push(nr);
  }
  return { ruter: alle.sort((a, b) => a.nr - b.nr), ledige };
}
const flisHtml = (f, skrift) => `<section class="tvrute tv-${f.sone} ${f.nivaa >= 0 ? `tv-nivaa${f.nivaa}` : ''} ${f.kl}" style="--n:${skrift.toFixed(2)}"><header><b>${f.nr}</b><span>${f.info}${f.nivaa >= 0 ? `<mark>${gruppenavn(f.nivaa)}</mark>` : ''}</span></header><div class="tvnavn">${f.inne}</div></section>`;

function banevisning() {
  const { okt } = tilstand, { ruter, ledige } = fliser(), flere = iGang().length > 1;
  const band = ['niva', 'sosial'].filter(spilles).map(s => {
    const nr = runderI(s).at(-1).nr, b = (a, c) => `<div class="tvband tv-${s}"><span>${a}</span><span>${c}</span></div>`;
    if (sekunder(s) !== null) return b(s === 'niva' ? 'Nivåspill: finn den nye banen din' : `${NAVN.sosial}: nye lag trekkes snart`, `Runde ${nr + 1} om ${nedtelling(s)} sek`);
    return ny(s) && !finnBane() ? b(`${flere ? `${NAVN[s]}, runde` : 'Runde'} ${nr}: finn banen din`, s === 'niva' ? 'Ny runde' : 'Nye lag') : '';
  }).filter(Boolean);
  if (finnBane()) band.unshift(`<div class="tvband tv-${okt.soner.length === 1 ? okt.soner[0] : 'ledig tvhvitt'}"><span>Del 2${bestemt(okt) && okt.soner.length === 1 ? `: ${plantekst(okt)}` : ' er i gang'}</span><span>Finn banen din</span></div>`);
  else if (iGang().join() === 'test') band.unshift(`<div class="tvband tv-test"><span>Ferdighetstest</span><span>${testkrav(okt) < okt.tester.length ? ['', 'Velg én test', 'Velg to tester', 'Velg tre tester'][testkrav(okt)] : testnavn(okt.tester, okt.tester.length > 2 ? 'kort' : 'navn')}</span></div>`);
  const hviler = ['niva', 'sosial'].filter(spilles).map(s => {
    const r = (s === 'niva' && sekunder(s) !== null && trekk(s)) || runderI(s).at(-1);
    return { s, tittel: s === 'niva' ? 'Venter i Nivåspill' : 'Hviler i Americano', ider: r.hviler };
  }).filter(x => x.ider.length);
  const ledig = ledige.length ? `${banetekst(ledige)} er ${ledige.length === 1 ? 'ledig' : 'ledige'}` : '';
  // De som hviler, får den tomme ruten når det er en. Ellers står de på en linje nederst.
  const { kol, rader } = rutenett(ruter.length), egen = kol * rader > ruter.length && (hviler.length || ledig), fot = !egen && (hviler.length || ledig);
  const nett = { kol, rader, band: band.length, fot: !!fot };
  // Kampene har like stor skrift, så det ser rolig ut. Rutene med to halvdeler har ofte flere navn, og regnes for seg.
  const kamper = ruter.filter(f => f.sone === 'niva' || f.sone === 'sosial'), felles = Math.min(...kamper.map(f => skrift(nett, f.tegn, f.linjer)));
  const html = ruter.map(f => flisHtml(f, kamper.includes(f) ? felles : Math.min(Number.isFinite(felles) ? felles : 9, skrift(nett, f.tegn, f.linjer)))).join('');
  const antall = hviler.reduce((t, x) => t + x.ider.length, 0), stor = Math.min(Number.isFinite(felles) ? felles : 9, skrift(nett, KORT, Math.max(4, antall * 1.14 + hviler.length + (ledig ? 1.5 : 0))));
  const hvilrute = egen ? `<section class="tvrute tv-ledig" style="--n:${stor.toFixed(2)}"><header><b class="tvhode">${hviler.length ? 'Hviler' : 'Ledig'}</b></header><div class="tvnavn">${hviler.map(x => `<em class="tv-${x.s} tvfarge">${x.s === 'niva' ? 'Nivåspill' : NAVN.sosial}</em>${x.ider.map(id => `<div>${n(id, KORT)}</div>`).join('')}`).join('')}${ledig ? liten(ledig, 'tvunder') : ''}</div></section>` : '';
  const linje = fot ? `<footer class="tvhvil"><span>${hviler.map(x => `<span class="tv-${x.s}"><strong>${x.tittel}:</strong> ${x.ider.map(id => n(id)).join(', ')}</span>`).join(' ')}</span><span class="dempet">${ledig}</span></footer>` : '';
  return `${band.join('')}<div class="tvbaner ${kol < 4 ? 'tvved' : ''}" style="--kol:${kol};--rader:${rader}">${html}${hvilrute}</div>${linje}`;
}

// ---------- Livetabellene ----------
/** Tabellene som har noe å vise. Testresultater er ikke med, og Teknikk har ingen stilling underveis. */
function tabeller() {
  const { okt } = tilstand, ut = [], rad = (plass, id, tall, m = '') => ({ plass, id, tall, m });
  if (okt.niva?.status === 'ferdig') ut.push({ sone: 'niva', tittel: 'Nivåspill', info: 'ferdig, ny rating', smal: true, rader: (okt.niva.resultat ?? []).map(r => rad(r.plass, r.id, r.til)) });
  else if (spilles('niva') && runderI('niva').at(-1).kamper.some(k => res(runderI('niva').at(-1), k))) {
    const vei = f => (!f ? '' : f.vei === 'opp' ? `<small class="opp">↑ bane ${f.til}</small>` : f.vei === 'ned' ? `<small class="ned">↓ bane ${f.til}</small>` : f.vei === 'venter' ? '<small class="ned">venter</small>' : '<small>blir</small>');
    ut.push(...nivaliste().map(b => ({ sone: 'niva', tittel: `Bane ${b.bane}`, info: b.spilt === b.antall ? 'ferdig' : `${b.spilt} av ${b.antall} kamper`, rader: b.liste.map((x, i) => rad(b.spilt ? i + 1 : '–', x.id, `${x.seire}/${x.kamper}`, vei(x.flytt))) })));
  }
  if (okt.sosial && runderI('sosial').length) stillinger(runderI('sosial'), okt).forEach(({ navn: tittel, liste }) => {
    if (liste.some(x => x.poeng)) ut.push({ sone: 'sosial', nivaa: tittel ? okt.grupper?.findIndex((_, i) => gruppenavn(i) === tittel) ?? -1 : -1, tittel: tittel ?? NAVN.sosial, info: okt.sosial.status === 'ferdig' ? 'ferdig' : tittel ? '' : `runde ${runderI('sosial').at(-1).nr}`, smal: true, rader: liste.map(x => rad(x.plass, x.id, x.poeng)) });
  });
  return delTabeller(ut);
}
function tabellvisning({ skala, kolonner }) {
  const plass = kolonner.length > 3 ? 11 : KORT;
  return `<div class="tvtabeller" style="--t:${skala}">${kolonner.map(k => `<div>${k.map(t => `<section class="tv-${t.sone} ${t.nivaa >= 0 ? `tv-nivaa${t.nivaa}` : ''}"><h2>${t.tittel}<em>${t.fortsetter ? 'fortsetter' : t.info}</em></h2><ol>${t.rader.map(x => `<li><i>${x.plass}</i><span>${n(x.id, plass)}</span>${x.m}<b>${x.tall}</b></li>`).join('')}</ol></section>`).join('')}</div>`).join('')}</div>
  <p class="tvforklar">${kolonner.flat().some(t => t.sone === 'niva' && !t.smal) ? '2/3 betyr to seire på tre kamper. Pilen viser hvem som ligger an til å bytte bane.' : ''}</p>`;
}

// ---------- Vekslingen ----------
let fra = Date.now() - VEKSLE;
/** Tabellsiden som skal vises, eller null for banene. Leter noen etter banen sin, vises bare banene. */
function visNaa() {
  const { okt, runder } = tilstand, naa = Date.now();
  if (!okt || !runder) return null;
  sett = merkRunder(sett, { niva: runderI('niva').at(-1), sosial: runderI('sosial').at(-1) }, naa);
  if (finnBane() || ['niva', 'sosial'].some(s => sekunder(s) !== null || ny(s))) { fra = naa; return null; }
  if (!iGang().length || !hentTabeller()) return null;
  const sider = tabeller(), i = tabellside(fra, naa, sider.length);
  return i === null ? null : sider[i];
}
/** Endres denne, må skjermen tegnes på nytt. */
const merke = () => { const x = visNaa(); return `${x ? JSON.stringify(x.kolonner.map(k => k.map(t => [t.tittel, t.fortsetter]))) : 'baner'}/${tilstand.okt ? [ny('niva'), ny('sosial')] : ''}`; };
let tegnet = null;

const kolonne = (sone, tittel, info, innhold) => `<section class="tvkolonne tv-${sone}"><header><b>${tittel}</b><span>${info}</span></header>${innhold}</section>`;
const qr = '<aside class="tvqr"><img src="qr.svg" alt="QR-kode til appen"><strong>Skann for å melde deg på</strong></aside>';

function forStart() {
  const { okt, pameldte } = tilstand, nummer = synligeBaner(okt), MAKS = 24;
  const { okt2 } = tilstand, plan = [[1, okt], [2, okt2]].filter(([, o]) => o).map(([d, o]) => `<span><strong>Del ${d}:</strong> ${plantekst(o)}</span>`).join('');
  const kommer = pameldte.filter(p => p.sone === KOMMER);
  return `<h2 class="tvtid">${okt.del === 2 ? 'Del 2 starter snart' : `${datotekst(okt.dato)}, ${klokke(okt.fra)}–${klokke(okt.til)}`}</h2>${okt2 ? `<p class="tvplan">${plan}</p>` : ''}
  <div class="tvkolonner">${SONER.filter(s => okt.soner.includes(s.id)).map(s => {
    const her = pameldte.filter(p => p.sone === s.id), nr = nummer[s.id];
    return kolonne(s.id, sonenavn(s.id, okt), `${her.length} påmeldt${nr.length ? `, bane ${nr.length > 1 ? `${nr[0]}–${nr.at(-1)}` : nr[0]}` : ''}`,
      `<ul class="${her.length > 12 ? 'tvmange' : ''}">${her.slice(0, MAKS).map(p => `<li>${n(p.id, her.length > 12 ? 12 : 18)}</li>`).join('')}${her.length > MAKS ? `<li>og ${her.length - MAKS} til</li>` : ''}</ul>`);
  }).join('')}${kommer.length || !okt.soner.length ? kolonne('ledig', bestemt(okt) ? plantekst(okt) : 'Ikke valgt', `${kommer.length} kommer`, `<ul class="${kommer.length > 12 ? 'tvmange' : ''}">${kommer.slice(0, MAKS).map(p => `<li>${n(p.id, kommer.length > 12 ? 12 : 18)}</li>`).join('')}${kommer.length > MAKS ? `<li>og ${kommer.length - MAKS} til</li>` : ''}</ul>`) : ''}${okt.apen ? qr : ''}</div>`;
}

/** Pausen: resultatene fra del 1, og hva som skjer i del 2. Velger spillerne selv, veksler skjermen mellom de to. */
const vekslesiden = () => Math.floor(Date.now() / 20000) % 2;
let side = null;
function pausen() {
  const { okt2, pameldte2 } = tilstand, fri = !bestemt(okt2), MAKS = 9;
  if (!pameldte2) return '<p class="tvmidt">Henter …</p>';
  side = vekslesiden();
  if (!fri || side) return `<div class="tvband tv-${!fri && okt2.soner.length === 1 ? okt2.soner[0] : 'ledig tvhvitt'}"><span>Del 2: ${fri ? 'Velg i appen' : plantekst(okt2)}</span><span>${fri ? '' : 'Starter snart'}</span></div>${etterSlutt('Resultater fra del 1')}`;
  return `<div><h2 class="tvstor">Del 2: Hva vil du spille nå?</h2><p class="dempet">Velg i appen. Gjør du ingenting, fortsetter du med det samme.</p></div>
  <div class="tvkolonner">${SONER.filter(s => okt2.soner.includes(s.id)).map(s => {
    const her = pameldte2.filter(p => p.sone === s.id);
    return kolonne(s.id, sonenavn(s.id, okt2), `${her.length} valgt`, `<ul>${her.slice(0, MAKS).map(p => `<li>${n(p.id)}</li>`).join('')}${her.length > MAKS ? `<li>og ${her.length - MAKS} til</li>` : ''}</ul>`);
  }).join('')}${qr.replace('Skann for å melde deg på', 'Skann og velg')}</div>`;
}

function etterSlutt(tittel = 'Takk for i kveld!') {
  const { okt } = tilstand, MAKS = 10, rad = (plass, id, tall, mer = '') => `<li><i>${plass}</i><span>${n(id)}</span><b>${tall}</b>${mer}</li>`;
  const ut = [];
  if (okt.niva) ut.push(kolonne('niva', NAVN.niva, 'ny rating', `<ol>${(okt.niva.resultat ?? []).slice(0, MAKS).map(r => rad(r.plass, r.id, r.til, `<small>${pluss(r.til - r.fra)}</small>`)).join('')}</ol>`));
  if (okt.sosial) stillinger(runderI('sosial'), okt).forEach(({ navn: gruppe, liste }) => ut.push(kolonne('sosial', gruppe ?? NAVN.sosial, 'poeng', `<ol>${liste.slice(0, MAKS).map(x => rad(x.plass, x.id, x.poeng)).join('')}</ol>`)));
  if (okt.teknikk) ut.push(kolonne('teknikk', NAVN.teknikk, 'endte på bane', `<ol>${(okt.teknikk.resultat ?? []).slice(0, MAKS).map(r => rad('', r.id, r.slutt, `<small>${pluss(r.til - r.fra)}</small>`)).join('')}</ol>`));
  if (okt.test) ut.push(kolonne('test', NAVN.test, testnavn(okt.tester), '<p>Resultatet ditt ligger under Min utvikling i appen.</p>'));
  return `<h2 class="tvtid">${tittel}</h2><div class="tvkolonner">${ut.join('')}</div>`;
}

export function storskjerm() {
  startTv();
  const { okt, runder, pameldte, spillere, feil } = tilstand, klar = okt && runder && pameldte && spillere;
  const tabell = klar && tilstand.fase !== 'pause' ? visNaa() : null;
  tegnet = klar ? merke() : null;
  const gang = klar ? iGang() : [], r = gang.length === 1 ? runderI(gang[0]).at(-1) : null;
  const info = tabell ? `<strong>Livetabell${gang.length > 1 ? 'er' : ''}</strong>${gang.length === 1 ? ` ${NAVN[gang[0]]}, runde ${r?.nr}` : ''}`
    : gang.length === 1 ? `<strong>${NAVN[gang[0]]}</strong>${r ? ` runde ${r.nr}${erFerdig(r) ? ' ferdig' : gang[0] === 'sosial' ? `, til ${r.poeng}` : ''}` : ''}` : gang.length ? `<strong>${['', '', 'To', 'Tre', 'Fire'][gang.length]} aktiviteter i gang</strong>` : '';
  const topp = `<header class="tvtopp"><h1>Open Play</h1><span class="tvinfo">${info}</span><span class="tvinfo" id="tvslutt">${gang.length ? sluttid(okt, new Date()) : ''}</span>${gang.some(s => s === 'niva' || s === 'sosial') ? `<button class="tvknapp" data-gjor="tvTabeller">Tabeller: ${hentTabeller() ? 'på' : 'av'}</button>` : ''}<button class="tvknapp" data-gjor="tvFull">Fullskjerm</button><a class="tvknapp" href="#hjem">Lukk</a><time id="tvklokke">${naa()}</time></header>`;
  if (okt === undefined || !spillere || (okt && !(runder && pameldte))) return `${topp}<p class="tvmidt">${feil ? esc(feil) : 'Henter …'}</p>`;
  if (!okt) return `${topp}<div class="tvmidt"><p>${esc(KLUBB.navn)}<br>Ingen trening er åpnet.</p>${qr.replace('Skann for å melde deg på', 'Skann for å åpne appen')}</div>`;
  const startet = ['niva', 'sosial', 'teknikk', 'test'].filter(s => okt[s]);
  if (!startet.length) return topp + forStart();
  if (tilstand.fase === 'pause') return topp + pausen();
  return topp + (!tilstand.okt2 && startet.every(s => okt[s].status === 'ferdig') ? etterSlutt() : tabell ? tabellvisning(tabell) : banevisning());
}

// ---------- Holde skjermen i gang ----------
const naa = () => new Date().toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' }).replace(':', '.');
const pa = () => location.hash.startsWith('#storskjerm');
let i = false, vaken = null, apnet = Date.now();

async function holdVaken() {
  if (!pa() || document.visibilityState !== 'visible' || (vaken && !vaken.released)) return;
  try { vaken = await navigator.wakeLock?.request('screen'); } catch { /* ikke støttet, eller lavt batteri */ }
}
function startTv() {
  if (i) return;
  i = true;
  holdVaken();
  document.addEventListener('visibilitychange', holdVaken);
  addEventListener('hashchange', () => { if (pa()) holdVaken(); else { vaken?.release().catch(() => {}); vaken = null; } });
  setInterval(() => {
    const el = document.getElementById('tvklokke');
    if (el) el.textContent = naa();
    const slutt = document.getElementById('tvslutt');
    if (slutt?.textContent && tilstand.okt) slutt.textContent = sluttid(tilstand.okt, new Date());
    if (pa() && tegnet !== null && tilstand.fase !== 'pause' && tegnet !== merke()) tilstand.tegn();
    if (pa() && ((tilstand.fase === 'pause' && side !== vekslesiden()) || (del2Fra && Date.now() - del2Fra > 5 * 60e3))) { if (del2Fra) del2Fra = 0; tilstand.tegn(); }
    // En skjerm som står på i dagevis, må hente nye versjoner av appen når det ikke er trening.
    const { okt } = tilstand, opptatt = okt && ['niva', 'sosial', 'teknikk', 'test'].some(s => okt[s]?.status === 'spiller');
    if (pa() && navigator.onLine && !opptatt && Date.now() - apnet > 20 * 3600e3) location.reload();
  }, 1000);
}
export const tvValg = {
  tvTabeller: () => { settTabeller(!hentTabeller()); fra = Date.now(); tilstand.tegn(); },
  tvFull: () => { document.documentElement.requestFullscreen?.().catch(() => {}); },
};
