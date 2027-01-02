// Storskjermen i hallen: alle banene samlet, uten innlogging. Adressen er #storskjerm.
// Mens noen spiller, veksler den mellom banene og livetabellene. Når en runde er ny eller straks starter, vises bare banene.
// Skjermen står alltid på, så den starter også neste runde når alle telefonene er låst (se neste-runde.js).
import { esc } from './ui.js';
import { tilstand } from './tilstand.js';
import { KLUBB } from './konfig.js';
import { synligeBaner, numreI } from './autobaner.js';
import { SONER, OVELSER, finn, sonenavn, datotekst, klokke, banetekst, utenRating } from './pamelding.js';
import { NAVN, runderI, sekunder, nedtelling, trekk, rating, stopp } from './neste-runde.js';
import { erFerdig, res, resultattekst, kanStoppes } from './runde.js';
import { baneneNaa, rangering, flytting } from './nivaspill.js';
import { rundetekst, iFinalen } from './dynamisk.js';
import { flestPoeng } from './skjerm-dynamisk.js';
import { stillinger, gruppeAv, gruppenavn, visNiva } from './nivagrupper.js';
import { pluss } from './skjerm-niva.js';
import { navn } from './skjerm-pamelding.js';
import { KOMMER, bestemt, plantekst, etterTabell } from './deler.js';
import { testnavn, testkrav } from './tester.js';
import { banenr } from './testbane.js';
import { medPlass } from './teknikk.js';
import { nivaliste, forrigeliste } from './skjerm-live.js';
import { hentTabeller, settTabeller } from './lager.js';
import { VEKSLE, side as tabellside, merkRunder, erNy, HOYDE, rutenett, skrift, storst, delTabeller, navneliste, utfall, pallen, femBeste, fordelResultat, sluttid } from './storskjerm.js';

/** Fullt navn når det er plass, ellers fornavn og etternavn, og til slutt fornavn og forbokstav. */
export function kortnavn(navn, plass = 19) {
  const deler = navn.split(' ');
  if (navn.length <= plass || deler.length < 2) return navn;
  const kort = `${deler[0]} ${deler.at(-1)}`;
  return kort.length <= plass ? kort : `${deler[0]} ${deler.at(-1)[0]}.`;
}
const n = (id, plass) => esc(kortnavn(navn(id), plass));
const KORT = 14, LINJE = 1.12, SMAL = 0.62;   // tegn i et navn på banene, høyden på et navn, og på en liten linje i forhold til det
const lengde = (id, plass = KORT) => kortnavn(navn(id), plass).length;
const liten = (tekst, kl = '') => `<em class="${kl}">${tekst}</em>`;
/** En rute. linjer og tegn sier hvor mye som skal få plass, og kl er hvordan den ser ut. nivaa er nivået i Nivå Americano. */
const rute = (sone, nr, info, inne, { linjer, tegn, kl = '', nivaa = -1 }) => ({ sone, nr, info, inne, linjer, tegn, kl, nivaa });

function kampflis(sone, bane, info, k, x, { under = '', ...mer } = {}) {
  const alle = [...k.a, ...k.b], ferdig = x && !x.strok, u = utfall(x), l = s => k[s].map(id => `<div class="${u[s]}">${n(id, KORT)}</div>`).join('');
  return rute(sone, bane, info, `${l('a')}${ferdig ? `<strong class="tvres">${resultattekst(x)}</strong>` : liten(x ? 'strøket' : 'mot')}${l('b')}${under ? liten(under, 'tvunder') : ''}`,
    { linjer: 4 * LINJE + 0.8 + (under ? SMAL + 0.2 : 0), tegn: Math.max(...alle.map(id => lengde(id)), 9), kl: x ? 'tvferdig' : '', ...mer });
}
/** Hvem som skal til banen i neste runde. vei(id) er 'opp', 'ned' eller noe annet. */
const nesteflis = (sone, bane, info, ider, vei) => rute(sone, bane, info, ider.map(id => { const m = { opp: '<small class="opp">▲ opp</small>', ned: '<small class="ned">▼ ned</small>' }[vei(id)] ?? ''; return `<div><span>${n(id, m ? 10 : KORT)}</span>${m}</div>`; }).join(''),
  { linjer: Math.max(5.2, ider.length * LINJE), tegn: Math.max(...ider.map(id => (['opp', 'ned'].includes(vei(id)) ? lengde(id, 10) + 5.4 : lengde(id))), 9) });

// ---------- Banene ----------
/** Dynamisk Americano: nok baner er ferdige, så resten stopper etter ballvekslingen. */
const sisteBall = () => { const r = spilles('sosial') && runderI('sosial').at(-1); return !!r?.fase && kanStoppes(r) && !erFerdig(r); };
const rundenavn = r => (r.fase && tilstand.okt.dynamisk ? rundetekst(tilstand.okt.dynamisk, r) : `runde ${r.nr}`);
let sett = null;   // når skjermen så rundene som pågår, se merkRunder
const ny = sone => tilstand.okt[sone]?.status === 'spiller' && erNy(sett?.[sone], Date.now());
const spilles = s => tilstand.okt[s]?.status === 'spiller' && (s === 'teknikk' || s === 'test' || runderI(s).length > 0);
const iGang = () => ['niva', 'sosial', 'teknikk', 'test'].filter(spilles);
/** Navnet på aktiviteten står på ruten når det er flere i gang. */
const medNavn = (kort, info) => [iGang().length > 1 ? kort : '', info].filter(Boolean).join('<br>');

function nivafliser() {
  const r = runderI('niva').at(-1), neste = sekunder('niva') !== null ? trekk('niva') : null, info = x => medNavn('Nivåspill', x);
  if (neste) { const f = flytting(r, neste); return baneneNaa(neste).map(b => nesteflis('niva', b.bane, info(`Runde ${neste.nr}`), b.ider, id => f[id].vei)); }
  return baneneNaa(r).map(b => {
    const i = b.kamper.findIndex(k => !res(r, k));
    if (i < 0) return rute('niva', b.bane, info('Ferdig'), rangering(r, b, rating).map((x, j) => `<div><span>${n(x.id, KORT)}</span><i>${j + 1}</i></div>`).join(''), { linjer: Math.max(4.8, b.ider.length * LINJE), tegn: Math.max(...b.ider.map(id => lengde(id) + 2)), kl: 'tvferdig' });
    const k = b.kamper[i], til = r.format === 'best3' ? 'Best av 3' : `Til ${k.poeng}`;
    return kampflis('niva', b.bane, info(`Kamp ${i + 1} av ${b.kamper.length}${iGang().length > 1 ? '' : `<br>${til}`}`), k, null, { under: k.hviler ? `${n(k.hviler, KORT)} hviler` : '' });
  });
}
function americanofliser() {
  const { okt } = tilstand, r = runderI('sosial').at(-1);
  return r.kamper.map(k => {
    const x = res(r, k), nivaa = visNiva(okt) ? gruppeAv(okt.grupper, k.a[0]) : -1;
    return kampflis('sosial', k.bane, nivaa >= 0 ? medNavn('Americano', '') : medNavn('Americano', x ? 'Ferdig' : sisteBall() ? 'Siste ball' : `Til ${k.poeng ?? r.poeng}`), k, x, { nivaa });
  });
}
/** To halvdeler på en bane, under hverandre: [[overskrift, ider]] */
const halvflis = (sone, nr, info, deler) => rute(sone, nr, info, deler.map(([tittel, ider]) => `${liten(tittel)}${ider.length ? ider.map(id => `<div>${n(id, KORT)}</div>`).join('') : '<div class="dempet">Ledig</div>'}`).join(''),
  { linjer: deler.reduce((t, [, ider]) => t + SMAL + 0.15 + Math.max(1, ider.length) * LINJE, 0), tegn: Math.max(9, ...deler.map(([tittel]) => tittel.length * 0.46), ...deler.flatMap(([, ider]) => ider.map(id => lengde(id)))) });
function teknikkfliser() {
  const per = new Map();
  for (const g of tilstand.okt.teknikk.grupper) for (const b of g.baner) {
    const nr = parseInt(b.bane, 10);
    per.set(nr, [...(per.get(nr) ?? []), { ...b, navn: medPlass(g, b.bane), ovelse: finn(OVELSER, g.ovelse).navn }]);
  }
  return [...per].map(([nr, h]) => {
    const like = new Set(h.map(x => x.ovelse)).size === 1;
    return halvflis('teknikk', nr, like ? medNavn('Teknikk', h[0].ovelse) : 'Teknikk', h.sort((a, b) => (a.bane < b.bane ? -1 : 1)).map(x => [like ? x.navn : `${x.navn} ${x.ovelse}`, x.spillere]));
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

/** Høyden under toppen, i hundredeler av bredden (--u). Mer enn på en TV når skjermen er en iPad. */
function hoyde() {
  const u = Math.min(innerWidth / 100, innerHeight * 0.017778), m = document.querySelector('main'), p = m && getComputedStyle(m);
  return p && document.body.classList.contains('tv') ? (innerHeight - parseFloat(p.paddingTop) - parseFloat(p.paddingBottom)) / u - 5.8 : HOYDE;
}

function banevisning() {
  const { okt } = tilstand, { ruter, ledige } = fliser(), band = [];
  if (iGang().join() === 'test') band.push(`<div class="tvband tv-test"><span>Ferdighetstest</span><span>${testkrav(okt) < okt.tester.length ? ['', 'Velg én test', 'Velg to tester', 'Velg tre tester'][testkrav(okt)] : testnavn(okt.tester, okt.tester.length > 2 ? 'kort' : 'navn')}</span></div>`);
  if (sisteBall()) band.push('<div class="tvband tvball"><span>Siste ball!</span><span>Spill ferdig ballvekslingen, og før stillingen</span></div>');
  if (stopp('sosial') === 'finale') band.push('<div class="tvband tvball"><span>Finalerundene starter snart</span><span>Alle begynner på 0 poeng</span></div>');
  const hviler = ['niva', 'sosial'].filter(spilles).map(s => {
    const r = (s === 'niva' && sekunder(s) !== null && trekk(s)) || runderI(s).at(-1);
    return { s, tittel: s === 'niva' ? 'Venter i Nivåspill' : 'Hviler i Americano', ider: r.hviler };
  }).filter(x => x.ider.length);
  const ledig = ledige.length ? `${banetekst(ledige)} er ${ledige.length === 1 ? 'ledig' : 'ledige'}` : '';
  // De som hviler, får den tomme ruten når det er en. Ellers står de på en linje nederst.
  const { kol, rader } = rutenett(ruter.length), egen = kol * rader > ruter.length && (hviler.length || ledig), fot = !egen && (hviler.length || ledig);
  const nett = { kol, rader, band: band.length, fot: !!fot, hoyde: hoyde() };
  // Kampene har like stor skrift, så det ser rolig ut. Rutene med to halvdeler har ofte flere navn, og regnes for seg.
  const kamper = ruter.filter(f => f.sone === 'niva' || f.sone === 'sosial'), { ved, felles } = storst(nett, kamper.length ? kamper : ruter);
  nett.ved = ved;
  const html = ruter.map(f => flisHtml(f, kamper.includes(f) ? felles : Math.min(felles, skrift(nett, f.tegn, f.linjer)))).join('');
  const antall = hviler.reduce((t, x) => t + x.ider.length, 0), stor = Math.min(felles, skrift(nett, KORT, Math.max(4, antall * LINJE + hviler.length + (ledig ? 1.5 : 0))));
  const hvilrute = egen ? `<section class="tvrute tv-ledig" style="--n:${stor.toFixed(2)}"><header><b class="tvhode">${hviler.length ? 'Hviler' : 'Ledig'}</b></header><div class="tvnavn">${hviler.map(x => `<em class="tv-${x.s} tvfarge">${x.s === 'niva' ? 'Nivåspill' : NAVN.sosial}</em>${x.ider.map(id => `<div>${n(id, KORT)}</div>`).join('')}`).join('')}${ledig ? liten(ledig, 'tvunder') : ''}</div></section>` : '';
  const linje = fot ? `<footer class="tvhvil"><span>${hviler.map(x => `<span class="tv-${x.s}"><strong>${x.tittel}:</strong> ${x.ider.map(id => n(id)).join(', ')}</span>`).join(' ')}</span><span class="dempet">${ledig}</span></footer>` : '';
  return `${band.join('')}<div class="tvbaner ${ved ? 'tvved' : ''}" style="--kol:${kol};--rader:${rader}">${html}${hvilrute}</div>${linje}`;
}

// ---------- Livetabellene ----------
/** Nummeret på nivået i Nivå Americano, så det får sin farge. -1 når alle spiller mot alle. */
const nivaanr = tittel => (tittel ? tilstand.okt.grupper?.findIndex((_, i) => gruppenavn(i) === tittel) ?? -1 : -1);
const farge = d => (d > 0 ? 'opp' : d < 0 ? 'ned' : 'dempet');
/** Tabellene som har noe å vise. Testresultater er ikke med, og Teknikk har ingen stilling underveis. */
function tabeller() {
  const { okt } = tilstand, ut = [], rad = (plass, id, tall, mer = {}) => ({ plass, id, tall, ...mer });
  if (okt.niva?.status === 'ferdig') ut.push({ sone: 'niva', tittel: 'Nivåspill', info: 'ferdig', ...(utenRating(okt) ? { rader: (okt.niva.resultat ?? []).map(r => rad(r.plass, r.id, '')) } : { hoder: ['Rating', '+/−'], rader: (okt.niva.resultat ?? []).map(r => rad(r.plass, r.id, r.til, { diff: r.til - r.fra, farge: true })) }) });
  else if (spilles('niva')) {
    // Til den første kampen i runden er ført, står resultatet fra forrige runde. I runde 1 er det ingenting å vise.
    const forrige = !runderI('niva').at(-1).kamper.some(k => res(runderI('niva').at(-1), k));
    const vei = f => (f?.vei === 'opp' ? `<small class="opp">↑ bane ${f.til}</small>` : f?.vei === 'ned' ? `<small class="ned">↓ bane ${f.til}</small>` : f?.vei === 'venter' ? '<small class="ned">venter</small>' : f?.nytt ? `<small>bane ${f.til}</small>` : '');
    ut.push(...(forrige ? forrigeliste() : nivaliste()).map(b => ({ sone: 'niva', forrige, bane: b.bane, tittel: `Bane ${b.bane}`, info: forrige ? 'forrige runde' : b.spilt === b.antall ? 'ferdig' : `${b.spilt} av ${b.antall} kamper`, hoder: ['Seire', '+/−'], ulikt: new Set(b.liste.map(x => x.kamper)).size > 1,
      rader: b.liste.map((x, i) => rad(b.spilt ? i + 1 : '–', x.id, x.seire, { m: vei(x.flytt), diff: x.diff })) })));
  }
  const finale = okt.dynamisk && iFinalen(runderI('sosial'));
  if (okt.sosial && runderI('sosial').length) stillinger(runderI('sosial'), okt).forEach(({ navn: tittel, liste }) => {
    const ferdig = okt.sosial.status === 'ferdig';
    if (liste.some(x => x.poeng)) ut.push({ sone: 'sosial', nivaa: nivaanr(tittel), tittel: finale ? 'Finalen' : tittel ?? NAVN.sosial, info: ferdig ? 'ferdig' : finale ? 'alle startet på 0' : tittel ? '' : rundenavn(runderI('sosial').at(-1)).toLowerCase(), smal: true, rader: (ferdig ? pallen(liste) : liste).map(x => rad(x.plass, x.id, x.poeng, { kl: x.kl })) });
  });
  return delTabeller(ut);
}
function tabellvisning({ skala, kolonner, nett, bredde = 1 }) {
  const plass = kolonner.length > 3 ? 11 : KORT, alle = [...(nett?.baner ?? []), ...kolonner.flat()];
  const forklar = [alle.some(t => t.rader.some(x => x.m)) ? (alle.some(t => t.forrige) ? 'Pilen viser hvem som byttet bane.' : 'Pilen viser hvem som ligger an til å bytte bane.') : '', alle.some(t => t.ulikt) ? 'Har noen spilt færre kamper enn de andre på banen, går rekkefølgen etter snittet per kamp.' : ''].filter(Boolean).join(' ');
  const tabell = t => `<section class="tv-${t.sone} ${t.nivaa >= 0 ? `tv-nivaa${t.nivaa}` : ''}"><h2>${t.tittel}<em>${t.fortsetter ? 'fortsetter' : t.info}</em>${(t.hoder ?? []).map((h, i) => `<em class="tvhode${i}">${h}</em>`).join('')}</h2><ol>${t.rader.map(x => `<li class="${x.kl ?? ''}"><i>${x.plass}</i><span>${n(x.id, x.m ? (skala < 0.8 ? 9 : 10) : x.farge ? 11 : plass)}</span>${x.m ?? ''}<b>${x.tall}</b>${x.diff === undefined ? '' : `<b class="tvdiff ${x.farge ? farge(x.diff) : ''}">${pluss(x.diff)}</b>`}</li>`).join('')}</ol></section>`;
  return `<div class="tvtabeller" style="--t:${skala}${nett ? `;grid-template-columns:minmax(0,${nett.kol}fr)${` minmax(0,${bredde}fr)`.repeat(kolonner.length)}` : ''}">${nett ? `<div class="tvnett" style="--kol:${nett.kol};--rader:${nett.rader}">${nett.baner.map(tabell).join('')}</div>` : ''}${kolonner.map(k => `<div>${k.map(tabell).join('')}</div>`).join('')}</div>
  <p class="tvforklar">${forklar}</p>`;
}

// ---------- Vekslingen ----------
let fra = Date.now() - VEKSLE;
/** Tabellsiden som skal vises, eller null for banene. Er en runde ny, vises bare banene, så alle finner sin. */
function visNaa() {
  const { okt, runder } = tilstand, naa = Date.now();
  if (!okt || !runder) return null;
  sett = merkRunder(sett, { niva: runderI('niva').at(-1), sosial: runderI('sosial').at(-1) }, naa);
  if (['niva', 'sosial'].some(s => sekunder(s) !== null || ny(s)) || sisteBall()) { fra = naa; return null; }
  if (!iGang().length || !hentTabeller()) return null;
  const sider = tabeller(), i = tabellside(fra, naa, sider.length);
  return i === null ? null : sider[i];
}
/** Endres denne, må skjermen tegnes på nytt. */
const merke = () => { const x = visNaa(); return `${x ? JSON.stringify([x.nett?.baner.map(t => t.bane), x.kolonner.map(k => k.map(t => [t.tittel, t.fortsetter]))]) : 'baner'}/${hoyde().toFixed(1)}`; };
let tegnet = null;

const qr = '<aside class="tvqr"><img src="qr.svg" alt="QR-kode til appen"><strong>Skann for å melde deg på</strong></aside>';

/**
 * Aktivitetene ved siden av hverandre, med alle navnene. kols er [{ sone, tittel, ider, ord, bane }], og over er høyden på det som står over dem.
 * Alle får samme skrift, så stor som den fulleste ruten tillater. Er det plass, står etternavnet helt ut.
 */
function navnekolonner(kols, over, medQr) {
  const bredde = (95.8 - (medQr ? 21 : 0) - (kols.length - 1) * 1.4) / kols.length - 3.4, hoyde_ = hoyde() - over - (kols.length > 1 ? 13.2 : 10);
  const finn_ = plass => kols.map(k => navneliste({ antall: k.ider.length, tegn: Math.max(0, ...k.ider.map(id => lengde(id, plass))), bredde, hoyde: hoyde_ })), minst = l => Math.min(...l.map(x => x.f));
  const lang = finn_(18), kort = finn_(12), plass = minst(lang) >= minst(kort) * 0.85 ? 18 : 12, valgt = plass === 18 ? lang : kort, f = minst(valgt);
  return kols.map((k, i) => `<section class="tvkolonne tvpam tv-${k.sone}"><header><b>${k.tittel}</b><span><strong>${k.ider.length}</strong> ${k.ord}${k.bane ? ` · ${k.bane}` : ''}</span></header>
    <ul style="--f:${f.toFixed(2)};--rader:${Math.max(valgt[i].rader, Math.min(k.ider.length || 1, Math.floor(hoyde_ / f / 1.32)))}">${k.ider.map(id => `<li>${n(id, plass)}</li>`).join('')}</ul></section>`).join('');
}

function forStart() {
  const { okt, okt2, pameldte } = tilstand, nummer = synligeBaner(okt);
  const plan = [[1, okt], [2, okt2]].filter(([, o]) => o).map(([d, o]) => `<span><strong>Del ${d}:</strong> ${plantekst(o)}${etterTabell(o) ? ', etter tabellen i del 1' : ''}</span>`).join('');
  const kommer = pameldte.filter(p => p.sone === KOMMER).map(p => p.id), kols = SONER.filter(s => okt.soner.includes(s.id)).map(s => {
    const nr = nummer[s.id];
    return { sone: s.id, tittel: sonenavn(s.id, okt), ider: pameldte.filter(p => p.sone === s.id).map(p => p.id), ord: 'påmeldt', bane: nr.length ? `bane ${nr.length > 1 ? `${nr[0]}–${nr.at(-1)}` : nr[0]}` : '' };
  });
  // Har ikke admin fordelt spillerne ennå, skal ikke tomme ruter ta plassen fra navnene.
  if (kommer.length) kols.splice(0, kols.length, ...kols.filter(k => k.ider.length));
  if (kommer.length || !okt.soner.length) kols.push({ sone: 'ledig', tittel: bestemt(okt) ? plantekst(okt) : 'Ikke valgt', ider: kommer, ord: 'kommer' });
  return `<h2 class="tvtid">${okt.del === 2 ? 'Del 2 starter snart' : `${datotekst(okt.dato)}, ${klokke(okt.fra)}–${klokke(okt.til)}`}</h2>${okt2 ? `<p class="tvplan">${plan}</p>` : ''}
  <div class="tvkolonner">${navnekolonner(kols, okt2 ? 7.6 : 4.2, okt.apen)}${okt.apen ? qr : ''}</div>`;
}

/** Pausen: resultatene fra del 1, og hva som skjer i del 2. Velger spillerne selv, veksler skjermen mellom de to. */
const vekslesiden = () => Math.floor(Date.now() / 20000) % 2;
let side = null;
function pausen() {
  const { okt2, pameldte2 } = tilstand, fri = !bestemt(okt2);
  if (!pameldte2) return '<p class="tvmidt">Henter …</p>';
  side = vekslesiden();
  if (!fri || side) return `<div class="tvband tv-${!fri && okt2.soner.length === 1 ? okt2.soner[0] : 'ledig tvhvitt'}"><span>Del 2: ${fri ? 'Velg i appen' : plantekst(okt2)}</span><span>${fri ? '' : 'Starter snart'}</span></div>${etterSlutt('Resultater fra del 1', 1)}`;
  return `<div><h2 class="tvstor">Del 2: Hva vil du spille nå?</h2><p class="dempet">Velg i appen. Gjør du ingenting, fortsetter du med det samme.</p></div>
  <div class="tvkolonner">${navnekolonner(SONER.filter(s => okt2.soner.includes(s.id)).map(s => ({ sone: s.id, tittel: sonenavn(s.id, okt2), ider: pameldte2.filter(p => p.sone === s.id).map(p => p.id), ord: 'valgt' })), 10, true)}${qr.replace('Skann for å melde deg på', 'Skann og velg')}</div>`;
}

/** Hvor bred en rad er, i skriftstørrelser: plassen, navnet, tallet og endringen. Vinneren har større skrift. */
const NAVNEPLASS = 12;
const radbredde = liste => Math.max(8, ...liste.map(x => {
  const navnet = lengde(x.id, NAVNEPLASS) * 0.57 + String(x.tall).length * 0.6 + 1;
  return x.kl === 'vinner' ? 1.35 * navnet + 2 : (x.kl ? 1.2 : 1) * (navnet + (x.plass === '' ? 0 : 1.8)) + (x.diff === undefined ? 0 : 3.4);
}));
const poengrad = x => `<li class="${x.kl ?? ''}">${x.kl === 'vinner' ? `<em>${x.delt ? 'Delt vinner' : 'Vinner'}</em>` : ''}<i>${x.plass}</i><span>${n(x.id, NAVNEPLASS)}</span><b>${x.tall}</b>${x.diff === undefined ? '' : `<b class="tvdiff ${farge(x.diff)}">${pluss(x.diff)}</b>`}</li>`;
/** Americano alene på skjermen: vinneren stort, og plass to til fem ved siden av. Flere vinnere står under hverandre. */
function pallvisning(liste, plass) {
  const vinnere = liste.filter(x => x.kl === 'vinner'), resten = liste.filter(x => x.kl !== 'vinner'), tegn = l => Math.max(9, ...l.map(x => lengde(x.id)));
  const stor = Math.min(6.2, 41 / (tegn(vinnere) * 0.6), (plass - vinnere.length + 1) / vinnere.length / 3), skrift_ = Math.min(3.3, 30 / (tegn(resten) * 0.6), (plass - resten.length + 1) / Math.max(1, resten.length) * 0.5);
  return `<div class="tvpall"><div class="tvvinnere" style="--n:${stor.toFixed(2)}">${vinnere.map(x => `<div><em>${x.delt ? 'Delt vinner' : 'Vinner'}</em><strong>${n(x.id, KORT)}</strong><b>${x.tall} poeng</b></div>`).join('')}</div>
  ${resten.length ? `<div class="tvresten" style="--n:${skrift_.toFixed(2)}">${resten.map(x => `<div class="${x.kl}"><i>${x.plass}</i><strong>${n(x.id, KORT)}</strong><b>${x.tall}</b></div>`).join('')}</div>` : ''}</div>`;
}
/** Resultatene. Americano viser de fem beste, og de andre finner plassen sin i appen. */
function etterSlutt(tittel = 'Takk for i kveld!', band = 0) {
  const { okt } = tilstand, ut = [], plass = hoyde() - band * 5.8 - 4.6;
  let skjult = false, likt = false;
  if (okt.niva) ut.push({ sone: 'niva', tittel: NAVN.niva, ...(utenRating(okt) ? { hoder: [''], liste: (okt.niva.resultat ?? []).map(r => ({ plass: r.plass, id: r.id, tall: '' })) } : { hoder: ['Rating', '+/−'], liste: (okt.niva.resultat ?? []).map(r => ({ plass: r.plass, id: r.id, tall: r.til, diff: r.til - r.fra })) }) });
  if (okt.sosial) for (const { navn: gruppe, liste } of stillinger(runderI('sosial'), okt)) {
    const delt = liste.filter(x => x.plass === 1).length > 1, beste = femBeste(liste);
    skjult ||= beste.length < liste.length;
    likt ||= !!okt.dynamisk && beste.some((x, i) => i && x.poeng === beste[i - 1].poeng && x.plass !== beste[i - 1].plass);
    ut.push({ sone: 'sosial', nivaa: nivaanr(gruppe), tittel: gruppe ?? NAVN.sosial, hoder: ['Poeng'], liste: pallen(beste).map(x => ({ plass: x.plass, id: x.id, tall: x.poeng, kl: x.kl, delt })) });
  }
  if (okt.teknikk) ut.push({ sone: 'teknikk', tittel: NAVN.teknikk, hoder: ['Bane', 'Rating'], liste: (okt.teknikk.resultat ?? []).map(r => ({ plass: '', id: r.id, tall: medPlass(okt.teknikk.grupper?.find(g => g.ovelse === r.ovelse), r.slutt), diff: r.til - r.fra })) });
  const mest = okt.dynamisk && okt.sosial ? flestPoeng(runderI('sosial')) : null;
  const med = ut.filter(x => x.liste.length), tekst = [mest ? 'Poeng i finalerundene.' : '', likt ? 'Ved likhet avgjør poengene fra hele kvelden.' : '', skjult ? 'Hele tabellen ligger i appen.' : '', okt.test ? `${NAVN.test}: Resultatet ditt ligger under Min utvikling i appen.` : ''].filter(Boolean).join(' ');
  // Får ikke begge tekstene plass ved siden av hverandre, står de på hver sin linje, og en lang linje får mindre skrift.
  const kveld = mest ? `${mest.ider.map(id => kortnavn(navn(id))).join(' og ')}, ${mest.poeng}` : '', FLEST = 'Flest poeng hele kvelden: ', bredde = t => t.length * 0.55;
  const to = !!(tekst && mest) && 1.7 * (bredde(tekst) + bredde(FLEST + kveld)) + 2 > 95.8, fot = Math.min(1.7, 95.8 / Math.max(1, bredde(tekst), bredde(FLEST + kveld)));
  const test = tekst || mest ? `<p class="tvforklar tvfot ${to ? 'tvto' : ''}" style="--f:${fot.toFixed(2)}"><span>${tekst}</span>${mest ? `<span>${FLEST}<strong>${esc(kveld)}</strong></span>` : ''}</p>` : '';
  const bare = med.length && med.every(x => x.sone === 'sosial'), alene = bare && med.length === 1 && med[0].nivaa < 0, vinnere = alene ? med[0].liste.filter(x => x.kl === 'vinner').length : 0;
  const hode = `<h2 class="tvtid">${bare ? `<span class="tv-sosial tvfarge">${sonenavn('sosial', okt)}:</span> ` : ''}${tittel}</h2>`, h = plass - (to ? 5.6 : test ? 3.4 : 0);
  if (vinnere && vinnere < 4 && med[0].liste.length - vinnere < 9) return `${hode}${pallvisning(med[0].liste, h)}${test}`;
  if (!med.length) return `${hode}${test.replace(/tvforklar tvfot */, 'tvmidt')}`;
  const { rad, skrift: f, kolonner } = fordelResultat(med.map(x => x.liste), h - 6.6, 96.9 - 2 * med.length, med.map(x => radbredde(x.liste)), bare ? { rad: 6, skrift: 3 } : undefined);
  return `${hode}<div class="tvresultater" style="--r:${rad.toFixed(2)};--f:${f.toFixed(2)}">${med.map((x, i) => `<section class="tv-${x.sone} ${x.nivaa >= 0 ? `tv-nivaa${x.nivaa}` : ''}" style="flex:${kolonner[i].length}"><h2>${x.tittel}</h2><div class="tvresultat">${kolonner[i].map(k => `<ol><li class="tvhoder"><span></span>${x.hoder.map((t, j) => `<b class="${j ? 'tvdiff' : ''}">${t}</b>`).join('')}</li>${k.map(y => poengrad(y)).join('')}</ol>`).join('')}</div></section>`).join('')}</div>${test}`;
}

const stor = t => t[0].toUpperCase() + t.slice(1);
export function storskjerm() {
  startTv();
  const { okt, runder, pameldte, spillere, feil } = tilstand, klar = okt && runder && pameldte && spillere;
  const tabell = klar && tilstand.fase !== 'pause' ? visNaa() : null;
  tegnet = klar ? merke() : null;
  const gang = klar ? iGang() : [], r = gang.length === 1 ? runderI(gang[0]).at(-1) : null;
  // I nedtellingen står det øverst når neste runde starter.
  const teller = klar && !tabell ? ['niva', 'sosial'].filter(s => gang.includes(s) && sekunder(s) !== null) : [];
  const info = teller.length ? teller.map(s => `<strong class="tv-${s} tvfarge">${gang.length > 1 ? `${NAVN[s]}, runde` : 'Runde'} ${runderI(s).at(-1).nr + 1} om ${nedtelling(s)} sek</strong>`).join(' ')
    : tabell && gang.length === 1 && tabell.nett?.baner[0].forrige ? `<strong>Forrige runde</strong> ${NAVN.niva}`
    : tabell && gang.length === 1 && gang[0] === 'sosial' ? `<strong class="${r.fase === 3 ? 'tvgul' : ''}">${stor(rundenavn(r))}</strong>, til ${r.poeng} poeng`
    : tabell ? `<strong>Livetabell${gang.length > 1 ? 'er' : ''}</strong>${gang.length === 1 ? ` ${NAVN[gang[0]]}, runde ${r?.nr}` : ''}`
    : gang.length === 1 && r?.fase ? `<strong class="${r.fase === 3 ? 'tvgul' : ''}">${rundenavn(r)}</strong>${erFerdig(r) ? ' ferdig' : `, til ${r.poeng} poeng`}`
    : gang.length === 1 ? `<strong>${NAVN[gang[0]]}</strong>${r ? ` ${okt.del === 2 ? 'del 2, ' : ''}runde ${r.nr}${erFerdig(r) ? ' ferdig' : gang[0] === 'sosial' ? `, til ${r.poeng}` : ''}` : ''}` : gang.length ? `<strong>${['', '', 'To', 'Tre', 'Fire'][gang.length]} aktiviteter i gang</strong>` : '';
  const topp = `<header class="tvtopp"><h1>Open Play</h1><span class="tvinfo">${info}</span><span class="tvinfo" id="tvslutt">${gang.length && !teller.length ? sluttid(okt, new Date()) : ''}</span>${gang.some(s => s === 'niva' || s === 'sosial') ? `<button class="tvknapp" data-gjor="tvTabeller">Tabeller: ${hentTabeller() ? 'på' : 'av'}</button>` : ''}<button class="tvknapp" data-gjor="tvFull">Fullskjerm</button><a class="tvknapp" href="#hjem">Lukk</a><time id="tvklokke">${naa()}</time></header>`;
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
    if (pa() && tilstand.fase === 'pause' && side !== vekslesiden()) tilstand.tegn();
    // En skjerm som står på i dagevis, må hente nye versjoner av appen når det ikke er trening.
    const { okt } = tilstand, opptatt = okt && ['niva', 'sosial', 'teknikk', 'test'].some(s => okt[s]?.status === 'spiller');
    if (pa() && navigator.onLine && !opptatt && Date.now() - apnet > 20 * 3600e3) location.reload();
  }, 1000);
}
export const tvValg = {
  tvTabeller: () => { settTabeller(!hentTabeller()); fra = Date.now(); tilstand.tegn(); },
  tvFull: () => { document.documentElement.requestFullscreen?.().catch(() => {}); },
};
