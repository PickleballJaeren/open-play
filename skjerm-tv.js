// Storskjermen i hallen: alle banene samlet, uten innlogging. Adressen er #storskjerm.
// Skjermen står alltid på, så den starter også neste runde når alle telefonene er låst (se neste-runde.js).
import { esc } from './ui.js';
import { tilstand } from './tilstand.js';
import { KLUBB } from './konfig.js';
import { synligeBaner } from './autobaner.js';
import { SONER, OVELSER, finn, sonenavn, datotekst, klokke, banenumre } from './pamelding.js';
import { NAVN, runderI, sekunder, nedtelling, trekk, rating } from './neste-runde.js';
import { erFerdig, res, resultattekst } from './runde.js';
import { banerI, rangering, flytting } from './nivaspill.js';
import { stillinger, gruppeAv, gruppenavn } from './nivagrupper.js';
import { pluss } from './skjerm-niva.js';
import { navn } from './skjerm-pamelding.js';
import { KOMMER, bestemt, plantekst } from './deler.js';
import { testnavn, testkrav } from './tester.js';
import { banenr } from './testbane.js';

/** Fullt navn når det er plass, ellers fornavn og etternavn, og til slutt fornavn og forbokstav. */
export function kortnavn(navn, plass = 19) {
  const deler = navn.split(' ');
  if (navn.length <= plass || deler.length < 2) return navn;
  const kort = `${deler[0]} ${deler.at(-1)}`;
  return kort.length <= plass ? kort : `${deler[0]} ${deler.at(-1)[0]}.`;
}
const n = (id, plass) => esc(kortnavn(navn(id), plass));
const linje = (id, merke = '') => `<div><span>${n(id, merke ? 14 : 18)}</span>${merke}</div>`;
const rute = (sone, nr, info, inne, mer = '') => ({ sone, nr, html: `<section class="tvrute tv-${sone} ${mer}"><header><b>${nr}</b><span>${info}</span></header><div class="tvnavn">${inne}</div></section>` });

function kampflis(sone, bane, info, k, x) {
  return rute(sone, bane, info, `${k.a.map(id => linje(id)).join('')}${x && !x.strok ? `<strong class="tvres">${resultattekst(x)}</strong>` : `<em>${x ? 'strøket' : 'mot'}</em>`}${k.b.map(id => linje(id)).join('')}${k.hviler && !x ? `<em class="tvhviler">${n(k.hviler)} hviler</em>` : ''}`, x ? 'tvferdig' : '');
}

// Når skjermen så at del 2 var i gang. Oversikten over banene står til første kamp er ført, men høyst i fem minutter.
let del2Fra = null;
function finnBane() {
  const { okt, runder } = tilstand, alle = [...runder.niva, ...runder.sosial];
  if (okt.del !== 2 || !alle.length || alle.some(r => r.nr > 1 || Object.keys(r.resultat).length)) { if (okt.del !== 2) del2Fra = null; return false; }
  del2Fra ??= Date.now();
  return Date.now() - del2Fra < 5 * 60e3;
}

function nivafliser() {
  const r = runderI('niva').at(-1), neste = sekunder('niva') !== null ? trekk('niva') : null;
  // I starten av del 2 leter alle etter banen sin.
  if (finnBane()) return banerI(r).map(b => rute('niva', b.bane, 'Runde 1', b.ider.map(id => linje(id)).join('')));
  if (neste) {
    const f = flytting(r, neste);
    return banerI(neste).map(b => rute('niva', b.bane, `Runde ${neste.nr}`, b.ider.map(id => linje(id, { opp: '<small>▲ opp</small>', ned: '<small>▼ ned</small>' }[f[id].vei] ?? '')).join(''), 'tvny'));
  }
  return banerI(r).map(b => {
    const i = b.kamper.findIndex(k => !res(r, k));
    if (i < 0) return rute('niva', b.bane, 'Ferdig', rangering(r, b, rating).map((x, j) => linje(x.id, `<i>${j + 1}</i>`)).join(''), 'tvferdig');
    return kampflis('niva', b.bane, `Kamp ${i + 1} av ${b.kamper.length}${r.format === 'best3' ? ', best av 3' : `, til ${b.kamper[i].poeng}`}`, b.kamper[i]);
  });
}
function teknikkfliser() {
  const per = new Map();
  for (const g of tilstand.okt.teknikk.grupper) for (const b of g.baner) {
    const nr = parseInt(b.bane, 10);
    per.set(nr, [...(per.get(nr) ?? []), { ...b, ovelse: finn(OVELSER, g.ovelse).navn }]);
  }
  return [...per].map(([nr, h]) => {
    const like = new Set(h.map(x => x.ovelse)).size === 1;
    return rute('teknikk', nr, like ? h[0].ovelse : 'Teknikk', `<div class="tvhalve">${h.sort((a, b) => (a.bane < b.bane ? -1 : 1)).map(x => `<div><b>${x.bane}</b>${like ? '' : `<em>${x.ovelse}</em>`}${x.spillere.map(id => `<span>${n(id, 12)}</span>`).join('')}</div>`).join('')}</div>`);
  });
}

/** To halvdeler per bane. Bare hvem som er hvor, ingen resultater. */
function testfliser() {
  const { okt } = tilstand, per = new Map();
  for (const g of okt.test.grupper) per.set(banenr(g.bane), [...(per.get(banenr(g.bane)) ?? []), g]);
  return [...per].map(([nr, grupper]) => rute('test', nr, testkrav(okt) < okt.tester.length ? testkrav(okt) === 1 ? '1 valgfri test' : `${testkrav(okt)} valgfrie tester` : testnavn(okt.tester, 'kort'), `<div class="tvhalve">${['A', 'B'].map(h => {
    const g = grupper.find(x => x.bane === `${nr}${h}`);
    return `<div><em>${h === 'A' ? 'Venstre' : 'Høyre'}</em>${g ? g.spillere.map(id => `<span>${n(id, 12)}</span>`).join('') : '<em>Ledig</em>'}</div>`;
  }).join('')}</div>`));
}

/** Alle banene i rekkefølge. Baner uten aktivitet er ledige, eller venter på at aktiviteten starter. */
function fliser() {
  const { okt } = tilstand, spilles = s => okt[s]?.status === 'spiller' && (s === 'teknikk' || s === 'test' || runderI(s).length);
  const alle = [];
  if (spilles('niva')) alle.push(...nivafliser());
  if (spilles('sosial')) {
    const r = runderI('sosial').at(-1);
    alle.push(...r.kamper.map(k => kampflis('sosial', k.bane, `${okt.delt && gruppeAv(okt.grupper, k.a[0]) >= 0 ? `${gruppenavn(gruppeAv(okt.grupper, k.a[0]))}, ` : ''}${res(r, k) ? 'ferdig' : `til ${r.poeng}${okt.delt ? '' : ' poeng'}`}`.replace(/^./, x => x.toUpperCase()), k, res(r, k))));
  }
  if (spilles('teknikk')) alle.push(...teknikkfliser());
  if (spilles('test')) alle.push(...testfliser());
  const brukt = new Set(alle.map(f => f.nr)), plan = banenumre(okt.fordeling);
  // Er en aktivitet ferdig mens andre spiller, vises resultatet på banene den hadde.
  for (const s of ['niva', 'sosial']) {
    if (okt[s]?.status !== 'ferdig') continue;
    const lister = s === 'niva' ? [{ navn: 'Ny rating', liste: (okt.niva.resultat ?? []).map(r => [r.plass, r.id, r.til]) }] : stillinger(runderI('sosial'), okt).map(x => ({ navn: x.navn ?? 'Resultat', liste: x.liste.map(y => [y.plass, y.id, y.poeng]) }));
    // Fem på hver bane, og ikke to grupper på samme.
    const ruter = lister.flatMap(({ navn: tittel, liste }) => Array.from({ length: Math.ceil(liste.length / 5) }, (_, i) => [tittel, liste.slice(i * 5, i * 5 + 5)]));
    plan[s].filter(nr => nr <= okt.baner && !brukt.has(nr)).forEach((nr, i) => {
      if (!ruter[i]) return;
      const [tittel, del] = ruter[i];
      brukt.add(nr);
      alle.push(rute(s, nr, tittel, del.map(([plass, id, tall]) => `<div><i>${plass}</i><span class="vokser">${n(id, 14)}</span><strong>${tall}</strong></div>`).join(''), 'tvresultat'));
    });
  }
  for (let nr = 1; nr <= okt.baner; nr++) {
    if (brukt.has(nr)) continue;
    const s = SONER.find(x => !okt[x.id] && plan[x.id].includes(nr));
    alle.push(s ? rute(s.id, nr, 'Starter snart', `<strong class="tvsone">${sonenavn(s.id, okt)}</strong>`) : rute('ledig', nr, '', '<p>Ledig. Åpen for alle som venter eller vil varme opp.</p>'));
  }
  return alle.sort((a, b) => a.nr - b.nr);
}

function banevisning() {
  const { okt } = tilstand, f = fliser(), kol = f.length <= 3 ? f.length : f.length === 4 ? 2 : f.length <= 6 ? 3 : f.length <= 8 ? 4 : f.length <= 10 ? 5 : Math.ceil(f.length / 3);
  const rader = Math.ceil(f.length / kol), ekstra = kol * rader - f.length;
  if (ekstra && f.at(-1).sone === 'ledig') f.at(-1).html = f.at(-1).html.replace('<section', `<section style="grid-column:span ${ekstra + 1}"`);
  const band = ['niva', 'sosial'].filter(s => sekunder(s) !== null).map(s => `<div class="tvband tv-${s}"><span>${s === 'niva' ? 'Nivåspill: finn den nye banen din' : `${NAVN.sosial}: nye lag trekkes snart`}</span><span>Runde ${runderI(s).at(-1).nr + 1} om ${nedtelling(s)} sek</span></div>`).join('');
  const start = finnBane() ? `<div class="tvband tv-${okt.soner.length === 1 ? okt.soner[0] : 'ledig tvhvitt'}"><span>Del 2${bestemt(okt) && okt.soner.length === 1 ? `: ${plantekst(okt)}` : ' er i gang'}</span><span>Finn banen din</span></div>`
    : okt.test?.status === 'spiller' && !['niva', 'sosial', 'teknikk'].some(s => okt[s]?.status === 'spiller') ? `<div class="tvband tv-test"><span>Ferdighetstest</span><span>${testkrav(okt) < okt.tester.length ? ['', 'Velg én test', 'Velg to tester', 'Velg tre tester'][testkrav(okt)] : testnavn(okt.tester, okt.tester.length > 2 ? 'kort' : 'navn')}</span></div>` : '';
  const hviler = ['niva', 'sosial'].filter(s => okt[s]?.status === 'spiller').map(s => {
    const r = (s === 'niva' && sekunder(s) !== null && trekk(s)) || runderI(s).at(-1);
    return r?.hviler.length ? `<span class="tv-${s}"><strong>${s === 'niva' ? 'Venter i Nivåspill' : 'Hviler i Americano'}:</strong> ${r.hviler.map(id => n(id)).join(', ')}</span>` : '';
  }).join('');
  // Skriften følger størrelsen på rutene.
  const skala = (rader === 1 ? 1.75 : Math.min(1, 4 / kol, 2 / rader)) * (band || start ? 0.9 : 1) * (hviler ? 0.95 : 1);
  return `${start}${band}<div class="tvbaner" style="--kol:${kol};--rader:${rader};--s:${skala.toFixed(3)}">${f.map(x => x.html).join('')}</div>${hviler ? `<footer class="tvhvil">${hviler}</footer>` : ''}`;
}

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
  const { okt, runder, pameldte, spillere, feil } = tilstand;
  const topp = `<header class="tvtopp"><h1>Open Play</h1>${okt && runder ? ['niva', 'sosial', 'teknikk', 'test'].filter(s => okt[s]?.status === 'spiller').map(s => {
    const r = runderI(s).at(-1);
    return `<span class="tvsoneinfo tv-${s}"><i></i>${NAVN[s]}${r ? ` <span>runde ${r.nr}${erFerdig(r) ? ' ferdig' : ''}</span>` : ''}</span>`;
  }).join('') : ''}<button class="tvknapp" data-gjor="tvFull">Fullskjerm</button><a class="tvknapp" href="#hjem">Lukk</a><time id="tvklokke">${naa()}</time></header>`;
  if (okt === undefined || !spillere || (okt && !(runder && pameldte))) return `${topp}<p class="tvmidt">${feil ? esc(feil) : 'Henter …'}</p>`;
  if (!okt) return `${topp}<div class="tvmidt"><p>${esc(KLUBB.navn)}<br>Ingen trening er åpnet.</p>${qr.replace('Skann for å melde deg på', 'Skann for å åpne appen')}</div>`;
  const startet = ['niva', 'sosial', 'teknikk', 'test'].filter(s => okt[s]);
  if (!startet.length) return topp + forStart();
  if (tilstand.fase === 'pause') return topp + pausen();
  return topp + (!tilstand.okt2 && startet.every(s => okt[s].status === 'ferdig') ? etterSlutt() : banevisning());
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
    if (pa() && ((tilstand.fase === 'pause' && side !== vekslesiden()) || (del2Fra && Date.now() - del2Fra > 5 * 60e3))) { if (del2Fra) del2Fra = 0; tilstand.tegn(); }
    // En skjerm som står på i dagevis, må hente nye versjoner av appen når det ikke er trening.
    const { okt } = tilstand, opptatt = okt && ['niva', 'sosial', 'teknikk', 'test'].some(s => okt[s]?.status === 'spiller');
    if (pa() && navigator.onLine && !opptatt && Date.now() - apnet > 20 * 3600e3) location.reload();
  }, 5000);
}
export const tvValg = {
  tvFull: () => { document.documentElement.requestFullscreen?.().catch(() => {}); },
};
