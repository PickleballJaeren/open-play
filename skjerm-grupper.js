// Admin: gruppene i Nivå Americano. Appen foreslår etter snittet av ferdighetstestene, og admin flytter og plasserer resten.
import { esc, topp, toast, dialog, lagre, brukerfeil, feiltekst } from './ui.js';
import { tilstand } from './tilstand.js';
import { data } from './data.js';
import { banenumre, banetekst } from './pamelding.js';
import { laasBaner } from './autobaner.js';
import { navn, og } from './skjerm-pamelding.js';
import { NAVN, runderI, trekk, hindring } from './neste-runde.js';
import { alle } from './runde.js';
import { vis } from './tester.js';
import { gruppenavn, gruppeAv, utenGruppe, storrelser, testsnitt, foreslaGrupper, flyttTil, gruppebaner, MINST_TESTER } from './nivagrupper.js';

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
let utkast = null;   // { okt, fra, satt, grupper }. fra og satt er det som er lagret, med og uten banene
const foresla = (grupper, ider) => foreslaGrupper(ider, id => snitt.get(id)?.snitt ?? null, grupper.map(g => g.baner)).map((spillere, i) => ({ baner: grupper[i].baner, spillere }));

function klargjor(ny) {
  const { okt } = tilstand, ider = pameldte().map(p => p.id), fra = JSON.stringify(okt.grupper ?? []), lagret = JSON.stringify(okt.grupper.map(g => g.spillere));
  const mangler = ider.filter(id => !snitt.has(id));
  if (mangler.length && !feil) hentSnitt(mangler);
  // Har noen andre lagret gruppene i mellomtiden, begynner vi på nytt med dem.
  if (!ny && utkast?.okt === okt.id && utkast.satt === lagret) {
    // Er bare antall baner endret, beholder vi det admin har flyttet på.
    if (utkast.fra !== fra) Object.assign(utkast, { fra, grupper: utkast.grupper.map((g, i) => ({ ...g, baner: okt.grupper[i].baner })) });
    return true;
  }
  const satt = okt.grupper.some(g => g.spillere.length);
  if (!satt && mangler.length && !feil) return false;
  utkast = { okt: okt.id, fra, satt: lagret, grupper: satt ? okt.grupper : foresla(okt.grupper, ider) };
  return true;
}
const endret = () => JSON.stringify(utkast.grupper) !== utkast.fra;

export function grupper(_, ny) {
  const { admin, okt, spillere, runder } = tilstand, tilbake = okt?.sosial ? '#styr/sosial' : '#baner', side = tekst => `${topp('Gruppene', 'Nivå Americano', '#styr')}<p>${tekst}</p>`;
  if (!admin) return `${topp('Gruppene', 'Bare for admin')}<p>Lås opp admin på forsiden for å se denne siden.</p>`;
  if (okt === null) return side('Ingen trening er åpnet.');
  if (!okt || !tilstand.pameldte || !spillere || !runder) return `${topp('Gruppene', '', '#styr')}<p class="laster">Henter …</p>`;
  if (!okt.delt) return side('Americano er ikke delt i nivåer i dag. Du kan endre det under Endre treningen.');
  if (okt.sosial?.status === 'ferdig') return side('Nivå Americano er avsluttet.');
  if (!okt.grupper?.length) return `${side('Velg først hvor mange baner hver gruppe skal ha.')}<a class="knapp hoved" href="#baner">Fordel baner</a>`;
  if (ny) feil = null;
  if (!klargjor(ny)) return `${topp('Gruppene', 'Nivå Americano', tilbake)}<p class="laster">Henter testene …</p>`;
  const med = pameldte(), g = utkast.grupper, uten = utenGruppe(g, med), i_gang = !!okt.sosial, numre = gruppebaner(banenumre(okt.fordeling).sosial, g), plass = storrelser(med.length, g.map(x => x.baner));
  const verdi = id => { const s = snitt.get(id); return !s ? '' : s.snitt === null ? (s.antall ? '1 test' : 'Ingen tester') : vis(s.snitt); };
  const her = i => med.filter(p => g[i].spillere.includes(p.id)).map(p => p.id).sort((a, b) => (snitt.get(b)?.snitt ?? -1) - (snitt.get(a)?.snitt ?? -1));
  const nei = hindring('sosial', g), endringer = endret();
  return `${topp('Gruppene', i_gang ? 'Endringer gjelder fra neste runde' : 'Bare admin ser denne siden', tilbake)}
  ${feil ? `<div class="kort stabel"><p class="varsel">Testene ble ikke hentet: ${esc(feil)}</p><button class="knapp" data-gjor="grupperHent">Prøv igjen</button></div>` : ''}
  ${uten.length ? `<section class="kort varselkort stabel"><div><h3>Ikke plassert: ${uten.length}</h3><p class="liten">Appen plasserer dem som har tatt minst ${MINST_TESTER === 2 ? 'to' : MINST_TESTER} tester. Velg gruppe for resten.</p></div>
    ${uten.map(id => `<div class="rad"><span class="vokser">${esc(navn(id))}<br><span class="dempet liten">${verdi(id)}</span></span>${g.map((_, i) => `<button class="steg" data-gjor="grupperSett" data-id="${esc(id)}" data-steg="${i}" aria-label="${esc(navn(id))} til ${gruppenavn(i)}">${i + 1}</button>`).join('')}</div>`).join('')}</section>` : ''}
  ${g.map((x, i) => {
    const ider = her(i), tall = ider.map(id => snitt.get(id)?.snitt).filter(v => v != null);
    return `<details class="gruppe" ${i ? '' : 'open'}><summary><i class="gruppefarge g${i}"></i><span class="vokser"><strong>${gruppenavn(i)}</strong><br><span class="dempet liten">${numre[i].length ? banetekst(numre[i]) : 'Ingen baner'}${tall.length ? `, snitt ${vis(Math.min(...tall))} til ${vis(Math.max(...tall))}` : ''}</span></span><span class="${ider.length && ider.length < 4 ? 'varsel' : 'dempet'} liten">${ider.length} av ${plass[i]}</span></summary>
      ${ider.map(id => `<button class="grupperad" data-gjor="grupperFlytt" data-id="${esc(id)}"><span class="vokser">${esc(navn(id))}</span><span class="dempet">${verdi(id)}</span><span class="lenketekst liten">Flytt</span></button>`).join('') || '<p class="dempet liten">Ingen i gruppen.</p>'}</details>`;
  }).join('')}
  <p class="dempet liten">Tallet er snittet av testene spilleren har tatt. Har en gruppe flere enn fire per bane, bytter de på å hvile.</p>
  ${i_gang ? '' : '<button class="knapp" data-gjor="grupperForslag">Foreslå på nytt</button>'}
  <div class="bunn festet">${nei ? `<p class="varsel liten midt">${nei}</p>` : ''}${i_gang ? `<button class="knapp hoved" data-gjor="grupperLagre" ${endringer ? '' : 'disabled'}>Lagre</button>`
    : `<button class="knapp hoved" data-gjor="grupperStart" ${nei ? 'disabled' : ''}>Start Nivå Americano</button>${endringer ? '<button class="knapp" data-gjor="grupperLagre">Lagre uten å starte</button>' : ''}`}</div>`;
}

/** Påmeldte som ikke har gruppe, til Styr treningen. Tom når alle har det. */
export function gruppevarsel() {
  const { okt } = tilstand;
  if (!okt.delt || !okt.grupper?.length) return '';
  const uten = utenGruppe(okt.grupper, pameldte()), spilt = okt.sosial?.status === 'spiller';
  const smaa = spilt ? okt.grupper.map((g, i) => [i, pameldte().filter(p => g.spillere.includes(p.id)).length]).filter(([, n]) => n && n < 4) : [];
  return `${spilt && uten.length ? `<p class="varsel">Ikke i noen gruppe: ${esc(og(uten.map(navn)))}. De er ikke med før du plasserer dem.</p>` : ''}${smaa.map(([i, n]) => `<p class="varsel">${gruppenavn(i)} har bare ${n} igjen, og hviler til du flytter noen dit.</p>`).join('')}`;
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
  return utkast.grupper.map(g => ({ ...g, spillere: g.spillere.filter(id => med.has(id) || spilte.has(id)) }));
}
const sett = (id, i) => { utkast.grupper = flyttTil(utkast.grupper, id, i); tilstand.tegn(); };

export const grupperValg = {
  grupperHent: () => { feil = null; hentSnitt(pameldte().map(p => p.id)); tilstand.tegn(); },
  grupperSett: el => sett(el.dataset.id, Number(el.dataset.steg)),
  grupperFlytt: el => {
    const { id } = el.dataset, naa = gruppeAv(utkast.grupper, id);
    const form = dialog(`<h2>${esc(navn(id))}</h2><p>Er i ${gruppenavn(naa)} nå. Hvor skal ${esc(navn(id).split(' ')[0])} være?</p>
      ${utkast.grupper.map((_, i) => (i === naa ? '' : `<button class="knapp" type="button" data-til="${i}">Flytt til ${gruppenavn(i)}</button>`)).join('')}`, () => {});
    form.querySelectorAll('[data-til]').forEach(k => { k.onclick = () => { document.getElementById('dialog').close(); sett(id, Number(k.dataset.til)); }; });
  },
  grupperForslag: async () => {
    const ider = pameldte().map(p => p.id);
    await hentSnitt(ider);
    if (feil) return;
    utkast.grupper = foresla(utkast.grupper, ider);
    toast('Gruppene er satt opp på nytt');
    tilstand.tegn();
  },
  grupperLagre: async el => {
    if (!await lagre(el, () => data.lagreOkt(tilstand.okt.id, { grupper: rensede() }))) return;
    toast('Gruppene er lagret');
    location.hash = tilstand.okt.sosial ? '#styr/sosial' : '#styr';
  },
  grupperStart: el => lagre(el, async () => {
    const { okt } = tilstand, g = rensede(), nei = hindring('sosial', g), runde = nei ? null : trekk('sosial', g);
    if (!runde) throw brukerfeil(nei ?? 'Runden kunne ikke settes opp. Sjekk gruppene.');
    await data.startSone(okt.id, runde, { ...laasBaner(okt), grupper: g });
    toast(`${NAVN.sosial} er i gang`);
    location.hash = '#styr/sosial';
  }),
};
