// Admin: nivåene i Nivå Americano. Appen foreslår etter Allround uten Skinny Singles, ellers etter testene, eller etter tabellen i del 1. Admin flytter og plasserer resten.
import { esc, topp, toast, dialog, lagre, brukerfeil, feiltekst } from './ui.js';
import { tilstand } from './tilstand.js';
import { data } from './data.js';
import { banetekst, sonenavn } from './pamelding.js';
import { etterTabell } from './deler.js';
import { laasBaner, numreI } from './autobaner.js';
import { navn, og } from './skjerm-pamelding.js';
import { NAVN, runderI, trekk, hindring, krevAlene } from './neste-runde.js';
import { alle } from './runde.js';
import { gruppenavn, gruppeAv, utenGruppe, testsnitt, foreslaGrupper, flyttTil, gruppebaner, nivatall, tabelltall, medStyrke, flyttGrense, venter, naerGrensen, gruppehindring } from './nivagrupper.js';

let del2 = false;   // siden gjelder del 2, som ikke er startet ennå
const iDel2 = () => del2 && !!tilstand.okt2;
const trening = () => (iDel2() ? tilstand.okt2 : tilstand.okt);
const americano = liste => liste.filter(p => p.sone === 'sosial');
const pameldte = () => americano(iDel2() ? tilstand.pameldte2 : tilstand.pameldte);

// ---------- Testene ----------
// Leses én gang per spiller mens appen er åpen, og på nytt når admin ber om et nytt forslag.
let snitt = new Map(), henter = false, feil = null;
async function hentSnitt(ider) {
  if (henter) return;
  henter = true; feil = null;
  try {
    const liste = await data.hentTesterFor(ider);
    ider.forEach(id => snitt.set(id, testsnitt(liste.filter(r => r.spiller === id))));
  } catch (e) { feil = feiltekst(e); }
  henter = false;
  tilstand.tegn();
}

// ---------- Utkastet ----------
let utkast = null;   // { okt, etter, fra, satt, grupper, rort, hvem }. etter: 'allround' | 'del1'. fra og satt er det som er lagret, med og uten banene. rort: admin har flyttet noen
const harTabell = () => !!trening().tabell?.length;
const lagretEtter = () => (harTabell() && trening().etter === 'del1' ? 'del1' : 'allround');
const etterNaa = () => (utkast?.okt === trening().id ? utkast.etter : lagretEtter());
const tallene = () => {
  const ider = pameldte().map(p => p.id), med = new Set(ider), a = nivatall(tilstand.spillere.filter(s => med.has(s.id)), id => snitt.get(id));
  return etterNaa() === 'del1' ? tabelltall(trening().tabell, ider, a) : a;
};
const foresla = (grupper, ider, tall = tallene()) => foreslaGrupper(ider, id => tall.get(id)?.tall ?? null, grupper.map(g => g.baner)).map((spillere, i) => ({ baner: grupper[i].baner, spillere }));

function klargjor(ny) {
  const okt = trening(), ider = pameldte().map(p => p.id), fra = JSON.stringify(okt.grupper ?? []), lagret = JSON.stringify(okt.grupper.map(g => g.spillere));
  if (utkast && utkast.okt !== okt.id) utkast = null;
  // Bestemmer tabellen, trengs ikke testene.
  const mangler = (ny ? lagretEtter() : etterNaa()) === 'del1' ? [] : ider.filter(id => !snitt.has(id));
  if (mangler.length && !feil) hentSnitt(mangler);
  const hvem = [...ider].sort().join();
  // Har noen andre lagret gruppene i mellomtiden, begynner vi på nytt med dem.
  if (!ny && utkast?.okt === okt.id && utkast.satt === lagret && (utkast.rort || utkast.hvem === hvem || okt.grupper.some(g => g.spillere.length))) {
    // Er bare antall baner endret, beholder vi det admin har flyttet på.
    if (utkast.fra !== fra) Object.assign(utkast, { fra, grupper: utkast.grupper.map((g, i) => ({ ...g, baner: okt.grupper[i].baner })) });
    return true;
  }
  const satt = okt.grupper.some(g => g.spillere.length);
  if (!satt && mangler.length && !feil) return false;
  utkast = null;
  utkast = { okt: okt.id, etter: lagretEtter(), fra, satt: lagret, hvem, rort: false, grupper: satt ? okt.grupper : foresla(okt.grupper, ider) };
  return true;
}
/** Alle som står likt på grensen mellom to nivåer, så admin vet hvem det gjelder. */
function likt(poeng, tall) {
  const med = pameldte().map(p => p.id).filter(id => tall.get(id)?.poeng === poeng), har = nivatall(tilstand.spillere.filter(s => med.includes(s.id)), id => snitt.get(id)).size;
  return `Likt på grensen: ${esc(og(med.map(navn)))} har ${poeng} poeng. ${har === med.length ? 'Allround avgjorde.' : har ? 'Allround avgjorde, men ikke alle har det.' : 'Ingen av dem har Allround.'} Vurder selv hvem som skal være hvor.`;
}
const uten_ = g => JSON.stringify(g.map(({ baner, spillere }) => [baner, spillere]));
const endret = () => uten_(utkast.grupper) !== uten_(JSON.parse(utkast.fra));

export function grupper(del, ny) {
  del2 = del === '2';
  const { admin, spillere, runder } = tilstand, okt = trening(), to = iDel2(), banesiden = to ? '#baner/2' : '#baner', tilbake = okt?.sosial ? '#styr/sosial' : banesiden;
  const navnet = okt ? sonenavn('sosial', okt) : '', side = tekst => `${topp('Nivåene', navnet, '#styr')}<p>${tekst}</p>`;
  if (!admin) return `${topp('Nivåene', 'Bare for admin')}<p>Lås opp admin på forsiden for å se denne siden.</p>`;
  if (okt === null) return side('Ingen trening er åpnet.');
  if (!okt || !tilstand.pameldte || (to && !tilstand.pameldte2) || !spillere || !runder) return `${topp('Nivåene', '', '#styr')}<p class="laster">Henter …</p>`;
  if (!okt.delt) return side(`Americano er ikke delt i nivåer${to ? ' i del 2' : ' i dag'}. Du kan endre det under Dag, tid og aktiviteter.`);
  if (okt.sosial?.status === 'ferdig') return side(`${navnet} er avsluttet.`);
  if (to && etterTabell(okt)) return `${side('Tabellen i del 1 avgjør hvem som havner på hvilket nivå. Du ser over nivåene når du starter del 2.')}<a class="knapp" href="#baner/2">Antall nivåer og baner</a>`;
  if (!okt.grupper?.length) return `${side('Velg først hvor mange baner hvert nivå skal ha.')}<a class="knapp hoved" href="${banesiden}">Baner og poeng</a>`;
  if (ny) feil = null;
  if (!klargjor(ny)) return `${topp('Nivåene', navnet, tilbake)}<p class="laster">Henter testene …</p>`;
  const med = pameldte(), g = utkast.grupper, uten = utenGruppe(g, med), i_gang = !!okt.sosial, numre = gruppebaner(numreI(okt).sosial, g), tall = tallene(), del1 = utkast.etter === 'del1', jevne = naerGrensen(g, tall, del1 ? 1 : undefined);
  const verdi = id => { const x = tall.get(id); if (del1) return x ? `${x.runder < x.av ? `<span class="anslag">${x.runder} av ${x.av} runder</span> ` : ''}${x.poeng} poeng` : 'Ikke i tabellen'; return x ? `${x.anslag ? '<span class="anslag">anslag</span> ' : ''}${x.tall}` : 'Uten nivåtall'; };
  const her = i => med.filter(p => g[i].spillere.includes(p.id)).map(p => p.id).sort((a, b) => (tall.get(b)?.tall ?? -1) - (tall.get(a)?.tall ?? -1));
  const nei = to ? gruppehindring(g, med, false) : hindring('sosial', g), endringer = endret();
  return `${topp('Nivåene', i_gang ? 'Endringer gjelder fra neste runde' : to ? 'Del 2. Bare admin ser denne siden' : 'Bare admin ser denne siden', tilbake)}
  ${feil ? `<div class="kort stabel"><p class="varsel">Testene ble ikke hentet: ${esc(feil)}</p><button class="knapp" data-gjor="grupperHent">Prøv igjen</button></div>` : ''}
  ${harTabell() && !i_gang ? `<section class="stabel"><h3>Sett nivåene etter</h3><div class="velger to" role="group" aria-label="Sett nivåene etter">${[['allround', 'Allround'], ['del1', 'Tabellen i del 1']].map(([v, tekst]) => `<button data-gjor="grupperEtter" data-id="${v}" aria-pressed="${utkast.etter === v}">${tekst}</button>`).join('')}</div></section>` : okt.etter === 'del1' && !harTabell() ? '<p class="kort">Det finnes ingen tabell fra Sosial Americano i del 1, så Allround brukes i stedet.</p>' : ''}
  ${uten.length ? `<section class="kort varselkort stabel"><div><h3>Ikke plassert: ${uten.length}</h3><p class="liten">${del1 ? 'De spilte ikke Sosial Americano i del 1' : 'De mangler både Allround og tester'}, eller kom etter at nivåene ble satt. Velg nivå for dem.</p></div>
    ${uten.map(id => `<div class="rad"><span class="vokser">${esc(navn(id))}<br><span class="dempet liten">${verdi(id)}</span></span>${g.map((_, i) => `<button class="steg" data-gjor="grupperSett" data-id="${esc(id)}" data-steg="${i}" aria-label="${esc(navn(id))} til ${gruppenavn(i)}">${i + 1}</button>`).join('')}</div>`).join('')}</section>` : ''}
  ${g.map((x, i) => {
    const ider = her(i), v = ider.map(id => (del1 ? tall.get(id)?.poeng : tall.get(id)?.tall)).filter(Number.isFinite), n = ider.length, vent = venter(n, x.baner), grense = jevne.find(y => y.i === i);
    const steg = (d, tekst) => `<button class="steg" data-gjor="grupperAntall" data-id="${i}" data-steg="${d}" aria-label="${tekst} spillere på ${gruppenavn(i)}" ${flyttGrense(g, i, d, tall) && (d > 0 || n > 4) ? '' : 'disabled'}>${d > 0 ? '+' : '−'}</button>`;
    return `<details class="gruppe" ${i ? '' : 'open'}><summary><i class="gruppefarge g${i}"></i><span class="vokser"><strong>${gruppenavn(i)}</strong><br><span class="dempet liten">${numre[i].length ? banetekst(numre[i]) : 'Ingen baner'}${v.length ? `, ${Math.max(...v)} til ${Math.min(...v)}${del1 ? ' poeng' : ''}` : ''}</span></span><span class="${n && n < 4 * x.baner ? 'varsel' : 'dempet'} liten">${n} ${n === 1 ? 'spiller' : 'spillere'}<br>${n < 4 * x.baner ? 'Fyller ikke banene' : vent ? `${vent} venter` : 'Ingen venter'}</span></summary>
      ${g.length > 1 ? `<div class="rad"><span class="vokser">Antall spillere</span>${steg(-1, 'Færre')}<span class="tall stegtall">${n}</span>${steg(1, 'Flere')}</div>` : ''}
      ${ider.map(id => `<button class="grupperad" data-gjor="grupperFlytt" data-id="${esc(id)}"><span class="vokser">${esc(navn(id))}</span><span class="dempet">${verdi(id)}</span><span class="lenketekst liten">Flytt</span></button>`).join('') || '<p class="dempet liten">Ingen på nivået.</p>'}</details>
      ${grense ? `<p class="grense">${del1 && tall.get(grense.over).poeng === tall.get(grense.under).poeng ? likt(tall.get(grense.over).poeng, tall) : `Nær grensen: ${esc(navn(grense.over))} (${verdi(grense.over)}) og ${esc(navn(grense.under))} (${verdi(grense.under)}). Vurder selv hvem som skal være hvor.`}</p>` : ''}`;
  }).join('')}
  <p class="dempet liten">${del1 ? 'Tallet er poengene fra Sosial Americano i del 1. Står to likt, går den med høyest Allround foran. Den som var med på færre runder enn de andre, har fått færre sjanser til poeng, så vurder selv.' : 'Tallet er Allround fra Teknikk, uten Skinny Singles. Står det anslag, er det regnet ut fra ferdighetstestene.'} Med + og − flyttes den som er nærmest grensen. Er det flere enn fire per bane, bytter de på å hvile.</p>
  ${i_gang ? '' : '<button class="knapp" data-gjor="grupperForslag">Foreslå på nytt</button>'}<a class="knapp" href="${banesiden}">Endre antall nivåer og baner</a>
  <div class="bunn festet">${nei ? `<p class="varsel liten midt">${nei}</p>` : ''}${i_gang || to ? `<button class="knapp hoved" data-gjor="grupperLagre" ${endringer ? '' : 'disabled'}>Lagre</button>`
    : `<button class="knapp hoved" data-gjor="grupperStart" ${nei ? 'disabled' : ''}>Start ${NAVN.sosial}</button>${endringer ? '<button class="knapp" data-gjor="grupperLagre">Lagre uten å starte</button>' : ''}`}</div>`;
}

/** Påmeldte som ikke har gruppe, til Styr treningen. Tom når alle har det. */
export function gruppevarsel() {
  const { okt } = tilstand;
  if (!okt.delt || !okt.grupper?.length) return '';
  const med = americano(tilstand.pameldte), uten = utenGruppe(okt.grupper, med), spilt = okt.sosial?.status === 'spiller';
  const smaa = spilt ? okt.grupper.map((g, i) => [i, med.filter(p => g.spillere.includes(p.id)).length]).filter(([, n]) => n && n < 4) : [];
  return `${spilt && uten.length ? `<p class="varsel">Ikke på noe nivå: ${esc(og(uten.map(navn)))}. De er ikke med før du plasserer dem.</p>` : ''}${smaa.map(([i, n]) => `<p class="varsel">${gruppenavn(i)} har bare ${n} igjen, og hviler til du flytter noen dit.</p>`).join('')}`;
}

/** Den som går inn på banen for en annen, tar også plassen i gruppen. */
export async function taGruppen(ut, inn) {
  const { okt } = tilstand, i = gruppeAv(okt.grupper, ut);
  if (okt.delt && i >= 0 && gruppeAv(okt.grupper, inn) !== i) await data.lagreOkt(okt.id, { grupper: flyttTil(okt.grupper, inn, i) });
}

// ---------- Knapper ----------
/** De som har meldt seg av uten å ha spilt, tas ut av gruppene. De som har spilt, beholder plassen i stillingen. */
function rensede() {
  const spilte = new Set(iDel2() ? [] : runderI('sosial').flatMap(alle)), med = new Set(pameldte().map(p => p.id));
  return medStyrke(utkast.grupper.map(g => ({ ...g, spillere: g.spillere.filter(id => med.has(id) || spilte.has(id)) })), tallene());
}
const etterFelt = () => (harTabell() ? { etter: utkast.etter } : {});
const sett = (id, i) => { utkast.grupper = flyttTil(utkast.grupper, id, i); utkast.rort = true; tilstand.tegn(); };

export const grupperValg = {
  grupperHent: () => { feil = null; hentSnitt(pameldte().map(p => p.id)); tilstand.tegn(); },
  grupperSett: el => sett(el.dataset.id, Number(el.dataset.steg)),
  grupperAntall: el => { const ny = flyttGrense(utkast.grupper, Number(el.dataset.id), Number(el.dataset.steg), tallene()); if (ny) Object.assign(utkast, { grupper: ny, rort: true }); tilstand.tegn(); },
  grupperFlytt: el => {
    const { id } = el.dataset, naa = gruppeAv(utkast.grupper, id);
    const form = dialog(`<h2>${esc(navn(id))}</h2><p>Er på ${gruppenavn(naa)} nå. Hvor skal ${esc(navn(id).split(' ')[0])} være?</p>
      ${utkast.grupper.map((_, i) => (i === naa ? '' : `<button class="knapp" type="button" data-til="${i}">Flytt til ${gruppenavn(i)}</button>`)).join('')}`, () => {});
    form.querySelectorAll('[data-til]').forEach(k => { k.onclick = () => { document.getElementById('dialog').close(); sett(id, Number(k.dataset.til)); }; });
  },
  grupperEtter: async el => {
    const ider = pameldte().map(p => p.id), etter = el.dataset.id;
    if (etter === utkast.etter) return;
    if (etter === 'allround' && ider.some(id => !snitt.has(id))) { await hentSnitt(ider); if (feil) return; }
    utkast.etter = etter;
    Object.assign(utkast, { grupper: foresla(utkast.grupper, ider), rort: true });
    toast(etter === 'del1' ? 'Nivåene følger tabellen i del 1' : 'Nivåene følger Allround');
    tilstand.tegn();
  },
  grupperForslag: async () => {
    const ider = pameldte().map(p => p.id);
    if (utkast.etter !== 'del1') await hentSnitt(ider);
    if (feil) return;
    Object.assign(utkast, { grupper: foresla(utkast.grupper, ider), rort: false });
    toast('Nivåene er satt opp på nytt');
    tilstand.tegn();
  },
  grupperLagre: async el => {
    if (!await lagre(el, () => data.lagreOkt(trening().id, { grupper: rensede(), ...etterFelt() }))) return;
    toast('Nivåene er lagret');
    location.hash = trening().sosial ? '#styr/sosial' : '#styr';
  },
  grupperStart: el => lagre(el, async () => {
    const { okt } = tilstand, g = rensede(), nei = hindring('sosial', g), runde = nei ? null : trekk('sosial', g);
    if (!runde) throw brukerfeil(nei ?? 'Runden kunne ikke settes opp. Sjekk nivåene.');
    krevAlene();
    await data.startSone(okt.id, runde, { ...laasBaner(okt), grupper: g, ...etterFelt() });
    toast(`${NAVN.sosial} er i gang`);
    location.hash = '#styr/sosial';
  }),
};
