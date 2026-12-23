// Ferdighetstestene: fanen i Min utvikling, ta en test, og admins registrering og grenser.
import { esc, topp, toast, dialog, ikon, lagre, brukerfeil, feiltekst } from './ui.js';
import { tilstand } from './tilstand.js';
import { hentMeg, hentTestutkast, settTestutkast } from './lager.js';
import { data } from './data.js';
import { datotekst, lokalDato } from './pamelding.js';
import { navn } from './skjerm-pamelding.js';
import { navnefeil, sokSpillere } from './navn.js';
import { faner } from './skjerm-profil.js';
import { testokt, paTestbane } from './skjerm-testbane.js';
import { FORSOK, SLAG, NIVAER, TESTER, STANDARD, test, snitt, prosent, nivaFor, tilNeste, vis, enhet, tall, oversikt, sorterTester, resultat, lesFelt, grensefeil } from './tester.js';

export const pluss = (t, v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${tall(Math.abs(v))}${t.type === 'prosent' ? ' %' : ''}`;
const kortdato = d => datotekst(d).split(' ').slice(1).join(' ');
const bareAdmin = tittel => `${topp(tittel, 'Bare for admin')}<p>Lås opp admin på forsiden for å se denne siden.</p>`;
const laster = tittel => `${topp(tittel, '')}<p class="laster">Henter …</p>`;

// ---------- Henting ----------
let hentet = {}, grenser = null, henterGrenser = false;
async function hent(id) {
  const denne = { id, tid: Date.now(), liste: null, feil: null };
  hentet = denne;
  try { denne.liste = sorterTester(await data.hentTester(id)); } catch (e) { denne.feil = feiltekst(e); }
  if (hentet === denne) tilstand.tegn();
}
/** Grensene leses én gang. Får vi ikke tak i dem, prøver vi igjen neste gang siden åpnes. */
async function hentGrenser() {
  if (henterGrenser) return;
  henterGrenser = true;
  try { grenser = { ...STANDARD, ...(await data.hentTestgrenser()) }; hentet.feil = null; } catch (e) { feiltekst(e); hentet = { ...hentet, feil: hentet.feil ?? feiltekst(e) }; }
  henterGrenser = false;
  tilstand.tegn();
}
/** Gjør klar listen til en spiller. Gir en side når den ikke er klar, ellers null. */
function venter(id, ny, tittel) {
  if (!tilstand.spillere) return laster(tittel);
  if (!tilstand.spillere.some(s => s.id === id)) return `${topp(tittel, '')}<p>Velg hvem du er på forsiden først.</p><a class="knapp" href="#hjem">Til forsiden</a>`;
  if (hentet.id !== id || (ny && (hentet.feil || Date.now() - hentet.tid > 30000))) hent(id);
  if (!grenser && !hentet.feil) hentGrenser();
  if (hentet.feil) return `${topp(tittel, '')}<p class="varsel">${esc(hentet.feil)}</p><button class="knapp" data-gjor="testIgjen" data-id="${esc(id)}">Prøv igjen</button>`;
  return hentet.liste && grenser ? null : laster(tittel);
}

/** Egne tester, når de er hentet. Henter dem ellers, og tegner siden på nytt når de er klare. */
export function minOversikt(id) {
  if (hentet.id !== hentMeg()) hent(hentMeg());
  return hentet.liste ? oversikt(hentet.liste, id) : null;
}

// ---------- Fanen i profilen ----------
export const merke = n => `<span class="brikke niva${n}">${n} ${NIVAER[n - 1]}</span>`;
const trapp = n => `<div class="trapp niva${n}" aria-hidden="true">${NIVAER.map((_, i) => `<i class="${i < n ? 'pa' : ''}"></i>`).join('')}</div>`;

export function profiltester(id = hentMeg(), ny) {
  const nei = venter(id, ny, 'Min utvikling'), jeg = id === hentMeg();
  if (nei && !tilstand.spillere?.some(s => s.id === id)) return nei;
  return `${topp(navn(id), jeg ? 'Min utvikling' : 'Profil', jeg ? '#hjem' : '#rating/niva')}${faner(id, 'profiltester')}
  ${nei ? nei.slice(nei.indexOf('</header>') + 9) : `${TESTER.map(t => {
    const o = oversikt(hentet.liste, t.id);
    if (!o) return `<section class="kort"><div class="rad"><h3 class="testnavn vokser">${t.navn}</h3><span class="brikke dempet">Ikke testet</span></div><p class="dempet liten">${t.tekst}</p></section>`;
    // Nivået er det spilleren fikk da. Det som mangler, regnes etter grensene som gjelder nå.
    const { siste, forrige } = o, n = tilNeste(siste.verdi, grenser[t.id]);
    return `<a class="kort testkort" href="#testhistorikk/${t.id}:${encodeURIComponent(id)}"><div class="rad"><h3 class="testnavn vokser">${t.navn}</h3>${merke(siste.niva)}</div>
      <div class="rad"><strong class="testtall">${vis(t, siste.verdi)}</strong><span class="dempet liten vokser">${t.type === 'snitt' ? 'i snitt' : `${siste.truffet} av ${SLAG}`}</span><span class="liten ${forrige ? (siste.verdi > forrige.verdi ? 'framgang' : 'dempet') : 'dempet'}">${forrige ? `${pluss(t, siste.verdi - forrige.verdi)} siden sist` : 'første test'}</span></div>
      ${trapp(siste.niva)}<p class="dempet liten">${n ? `${enhet(t, n.mangler)} til nivå ${n.niva}, ${NIVAER[n.niva - 1]}` : 'Øverste nivå'}</p></a>`;
  }).join('')}
  <p class="dempet liten">Testene er til egen utvikling, og påvirker ikke ratingen.</p>
  ${jeg ? '<div class="bunn"><a class="knapp hoved" href="#tatest">Ta en test</a></div>' : ''}`}`;
}

/** Linjegraf med nivågrensene som linjer. */
function graf(t, liste, g) {
  const p = liste.slice(-10), B = 318, H = 160, maks = Math.max(g[2] * 1.15, ...p.map(r => r.verdi)) * 1.05, y = v => 12 + (1 - v / maks) * (H - 38), x = i => 10 + (p.length > 1 ? i * (B - 80) / (p.length - 1) : (B - 80) / 2);
  return `<svg class="graf testgraf" viewBox="0 0 ${B} ${H}" role="img" aria-label="${t.navn}, fra ${vis(t, p[0].verdi)} til ${vis(t, p.at(-1).verdi)}">
    ${g.map((v, i) => `<line class="akse" x1="0" x2="${B}" y1="${y(v)}" y2="${y(v)}"/><text x="${B}" y="${y(v) - 5}" text-anchor="end">Nivå ${i + 2}</text>`).join('')}
    <polyline class="linjen" points="${p.map((r, i) => `${x(i).toFixed(1)},${y(r.verdi).toFixed(1)}`).join(' ')}"/>${p.map((r, i) => `<circle class="punkt" cx="${x(i)}" cy="${y(r.verdi)}" r="5"/>`).join('')}
    <text x="0" y="${H - 4}">${kortdato(p[0].dato)}</text>${p.length > 1 && p[0].dato !== p.at(-1).dato ? `<text x="${x(p.length - 1) + 10}" y="${H - 4}" text-anchor="end">${kortdato(p.at(-1).dato)}</text>` : ''}</svg>`;
}
const kanSlette = r => tilstand.admin || (r.min && Date.now() - r.tid < 23 * 3600e3);

export function testhistorikk(hva = '', ny) {
  const [tid, id] = hva.split(':'), t = test(tid);
  if (!t || !id) return `${topp('Tester', '')}<p>Fant ikke testen.</p>`;
  const nei = venter(id, ny, t.navn);
  if (nei) return nei;
  const o = oversikt(hentet.liste, tid), jeg = id === hentMeg();
  return `${topp(t.navn, navn(id), `#profiltester/${encodeURIComponent(id)}`)}
  ${o ? `<section class="kort">${graf(t, o.alle, grenser[tid])}</section>
  <ol class="stilling">${[...o.alle].reverse().map(r => `<li><span class="vokser">${kortdato(r.dato)}<br><span class="dempet liten">Nivå ${r.niva}, ${r.selv ? 'registrert selv' : 'registrert av admin'}</span></span><span class="tall">${vis(t, r.verdi)}</span>${kanSlette(r) ? `<button class="knapp smal fare" data-gjor="slettTest" data-id="${esc(r.id)}" aria-label="Slett testen ${kortdato(r.dato)}">Slett</button>` : ''}</li>`).join('')}</ol>` : '<p class="kort">Ingen tester ennå.</p>'}
  <p class="dempet liten">Nivået du fikk, blir stående selv om grensene endres senere.</p>
  ${jeg ? `<div class="bunn"><a class="knapp hoved" href="#testregler/${tid}">Ta testen${o ? ' på nytt' : ''}</a></div>` : ''}`;
}

// ---------- Ta en test ----------
export function tatest() {
  return `${topp('Ta en test', 'Velg hvilken', '#profiltester')}
  ${TESTER.map(t => `<a class="kort testkort" href="#testregler/${t.id}"><div class="rad"><strong class="vokser testtittel">${t.navn}</strong>${ikon('videre')}</div><p class="dempet">${t.tekst}</p></a>`).join('')}
  <section class="kort"><h3>Du trenger</h3><p>En makker, noen baller og en ledig bane. Prøv å ha samme makker neste gang, så kan du sammenligne.</p></section>`;
}
export function testregler(id, ny) {
  const t = test(id);
  if (!t) return tatest();
  const nei = venter(hentMeg(), ny, t.navn);
  if (nei) return nei;
  const g = [0, ...grenser[id]], u = utkast(id), paa = u.slag ? u.slag.length : u.forsok.some(x => x !== '');
  return `${topp(t.navn, 'Slik gjør du testen', '#tatest')}
  <ol class="kort regler">${t.regler.map(r => `<li>${r}</li>`).join('')}</ol>
  <section class="kort"><h3>${t.type === 'prosent' ? 'Hvis materen bommer' : 'Hvis makkeren bommer'}</h3><p>Det teller ikke mot deg. ${t.type === 'prosent' ? 'Ta slaget om igjen.' : 'Start ballen på nytt, og fortsett der du var.'}</p></section>
  <section class="stabel"><h3>Nivåer, ${t.type === 'prosent' ? `prosent av ${SLAG} slag` : 'snitt av fem forsøk'}</h3><div class="testnivaer">${g.map((v, i) => `<div><b>${v}</b>${NIVAER[i]}</div>`).join('')}</div></section>
  <div class="bunn"><a class="knapp hoved" href="#testfor/${id}">${paa ? 'Fortsett testen' : 'Start testen'}</a></div>`;
}

/** Det som er ført så langt. Ligger på telefonen, så det ikke går tapt om skjermen låses. */
function utkast(id) {
  const u = hentTestutkast(), meg = hentMeg(), dato = lokalDato(new Date());
  if (u?.test === id && u.spiller === meg && u.dato === dato) return u;
  return { test: id, spiller: meg, dato, ...(test(id).type === 'prosent' ? { slag: [] } : { forsok: Array(FORSOK).fill(''), i: 0 }) };
}
const endre = (id, f) => { settTestutkast({ ...utkast(id), ...f }); tilstand.tegn(); };

export function testfor(id, ny) {
  const t = test(id);
  if (!t) return tatest();
  const nei = venter(hentMeg(), ny, t.navn);
  if (nei) return nei;
  const u = utkast(id), n = (v, g = grenser[id]) => nivaFor(v, g);
  if (t.type === 'prosent') {
    const ant = u.slag.length, inn = u.slag.filter(Boolean).length, p = prosent(inn, ant), ferdig = ant === SLAG;
    return `${topp(t.navn, ferdig ? 'Alle 25 er ført' : `Slag ${ant + 1} av ${SLAG}, serie ${Math.floor(ant / 5) + 1}`, `#testregler/${id}`)}
    <p class="midt shottall"><b>${inn}</b> av ${ant}<br><span>${ant ? `${p} %, nivå ${n(p)} ${NIVAER[n(p) - 1]}` : 'Trykk etter hvert slag'}</span></p>
    <div class="slagene" aria-hidden="true">${Array.from({ length: SLAG }, (_, i) => `<i class="${i < ant ? (u.slag[i] ? 'inne' : 'bom') : i === ant ? 'naa' : ''}">${u.slag[i] ? '✓' : ''}</i>`).join('')}</div>
    <div class="bunn"><div class="tolag"><button class="slagknapp" data-gjor="testSlag" data-test="${id}" data-id="0" ${ferdig ? 'disabled' : ''}>Bom</button><button class="slagknapp inne" data-gjor="testSlag" data-test="${id}" data-id="1" ${ferdig ? 'disabled' : ''}>I kjøkkenet</button></div>
      <button class="knapp" data-gjor="testAngre" data-id="${id}" ${ant ? '' : 'disabled'}>Angre siste</button><button class="knapp hoved" data-gjor="testLagre" data-id="${id}" ${ferdig ? '' : 'disabled'}>Lagre</button></div>`;
  }
  const s = snitt(u.forsok);
  return `${topp(t.navn, 'Skriv inn etter hvert forsøk', `#testregler/${id}`)}
  <div class="forsokene" role="group" aria-label="Forsøk">${u.forsok.map((f, i) => `<button data-gjor="testVelg" data-test="${id}" data-id="${i}" aria-pressed="${i === u.i}"><small>${i + 1}</small>${f === '' ? '–' : f}</button>`).join('')}</div>
  <h3>Hvor mange ${t.slag} i forsøk ${u.i + 1}?</h3>
  <div class="taster">${['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Slett', '0', 'Neste'].map(x => `<button class="${x === 'Neste' ? 'neste' : x === 'Slett' ? 'slett' : ''}" data-gjor="testTast" data-test="${id}" data-id="${x}">${x}</button>`).join('')}</div>
  <section class="kort varselkort rad"><div class="vokser"><span class="dempet liten">Snitt så langt</span><br><strong class="testtall">${s === null ? '–' : tall(s)}</strong></div>${s === null ? '' : `<div class="testhoyre"><span class="dempet liten">Nivå ${n(s)}</span><br><strong>${NIVAER[n(s) - 1]}</strong></div>`}</section>
  <div class="bunn"><p class="dempet liten midt">Rekker du ikke alle fem, regnes snittet av dem du har tatt.</p><button class="knapp hoved" data-gjor="testLagre" data-id="${id}" ${s === null ? 'disabled' : ''}>Lagre</button></div>`;
}

export function testresultat(id, ny) {
  const t = test(id), nei = t ? venter(hentMeg(), ny, t.navn) : tatest();
  if (nei) return nei;
  const o = oversikt(hentet.liste, id);
  if (!o) return testregler(id);
  const { siste, forrige, beste } = o, n = tilNeste(siste.verdi, grenser[id]), linje = (a, b, kl = '') => `<div class="rad"><span class="vokser dempet">${a}</span><span class="tall ${kl}">${b}</span></div>`;
  return `${topp(t.navn, 'Resultatet er lagret', '#profiltester')}
  <section class="plakat testplakat"><strong>${!forrige ? 'Din første test' : beste ? 'Ditt beste så langt' : 'Bra jobbet'}</strong><span class="plakatstor">${vis(t, siste.verdi)}</span><strong>Nivå ${siste.niva}, ${NIVAER[siste.niva - 1]}</strong></section>
  <section class="kort stabel">${forrige ? linje('Forrige gang', vis(t, forrige.verdi)) + linje('Endring', pluss(t, siste.verdi - forrige.verdi), siste.verdi > forrige.verdi ? 'framgang' : '') : ''}${n ? linje(`Til nivå ${n.niva}`, enhet(t, n.mangler)) : linje('Nivå', 'Øverst')}</section>
  <p>Vil du bli bedre på dette? <strong>${t.trener}</strong> i Teknikk trener det samme.</p>
  <div class="bunn">${paTestbane(hentMeg()) ? '<a class="knapp" href="#profiltester">Til min utvikling</a><a class="knapp hoved" href="#testbane">Tilbake til banen</a>' : '<a class="knapp" href="#tatest">Ta en test til</a><a class="knapp hoved" href="#profiltester">Til min utvikling</a>'}</div>`;
}

// ---------- Admin ----------
let valgtTest = 'dink', sok = '';
const felter = new Map();   // 'dink/spiller-id' -> det admin har skrevet
const fylt = () => [...felter].filter(([, v]) => v.trim());

function rader() {
  // De som tar testene nå, står først.
  const med = new Set(tilstand.okt?.test?.status === 'spiller' ? tilstand.okt.test.grupper.flatMap(g => g.spillere) : tilstand.pameldte?.map(p => p.id)), t = test(valgtTest);
  const liste = sokSpillere(tilstand.spillere, sok).sort((a, b) => med.has(b.id) - med.has(a.id));
  return liste.map(s => `<li class="testrad"><label for="t-${esc(s.id)}">${esc(s.navn)}</label><input id="t-${esc(s.id)}" class="testfelt" data-test="${valgtTest}" data-id="${esc(s.id)}" inputmode="decimal" autocomplete="off" maxlength="4" placeholder="${t.type === 'prosent' ? `av ${SLAG}` : ''}" value="${esc(felter.get(`${valgtTest}/${s.id}`) ?? '')}"></li>`).join('') || '<li class="dempet">Ingen treff.</li>';
}
const lagreknapp = () => { const n = fylt().length; return `<button class="knapp hoved" data-gjor="testkveldLagre" ${n ? '' : 'disabled'}>${n ? `Lagre ${n} ${n === 1 ? 'test' : 'tester'}` : 'Skriv inn resultater'}</button>`; };

export function testkveld(_, ny) {
  if (!tilstand.admin) return bareAdmin('Registrer tester');
  if (!tilstand.spillere) return laster('Registrer tester');
  if (ny) sok = '';
  if (!grenser && (ny || !hentet.feil)) hentGrenser();
  const t = test(valgtTest);
  return `${topp('Registrer tester', 'Admin')}${!grenser && hentet.feil ? `<p class="varsel">${esc(hentet.feil)}</p>` : ''}
  <div class="velger" role="group" aria-label="Test">${TESTER.map(x => `<button data-gjor="testkveldVelg" data-id="${x.id}" aria-pressed="${x.id === valgtTest}">${x.id === 'shot' ? '3rd shot' : x.navn}</button>`).join('')}</div>
  <p class="dempet liten">${t.type === 'prosent' ? `Skriv hvor mange av ${SLAG} slag som landet i kjøkkenet.` : 'Skriv inn snittet av forsøkene, for eksempel 12,4.'} Tomme felt lagres ikke.</p>
  <div><label for="testsok">Søk etter navn</label><input id="testsok" type="search" autocomplete="off" value="${esc(sok)}"></div>
  <ul class="liste" id="testliste">${rader()}</ul>
  <button class="knapp" data-gjor="testkveldNy">Legg til ny spiller</button><a class="knapp" href="#testgrenser">Testgrenser</a>
  <div class="bunn festet" id="testbunn">${lagreknapp()}</div>`;
}
/** Den som skriver, skal ikke forstyrres når nye data kommer. */
export const skriverTester = () => !!document.activeElement?.matches('.testfelt,#testsok,.grensefelt');
export function testInn(el) {
  if (el.id === 'testsok') { sok = el.value; document.getElementById('testliste').innerHTML = rader(); return; }
  if (!el.matches('.testfelt')) return;
  felter.set(`${el.dataset.test}/${el.dataset.id}`, el.value);
  document.getElementById('testbunn').innerHTML = lagreknapp();
}

export function testgrenser(_, ny) {
  if (!tilstand.admin) return bareAdmin('Testgrenser');
  if (!grenser) { if (ny || !hentet.feil) hentGrenser(); return `${topp('Testgrenser', 'Admin', '#testkveld')}<p class="${hentet.feil ? 'varsel' : 'laster'}">${esc(hentet.feil ?? 'Henter …')}</p>`; }
  return `${topp('Testgrenser', 'Admin', '#testkveld')}<p>Hvor mye må til for hvert nivå? Alt under det første tallet er «${NIVAER[0]}».</p>
  ${TESTER.map(t => `<section class="kort"><h3 class="testnavn">${t.navn}</h3><p class="dempet liten">${t.type === 'prosent' ? `Prosent av ${SLAG} slag` : 'Snitt av fem forsøk'}</p>
    <div class="velger">${grenser[t.id].map((v, i) => `<div><label for="g-${t.id}${i}">${NIVAER[i + 1]}</label><input id="g-${t.id}${i}" class="grensefelt tallfelt" inputmode="numeric" maxlength="3" autocomplete="off" value="${v}"></div>`).join('')}</div></section>`).join('')}
  <p class="dempet liten">Nye grenser gjelder nye tester. Gamle resultater beholder nivået.</p>
  <div class="bunn"><button class="knapp hoved" data-gjor="grenserLagre">Lagre</button></div>`;
}

// ---------- Knapper ----------
const krevGrenser = () => { if (grenser) return; hentGrenser(); throw brukerfeil('Testgrensene er ikke hentet ennå. Prøv igjen om et øyeblikk.'); };

export const testValg = {
  testIgjen: el => { hentet = {}; hent(el.dataset.id); tilstand.tegn(); },
  testVelg: el => endre(el.dataset.test, { i: Number(el.dataset.id) }),
  testTast: el => {
    const { test: id, id: x } = el.dataset, u = utkast(id), sett = v => endre(id, { forsok: u.forsok.map((f, i) => (i === u.i ? v : f)) });
    if (x === 'Slett') sett('');
    else if (x === 'Neste') endre(id, { i: (u.i + 1) % FORSOK });
    // 0 først er bare et resultat i seg selv, så neste siffer erstatter det.
    else if (u.forsok[u.i].length < 2) sett(u.forsok[u.i] === '0' ? x : u.forsok[u.i] + x);
  },
  testSlag: el => { const u = utkast(el.dataset.test); if (u.slag.length < SLAG) endre(el.dataset.test, { slag: [...u.slag, el.dataset.id === '1'] }); },
  testAngre: el => endre(el.dataset.id, { slag: utkast(el.dataset.id).slag.slice(0, -1) }),
  testLagre: async el => {
    const { id } = el.dataset, u = utkast(id), meg = hentMeg();
    if (!await lagre(el, () => { krevGrenser(); return data.lagreTester([{ spiller: meg, dato: u.dato, selv: true, ...resultat(id, u.slag ? { truffet: u.slag.filter(Boolean).length } : { forsok: u.forsok }, grenser[id]), ...testokt(meg, id) }]); })) return;
    settTestutkast(null);
    await hent(meg);
    location.hash = `#testresultat/${id}`;
  },
  slettTest: el => {
    const r = hentet.liste.find(x => x.id === el.dataset.id);
    dialog(`<h2>Slette testen?</h2><p>${test(r.test).navn} ${kortdato(r.dato)}, ${vis(test(r.test), r.verdi)}. Dette kan ikke angres.</p><button class="knapp fare" type="submit">Slett testen</button>`, async () => {
      await data.slettTest(r.id);
      await hent(r.spiller);
      toast('Testen er slettet');
    });
  },
  testkveldVelg: el => { valgtTest = el.dataset.id; tilstand.tegn(); },
  testkveldNy: () => dialog(`<h2>Legg til ny spiller</h2><div><label for="navn">Fornavn og etternavn</label><input id="navn" maxlength="60" autocomplete="off"></div>
    <button class="knapp hoved" type="submit">Legg til</button>`, async f => {
    const feil = navnefeil(f.navn.value);
    if (feil) throw brukerfeil(feil);
    await data.leggTilSpiller(f.navn.value);
    sok = f.navn.value.trim();
    tilstand.tegn();
  }),
  testkveldLagre: el => lagre(el, async () => {
    krevGrenser();
    const dato = lokalDato(new Date());
    const liste = fylt().map(([k, v]) => {
      const [t, spiller] = k.split('/');
      try { return { spiller, dato, selv: false, ...resultat(t, lesFelt(t, v), grenser[t]), ...testokt(spiller, t) }; } catch (e) { throw brukerfeil(`${navn(spiller)}, ${test(t).navn}: skriv ${e.message}.`); }
    });
    await data.lagreTester(liste);
    felter.clear();
    hentet = {};
    toast(`${liste.length} ${liste.length === 1 ? 'test er' : 'tester er'} lagret`);
    tilstand.tegn();
  }),
  grenserLagre: async el => {
    const ny = Object.fromEntries(TESTER.map(t => [t.id, [0, 1, 2].map(i => { const v = document.getElementById(`g-${t.id}${i}`).value.trim(); return /^\d+$/.test(v) ? Number(v) : NaN; })]));
    if (!await lagre(el, () => { const f = grensefeil(ny); if (f) throw brukerfeil(f); return data.lagreTestgrenser(ny); })) return;
    grenser = ny;
    toast('Grensene er lagret');
    location.hash = '#testkveld';
  },
};
