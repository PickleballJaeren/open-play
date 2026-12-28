// Admin: nivåene i Nivå Americano. Appen foreslår etter Allround uten Skinny Singles, ellers etter testene, og admin flytter og plasserer resten.
import { esc, topp, toast, dialog, lagre, brukerfeil, feiltekst } from './ui.js';
import { tilstand } from './tilstand.js';
import { data } from './data.js';
import { banetekst } from './pamelding.js';
import { laasBaner, numreI } from './autobaner.js';
import { navn, og } from './skjerm-pamelding.js';
import { NAVN, runderI, trekk, hindring, krevAlene } from './neste-runde.js';
import { alle } from './runde.js';
import { gruppenavn, gruppeAv, utenGruppe, testsnitt, foreslaGrupper, flyttTil, gruppebaner, nivatall, medStyrke, flyttGrense, venter, naerGrensen } from './nivagrupper.js';

const pameldte = () => tilstand.pameldte.filter(p => p.sone === 'sosial');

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
let utkast = null;   // { okt, fra, satt, grupper, rort, hvem }. fra og satt er det som er lagret, med og uten banene. rort: admin har flyttet noen
const tallene = () => { const med = new Set(pameldte().map(p => p.id)); return nivatall(tilstand.spillere.filter(s => med.has(s.id)), id => snitt.get(id)); };
const foresla = (grupper, ider, tall = tallene()) => foreslaGrupper(ider, id => tall.get(id)?.tall ?? null, grupper.map(g => g.baner)).map((spillere, i) => ({ baner: grupper[i].baner, spillere }));

function klargjor(ny) {
  const { okt } = tilstand, ider = pameldte().map(p => p.id), fra = JSON.stringify(okt.grupper ?? []), lagret = JSON.stringify(okt.grupper.map(g => g.spillere));
  const mangler = ider.filter(id => !snitt.has(id));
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
  utkast = { okt: okt.id, fra, satt: lagret, hvem, rort: false, grupper: satt ? okt.grupper : foresla(okt.grupper, ider) };
  return true;
}
const uten_ = g => JSON.stringify(g.map(({ baner, spillere }) => [baner, spillere]));
const endret = () => uten_(utkast.grupper) !== uten_(JSON.parse(utkast.fra));

export function grupper(_, ny) {
  const { admin, okt, spillere, runder } = tilstand, tilbake = okt?.sosial ? '#styr/sosial' : '#baner', side = tekst => `${topp('Nivåene', 'Nivå Americano', '#styr')}<p>${tekst}</p>`;
  if (!admin) return `${topp('Nivåene', 'Bare for admin')}<p>Lås opp admin på forsiden for å se denne siden.</p>`;
  if (okt === null) return side('Ingen trening er åpnet.');
  if (!okt || !tilstand.pameldte || !spillere || !runder) return `${topp('Nivåene', '', '#styr')}<p class="laster">Henter …</p>`;
  if (!okt.delt) return side('Americano er ikke delt i nivåer i dag. Du kan endre det under Dag, tid og aktiviteter.');
  if (okt.sosial?.status === 'ferdig') return side('Nivå Americano er avsluttet.');
  if (!okt.grupper?.length) return `${side('Velg først hvor mange baner hvert nivå skal ha.')}<a class="knapp hoved" href="#baner">Baner og poeng</a>`;
  if (ny) feil = null;
  if (!klargjor(ny)) return `${topp('Nivåene', 'Nivå Americano', tilbake)}<p class="laster">Henter testene …</p>`;
  const med = pameldte(), g = utkast.grupper, uten = utenGruppe(g, med), i_gang = !!okt.sosial, numre = gruppebaner(numreI(okt).sosial, g), tall = tallene(), jevne = naerGrensen(g, tall);
  const verdi = id => { const x = tall.get(id); return x ? `${x.anslag ? '<span class="anslag">anslag</span> ' : ''}${x.tall}` : 'Uten nivåtall'; };
  const her = i => med.filter(p => g[i].spillere.includes(p.id)).map(p => p.id).sort((a, b) => (tall.get(b)?.tall ?? -1) - (tall.get(a)?.tall ?? -1));
  const nei = hindring('sosial', g), endringer = endret();
  return `${topp('Nivåene', i_gang ? 'Endringer gjelder fra neste runde' : 'Bare admin ser denne siden', tilbake)}
  ${feil ? `<div class="kort stabel"><p class="varsel">Testene ble ikke hentet: ${esc(feil)}</p><button class="knapp" data-gjor="grupperHent">Prøv igjen</button></div>` : ''}
  ${uten.length ? `<section class="kort varselkort stabel"><div><h3>Ikke plassert: ${uten.length}</h3><p class="liten">De mangler både Allround og tester, eller kom etter at nivåene ble satt. Velg nivå for dem.</p></div>
    ${uten.map(id => `<div class="rad"><span class="vokser">${esc(navn(id))}<br><span class="dempet liten">${verdi(id)}</span></span>${g.map((_, i) => `<button class="steg" data-gjor="grupperSett" data-id="${esc(id)}" data-steg="${i}" aria-label="${esc(navn(id))} til ${gruppenavn(i)}">${i + 1}</button>`).join('')}</div>`).join('')}</section>` : ''}
  ${g.map((x, i) => {
    const ider = her(i), v = ider.map(id => tall.get(id)?.tall).filter(Number.isFinite), n = ider.length, vent = venter(n, x.baner), grense = jevne.find(y => y.i === i);
    const steg = (d, tekst) => `<button class="steg" data-gjor="grupperAntall" data-id="${i}" data-steg="${d}" aria-label="${tekst} spillere på ${gruppenavn(i)}" ${flyttGrense(g, i, d, tall) && (d > 0 || n > 4) ? '' : 'disabled'}>${d > 0 ? '+' : '−'}</button>`;
    return `<details class="gruppe" ${i ? '' : 'open'}><summary><i class="gruppefarge g${i}"></i><span class="vokser"><strong>${gruppenavn(i)}</strong><br><span class="dempet liten">${numre[i].length ? banetekst(numre[i]) : 'Ingen baner'}${v.length ? `, ${Math.max(...v)} til ${Math.min(...v)}` : ''}</span></span><span class="${n && n < 4 * x.baner ? 'varsel' : 'dempet'} liten">${n} ${n === 1 ? 'spiller' : 'spillere'}<br>${n < 4 * x.baner ? 'Fyller ikke banene' : vent ? `${vent} venter` : 'Ingen venter'}</span></summary>
      ${g.length > 1 ? `<div class="rad"><span class="vokser">Antall spillere</span>${steg(-1, 'Færre')}<span class="tall stegtall">${n}</span>${steg(1, 'Flere')}</div>` : ''}
      ${ider.map(id => `<button class="grupperad" data-gjor="grupperFlytt" data-id="${esc(id)}"><span class="vokser">${esc(navn(id))}</span><span class="dempet">${verdi(id)}</span><span class="lenketekst liten">Flytt</span></button>`).join('') || '<p class="dempet liten">Ingen på nivået.</p>'}</details>
      ${grense ? `<p class="grense">Nær grensen: ${esc(navn(grense.over))} (${tall.get(grense.over).tall}) og ${esc(navn(grense.under))} (${tall.get(grense.under).tall}). Vurder selv hvem som skal være hvor.</p>` : ''}`;
  }).join('')}
  <p class="dempet liten">Tallet er Allround fra Teknikk, uten Skinny Singles. Står det anslag, er det regnet ut fra ferdighetstestene. Med + og − flyttes den som er nærmest grensen. Er det flere enn fire per bane, bytter de på å hvile.</p>
  ${i_gang ? '' : '<button class="knapp" data-gjor="grupperForslag">Foreslå på nytt</button>'}<a class="knapp" href="#baner">Endre baner per nivå</a>
  <div class="bunn festet">${nei ? `<p class="varsel liten midt">${nei}</p>` : ''}${i_gang ? `<button class="knapp hoved" data-gjor="grupperLagre" ${endringer ? '' : 'disabled'}>Lagre</button>`
    : `<button class="knapp hoved" data-gjor="grupperStart" ${nei ? 'disabled' : ''}>Start Nivå Americano</button>${endringer ? '<button class="knapp" data-gjor="grupperLagre">Lagre uten å starte</button>' : ''}`}</div>`;
}

/** Påmeldte som ikke har gruppe, til Styr treningen. Tom når alle har det. */
export function gruppevarsel() {
  const { okt } = tilstand;
  if (!okt.delt || !okt.grupper?.length) return '';
  const uten = utenGruppe(okt.grupper, pameldte()), spilt = okt.sosial?.status === 'spiller';
  const smaa = spilt ? okt.grupper.map((g, i) => [i, pameldte().filter(p => g.spillere.includes(p.id)).length]).filter(([, n]) => n && n < 4) : [];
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
  const spilte = new Set(runderI('sosial').flatMap(alle)), med = new Set(pameldte().map(p => p.id));
  return medStyrke(utkast.grupper.map(g => ({ ...g, spillere: g.spillere.filter(id => med.has(id) || spilte.has(id)) })), tallene());
}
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
  grupperForslag: async () => {
    const ider = pameldte().map(p => p.id);
    await hentSnitt(ider);
    if (feil) return;
    Object.assign(utkast, { grupper: foresla(utkast.grupper, ider), rort: false });
    toast('Nivåene er satt opp på nytt');
    tilstand.tegn();
  },
  grupperLagre: async el => {
    if (!await lagre(el, () => data.lagreOkt(tilstand.okt.id, { grupper: rensede() }))) return;
    toast('Nivåene er lagret');
    location.hash = tilstand.okt.sosial ? '#styr/sosial' : '#styr';
  },
  grupperStart: el => lagre(el, async () => {
    const { okt } = tilstand, g = rensede(), nei = hindring('sosial', g), runde = nei ? null : trekk('sosial', g);
    if (!runde) throw brukerfeil(nei ?? 'Runden kunne ikke settes opp. Sjekk nivåene.');
    krevAlene();
    await data.startSone(okt.id, runde, { ...laasBaner(okt), grupper: g });
    toast(`${NAVN.sosial} er i gang`);
    location.hash = '#styr/sosial';
  }),
};
