// Ferdighetstestene: scorekortet i Min utvikling, fokus i Teknikk, ta en test, og admins registrering og grenser.
import { esc, topp, toast, dialog, ikon, lagre, brukerfeil, feiltekst, apnetFra } from './ui.js';
import { tilstand } from './tilstand.js';
import { hentMeg, hentTestutkast, settTestutkast } from './lager.js';
import { data } from './data.js';
import { OVELSER, finn, datotekst, lokalDato } from './pamelding.js';
import { navn } from './skjerm-pamelding.js';
import { navnefeil, sokSpillere } from './navn.js';
import { faner } from './skjerm-profil.js';
import { testokt, paTestbane } from './skjerm-testbane.js';
import { tegninger } from './testtegning.js';
import { SERIER, MINST, MAKS, SLAG, DINKER, TOTALT, TOTALNAVN, TESTER, STANDARD, test, vis, pluss, ferdige, detaljer, oversikt, sisteTester, scorekort, maal, fokus, sorterTester, resultat, lesFelt, grensefeil, poengFor, nivatekst, snittekst, poengtabell } from './tester.js';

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
  try { grenser = (await data.hentTestgrenser()) ?? STANDARD; hentet.feil = null; } catch (e) { feiltekst(e); hentet = { ...hentet, feil: hentet.feil ?? feiltekst(e) }; }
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
function mine() {
  if (hentet.id !== hentMeg()) hent(hentMeg());
  return hentet.liste;
}
export const minOversikt = id => { const l = mine(); return l && oversikt(l, id); };
/** Siste egne resultat for øvelsen i Teknikk, og om den er anbefalt: { test, verdi, anbefalt } eller null. */
export function minTest(ovelse) {
  const l = mine(), t = TESTER.find(x => x.ovelse === ovelse), siste = l && sisteTester(l);
  return t && siste?.[t.id] ? { test: t, verdi: siste[t.id].verdi, anbefalt: fokus(siste).some(f => f.test === t) } : null;
}

/** «Fokus nå» i Teknikk-fanen. Tom til testene er hentet. */
export function fokuskort(id, ny) {
  if (hentet.id !== id || (ny && (hentet.feil || Date.now() - hentet.tid > 30000))) hent(id);
  if (!hentet.liste) return '';
  const siste = sisteTester(hentet.liste), f = fokus(siste), jeg = id === hentMeg(), antall = Object.keys(siste).length;
  if (!f.length && !jeg) return '';
  return `<section class="kort varselkort stabel"><h2 class="gul">Fokus nå</h2>${f.length ? `${f.map(x => `<div class="rad fokusrad"><div class="vokser"><strong>${finn(OVELSER, x.test.ovelse).navn}</strong><br><span class="liten">Mål i testen ${x.test.navn}: ${vis(x.maal)}</span><br><a class="ovelseslenke" href="#ovelser/${x.test.ovelse}">Se øvelsene</a></div><span class="tall">${vis(x.verdi)}</span></div>`).join('')}
    ${jeg ? '<p class="liten">Velg dette i Teknikk, og ta testen på nytt etterpå.</p>' : ''}`
    : `<p>${antall ? 'Ta en ferdighetstest til, så ser du hva du bør øve mest på.' : 'Ta en ferdighetstest, så ser du hva du bør øve på.'}</p><a class="knapp" href="#tatest">Ta en test</a>`}</section>`;
}

// ---------- Scorekortet ----------
const strek = v => `<div class="teststrek" aria-hidden="true"><i style="width:${v / MAKS * 100}%"></i></div>`;
const endring = (siste, forrige) => (forrige ? `${pluss(siste.verdi - forrige.verdi)} siden sist` : 'Første test');

export function profiltester(id = hentMeg(), ny) {
  const nei = venter(id, ny, 'Min utvikling'), jeg = id === hentMeg();
  if (nei && !tilstand.spillere?.some(s => s.id === id)) return nei;
  return `${topp(navn(id), jeg ? 'Min utvikling' : 'Profil', jeg ? '#hjem' : '#rating/niva')}${faner(id, 'profiltester')}
  ${nei ? nei.slice(nei.indexOf('</header>') + 9) : kortet(id, jeg)}`;
}
function kortet(id, jeg) {
  const siste = sisteTester(hentet.liste), s = scorekort(siste, grenser), antall = Object.keys(siste).length;
  return `${s ? `<section class="plakat testplakat ratingplakat"><div><strong>Totalt</strong><b>${vis(s.sum)}</b></div><p>av ${TOTALT}<br>${s.navn}<br><span class="liten">${s.neste ? `${vis(s.neste.mangler)} til ${s.neste.navn}` : 'Øverste kategori'}</span></p></section>`
    : `<p class="kort">${antall ? `${antall} av ${TESTER.length} tester er tatt.` : 'Ingen tester er tatt ennå.'} Totalen av ${TOTALT} vises når alle fire er tatt.</p>`}
  ${TESTER.map(t => {
    const o = oversikt(hentet.liste, t.id);
    if (!o) return `<section class="kort testkort"><div class="rad"><h3 class="testnavn vokser">${t.navn}</h3><span class="brikke dempet">Ikke tatt</span></div><p class="dempet liten">${t.tekst}</p></section>`;
    const d = detaljer(o.siste);
    return `<a class="kort testkort" href="#testhistorikk/${t.id}:${encodeURIComponent(id)}"><div class="rad"><h3 class="testnavn vokser">${t.navn}</h3><strong class="testtall">${vis(o.siste.verdi)}</strong></div>
      ${strek(o.siste.verdi)}<p class="dempet liten">${[nivatekst(o.siste), t.id === 'block' ? snittekst(o.siste) : t.id === 'drop' ? '' : d || snittekst(o.siste), endring(o.siste, o.forrige)].filter(Boolean).join('. ')}</p></a>`;
  }).join('')}
  <p class="dempet liten">Hver test gir inntil ${MAKS} poeng. Totalen bruker siste resultat i hver test. Testene påvirker ikke ratingen. Nivået er et anslag, ikke en offisiell rating, og vises når alle fem seriene er ført.</p>
  ${jeg ? '<div class="bunn"><a class="knapp hoved" href="#tatest">Ta en test</a></div>' : ''}`;
}

/** Linjegraf over de ti siste, fra 0 til 10 poeng. */
function graf(t, liste) {
  const p = liste.slice(-10), B = 318, H = 160, y = v => 12 + (1 - v / MAKS) * (H - 38), x = i => 10 + (p.length > 1 ? i * (B - 60) / (p.length - 1) : (B - 60) / 2);
  return `<svg class="graf testgraf" viewBox="0 0 ${B} ${H}" role="img" aria-label="${t.navn}, fra ${vis(p[0].verdi)} til ${vis(p.at(-1).verdi)}">
    ${[0, 5, 10].map(v => `<line class="akse" x1="0" x2="${B - 26}" y1="${y(v)}" y2="${y(v)}"/><text x="${B}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('')}
    <polyline class="linjen" points="${p.map((r, i) => `${x(i).toFixed(1)},${y(r.verdi).toFixed(1)}`).join(' ')}"/>${p.map((r, i) => `<circle class="punkt" cx="${x(i)}" cy="${y(r.verdi)}" r="5"/>`).join('')}
    <text x="0" y="${H - 2}">${kortdato(p[0].dato)}</text>${p.length > 1 && p[0].dato !== p.at(-1).dato ? `<text x="${B - 26}" y="${H - 2}" text-anchor="end">${kortdato(p.at(-1).dato)}</text>` : ''}</svg>`;
}
const kanSlette = r => tilstand.admin || (r.min && Date.now() - r.tid < 23 * 3600e3);

export function testhistorikk(hva = '', ny) {
  const [tid, id] = hva.split(':'), t = test(tid);
  if (!t || !id) return `${topp('Tester', '')}<p>Fant ikke testen.</p>`;
  const nei = venter(id, ny, t.navn);
  if (nei) return nei;
  const o = oversikt(hentet.liste, tid), jeg = id === hentMeg();
  return `${topp(t.navn, navn(id), `#profiltester/${encodeURIComponent(id)}`)}
  ${o ? `<section class="kort">${graf(t, o.alle)}</section>
  <ol class="stilling">${[...o.alle].reverse().map(r => `<li><span class="vokser">${kortdato(r.dato)}<br><span class="dempet liten">${[detaljer(r) || `${snittekst(r)}, bare snittet er ført`, nivatekst(r)].filter(Boolean).join('. ')}${r.selv ? '' : ', av admin'}</span></span><span class="tall">${vis(r.verdi)}</span>${kanSlette(r) ? `<button class="knapp smal fare" data-gjor="slettTest" data-id="${esc(r.id)}" aria-label="Slett testen ${kortdato(r.dato)}">Slett</button>` : ''}</li>`).join('')}</ol>` : '<p class="kort">Ingen tester ennå.</p>'}
  ${jeg ? `<div class="bunn"><a class="knapp hoved" href="#testregler/${tid}">Ta testen${o ? ' på nytt' : ''}</a></div>` : ''}`;
}

// ---------- Ta en test ----------
export function tatest() {
  return `${topp('Ta en test', 'Velg hvilken', '#profiltester')}
  ${TESTER.map(t => `<a class="kort testkort" href="#testregler/${t.id}"><div class="rad"><strong class="vokser testtittel">${t.navn}</strong>${ikon('videre')}</div><p class="dempet">${t.tekst}</p></a>`).join('')}
  <section class="kort"><h3>Du trenger</h3><p>En makker, baller og en halv bane. Til Volley Block og Grunnslag også teip, 2,2&nbsp;m fra grunnlinjen. Ha gjerne samme makker neste gang, så kan du sammenligne.</p></section>`;
}
export function testregler(id, ny) {
  const t = test(id);
  if (!t) return tatest();
  const nei = venter(hentMeg(), ny, t.navn);
  if (nei) return nei;
  return `${topp(t.navn, 'Slik gjør du testen', '#tatest')}
  ${tegninger[id]()}
  ${id === 'crosscourt' ? '<p class="dempet liten">Er dere to par på banen, dinker dere i kryss. Treffer ballene hverandre, start på nytt og tell videre der du var.</p>' : ''}
  <ol class="kort regler">${t.regler.map(r => `<li>${r}</li>`).join('')}</ol>
  ${id === 'crosscourt' ? '' : '<section class="kort"><h3>Hvis mater bommer</h3><p>Det teller ikke. Ta slaget om igjen.</p></section>'}
  <details><summary>Slik blir poengene</summary><table class="poengtabell"><thead><tr><th>${id === 'crosscourt' ? 'Snitt på rad' : 'Snitt av 10'}</th><th>Poeng</th><th>Omtrent nivå</th></tr></thead><tbody>${poengtabell(id).map(r => `<tr>${r.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="dempet liten">Nivået er et anslag, ikke en offisiell rating.</p></details>
  <div class="bunn"><a class="knapp hoved" href="#testfor/${id}">${pabegynt(utkast(id)) ? 'Fortsett testen' : 'Start testen'}</a></div>`;
}

/** Det som er ført så langt. Ligger på telefonen, ett per test, så det ikke går tapt om skjermen låses eller du bytter test. */
function utkast(id) {
  const u = hentTestutkast(id), meg = hentMeg(), dato = lokalDato(new Date()), tomt = () => Array(SERIER).fill('');
  if (u && u.spiller === meg && u.dato === dato) return u;
  return { spiller: meg, dato, i: 0, ...(id === 'grunnslag' ? { fh: tomt(), bh: tomt() } : { forsok: tomt() }) };
}
const rekkene = u => (u.fh ? [u.fh, u.bh] : [u.forsok]);
const pabegynt = u => rekkene(u).flat().some(x => x !== '');
const endre = (id, u) => { settTestutkast(id, u); tilstand.tegn(); };
const heltFort = (u, i) => rekkene(u).every(r => r[i] !== '');
/** Går til neste serie som ikke er ført. Er alle ført, blir vi stående. */
const videre = u => { const n = [1, 2, 3, 4].map(k => (u.i + k) % SERIER).find(i => !heltFort(u, i)); return n === undefined || !heltFort(u, u.i) ? u : { ...u, i: n }; };

export function testfor(id, ny) {
  const t = test(id);
  if (!t) return tatest();
  const nei = venter(hentMeg(), ny, t.navn);
  if (nei) return nei;
  const u = utkast(id), { forsok, fh } = ferdige(id, u), p = poengFor(id, forsok), ord = id === 'crosscourt' ? 'Forsøk' : 'Serie';
  const knapper = (felt, maks) => `<div class="serietall ${maks < 10 ? 'seks' : ''}">${Array.from({ length: maks + 1 }, (_, n) => `<button data-gjor="testTall" data-test="${id}" data-steg="${felt}" data-id="${n}" aria-pressed="${u[felt][u.i] === String(n)}">${n}</button>`).join('')}</div>`;
  return `${topp(t.navn, `Før etter ${id === 'crosscourt' ? 'hvert forsøk' : 'hver serie'}`, `#testregler/${id}`)}
  <div class="forsokene" role="group" aria-label="${ord}">${Array.from({ length: SERIER }, (_, i) => `<button data-gjor="testVelg" data-test="${id}" data-id="${i}" aria-pressed="${i === u.i}"><small>${ord} ${i + 1}</small>${u.fh ? (heltFort(u, i) ? Number(u.fh[i]) + Number(u.bh[i]) : '–') : u.forsok[i] === '' ? '–' : u.forsok[i]}</button>`).join('')}</div>
  <p class="kort">${t.husk}</p>
  <h2>${ord} ${u.i + 1}: ${t.sporsmal}</h2>
  ${id === 'crosscourt' ? `<div class="taster">${['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Slett', '0', 'Neste'].map(x => `<button class="${x === 'Neste' ? 'neste' : x === 'Slett' ? 'slett' : ''}" data-gjor="testTast" data-test="${id}" data-id="${x}">${x}</button>`).join('')}</div>`
    : u.fh ? `<div><h3>Forehand, av 5</h3>${knapper('fh', 5)}</div><div><h3>Backhand, av 5</h3>${knapper('bh', 5)}</div>` : knapper('forsok', SLAG)}
  <section class="kort varselkort rad"><div class="vokser">Poeng så langt${fh?.length ? `<br><span class="liten">${detaljer({ test: id, forsok, fh })}</span>` : id === 'crosscourt' && p !== null ? `<br><span class="liten">${detaljer({ test: id, forsok, fh })}</span>` : ''}</div><strong class="testtall">${p === null ? '–' : vis(p)}</strong></section>
  <div class="bunn"><p class="dempet liten midt">Ta helst alle fem. Minst tre må til for å lagre.</p><button class="knapp hoved" data-gjor="testLagre" data-id="${id}" ${forsok.length < MINST ? 'disabled' : ''}>Lagre</button></div>`;
}

export function testresultat(id, ny) {
  const t = test(id), nei = t ? venter(hentMeg(), ny, t.navn) : tatest();
  if (nei) return nei;
  const o = oversikt(hentet.liste, id);
  if (!o) return testregler(id);
  const { siste, forrige, beste } = o, s = scorekort(sisteTester(hentet.liste), grenser), linje = (a, b, kl = '') => `<div class="rad"><span class="vokser dempet">${a}</span><span class="tall ${kl}">${b}</span></div>`;
  return `${topp(t.navn, 'Resultatet er lagret', '#profiltester')}
  <section class="plakat testplakat"><strong>${!forrige ? 'Din første test' : beste ? 'Ditt beste så langt' : 'Bra jobbet'}</strong><span class="plakatstor">${vis(siste.verdi)}</span><strong>${[id === 'crosscourt' || id === 'grunnslag' ? detaljer(siste) : snittekst(siste), nivatekst(siste)].filter(Boolean).join('<br>')}</strong></section>
  <section class="kort stabel">${forrige ? linje('Forrige gang', vis(forrige.verdi)) + linje('Endring', pluss(siste.verdi - forrige.verdi), siste.verdi > forrige.verdi ? 'framgang' : '') : ''}${linje('Mål neste gang', vis(maal(siste.verdi)))}${s ? linje(`Totalt, ${s.navn}`, `${vis(s.sum)} av ${TOTALT}`) : ''}</section>
  <p>Vil du bli bedre på dette? Velg <strong>${finn(OVELSER, t.ovelse).navn}</strong> i Teknikk.</p>
  <div class="bunn">${paTestbane(hentMeg()) ? '<a class="knapp" href="#profiltester">Til min utvikling</a><a class="knapp hoved" href="#testbane">Tilbake til banen</a>' : '<a class="knapp" href="#tatest">Ta en test til</a><a class="knapp hoved" href="#profiltester">Til min utvikling</a>'}</div>`;
}

// ---------- Admin ----------
const kveldFra = apnetFra(/^#testkveld\b/, /^#(styr|spillere)\b/, '#spillere');
let valgtTest = TESTER[0].id, sok = '';
const felter = new Map();   // 'drop/spiller-id' -> det admin har skrevet
const fylt = () => [...felter].filter(([, v]) => v.trim());

function rader() {
  // De som tar testene nå, står først.
  const med = new Set(tilstand.okt?.test?.status === 'spiller' ? tilstand.okt.test.grupper.flatMap(g => g.spillere) : tilstand.pameldte?.map(p => p.id)), t = test(valgtTest);
  const liste = sokSpillere(tilstand.spillere, sok).sort((a, b) => med.has(b.id) - med.has(a.id));
  return liste.map(s => `<li class="testrad"><label for="t-${esc(s.id)}">${esc(s.navn)}</label><input id="t-${esc(s.id)}" class="testfelt" data-test="${valgtTest}" data-id="${esc(s.id)}" inputmode="decimal" autocomplete="off" maxlength="4" placeholder="0–${t.id === 'crosscourt' ? DINKER : MAKS}" value="${esc(felter.get(`${valgtTest}/${s.id}`) ?? '')}"></li>`).join('') || '<li class="dempet">Ingen treff.</li>';
}
const lagreknapp = () => { const n = fylt().length; return `<button class="knapp hoved" data-gjor="testkveldLagre" ${n ? '' : 'disabled'}>${n ? `Lagre ${n} ${n === 1 ? 'test' : 'tester'}` : 'Skriv inn resultater'}</button>`; };

export function testkveld(_, ny) {
  if (!tilstand.admin) return bareAdmin('Registrer tester');
  if (!tilstand.spillere) return laster('Registrer tester');
  if (ny) sok = '';
  const t = test(valgtTest);
  return `${topp('Registrer tester', 'Admin', kveldFra())}
  <div class="velger to" role="group" aria-label="Test">${TESTER.map(x => `<button data-gjor="testkveldVelg" data-id="${x.id}" aria-pressed="${x.id === valgtTest}">${x.navn}</button>`).join('')}</div>
  <p class="dempet liten">${t.id === 'crosscourt' ? `Skriv snittet av antall dinker, fra 0 til ${DINKER}. Appen regner om til poeng.` : `Skriv snittet av seriene, fra 0 til ${MAKS}, for eksempel 6,4.${t.id === 'block' ? ' Appen regner om til poeng.' : ''}`} Tomme felt lagres ikke.</p>
  <div><label for="testsok">Søk etter navn</label><input id="testsok" type="search" autocomplete="off" value="${esc(sok)}"></div>
  <ul class="liste" id="testliste">${rader()}</ul>
  <button class="knapp" data-gjor="testkveldNy">Legg til ny spiller</button><a class="knapp" href="#testgrenser">Kategorier</a>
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
  if (!tilstand.admin) return bareAdmin('Kategorier');
  if (!grenser) { if (ny || !hentet.feil) hentGrenser(); return `${topp('Kategorier', 'Admin', '#testkveld')}<p class="${hentet.feil ? 'varsel' : 'laster'}">${esc(hentet.feil ?? 'Henter …')}</p>`; }
  return `${topp('Kategorier', 'Admin', '#testkveld')}<p>Hvor mange av ${TOTALT} poeng må til for hver kategori på scorekortet? Alt under det første tallet er «${TOTALNAVN[0]}».</p>
  <section class="kort stabel">${grenser.map((v, i) => `<div class="testrad"><label for="g-${i}">${TOTALNAVN[i + 1]}, fra</label><input id="g-${i}" class="grensefelt" inputmode="numeric" maxlength="2" autocomplete="off" value="${v}"></div>`).join('')}</section>
  <p class="dempet liten">Endringen gjelder alle scorekort med en gang. Poengene endres ikke.</p>
  <div class="bunn"><button class="knapp hoved" data-gjor="grenserLagre">Lagre</button></div>`;
}

// ---------- Knapper ----------
export const testValg = {
  testIgjen: el => { hentet = {}; hent(el.dataset.id); tilstand.tegn(); },
  testVelg: el => { const { test: id, id: i } = el.dataset; endre(id, { ...utkast(id), i: Number(i) }); },
  testTall: el => {
    const { test: id, steg: felt, id: n } = el.dataset, u = utkast(id), nytt = { ...u, [felt]: u[felt].map((x, i) => (i === u.i ? n : x)) };
    // Rettes en serie som alt var ført, blir vi stående på den, så begge slagene kan rettes.
    endre(id, heltFort(u, u.i) ? nytt : videre(nytt));
  },
  testTast: el => {
    const { test: id, id: x } = el.dataset, u = utkast(id), naa = u.forsok[u.i], sett = v => endre(id, { ...u, forsok: u.forsok.map((f, i) => (i === u.i ? v : f)) });
    if (x === 'Slett') return sett('');
    if (x === 'Neste') return endre(id, { ...u, i: (u.i + 1) % SERIER });
    // 0 først er bare et resultat i seg selv, så neste siffer erstatter det.
    const v = naa === '0' ? x : naa + x;
    if (Number(v) > DINKER) toast(`Forsøket stopper på ${DINKER} dinker`); else sett(v);
  },
  testLagre: async el => {
    const { id } = el.dataset, u = utkast(id), meg = hentMeg();
    if (!await lagre(el, () => data.lagreTester([{ spiller: meg, dato: u.dato, selv: true, ...resultat(id, u), ...testokt(meg, id) }]))) return;
    settTestutkast(id, null);
    await hent(meg);
    location.hash = `#testresultat/${id}`;
  },
  slettTest: el => {
    const r = hentet.liste.find(x => x.id === el.dataset.id);
    dialog(`<h2>Slette testen?</h2><p>${test(r.test).navn} ${kortdato(r.dato)}, ${vis(r.verdi)} poeng. Dette kan ikke angres.</p><button class="knapp fare" type="submit">Slett testen</button>`, async () => {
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
    const dato = lokalDato(new Date());
    const liste = fylt().map(([k, v]) => {
      const [t, spiller] = k.split('/');
      try { return { spiller, dato, selv: false, ...resultat(t, lesFelt(t, v)), ...testokt(spiller, t) }; } catch (e) { throw brukerfeil(`${navn(spiller)}, ${test(t).navn}: skriv ${e.message}.`); }
    });
    await data.lagreTester(liste);
    felter.clear();
    hentet = {};
    toast(`${liste.length} ${liste.length === 1 ? 'test er' : 'tester er'} lagret`);
    tilstand.tegn();
  }),
  grenserLagre: async el => {
    const ny = STANDARD.map((_, i) => { const v = document.getElementById(`g-${i}`).value.trim(); return /^\d+$/.test(v) ? Number(v) : NaN; });
    if (!await lagre(el, () => { const f = grensefeil(ny); if (f) throw brukerfeil(f); return data.lagreTestgrenser(ny); })) return;
    grenser = ny;
    toast('Grensene er lagret');
    location.hash = '#testkveld';
  },
};
