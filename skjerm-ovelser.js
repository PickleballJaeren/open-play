// Øvelsesbanken: listen per kategori, øvelseskortene, og admins valg av øvelser for kvelden.
import { esc, topp, toast, ikon, lagre, brukerfeil } from './ui.js';
import { tilstand } from './tilstand.js';
import { data } from './data.js';
import { OVELSER, finn } from './pamelding.js';
import { drill, iKategori, medIKveld, valgbare, lagUtelatt, plass } from './ovelsesbank.js';
import { ovelsestegninger } from './ovelsestegning.js';
import { hentMeg } from './lager.js';
import { minTest } from './skjerm-tester.js';

// Tilbake går dit spilleren kom fra: banen, påmeldingen eller Min utvikling.
let fraKort = null, fraListe = null;
addEventListener('hashchange', e => {
  const gammel = new URL(e.oldURL).hash || '#hjem';
  if (!gammel.startsWith('#ovelse/')) fraKort = gammel;
  if (!/^#ovelser?(\/|$)/.test(gammel)) fraListe = gammel;
});

const rad = (x, nr) => `<a class="valg ovelsesrad" href="#ovelse/${x.id}">${nr ? `<span class="banenr teknikktekst">${nr}</span>` : ''}<span class="vokser"><strong>${x.navn}</strong><br><span class="dempet liten">${x.kort}</span></span>${ikon('videre')}</a>`;
const rader = (liste, medNr = liste.length > 1) => `<div class="stabel">${liste.map((x, i) => rad(x, medNr && i + 1)).join('')}</div>`;

/** Kveldens øvelser på banesiden til spilleren. */
export function kveldens(kategori) {
  const liste = medIKveld(tilstand.okt, kategori);
  if (!liste.length) return '';
  return `<section class="stabel"><h2>${liste.length > 1 ? 'Øvelsene i kveld' : 'Slik spiller dere'}</h2>${rader(liste)}
    ${liste.length > 1 ? `<p class="dempet liten">Trykk på en øvelse for å se tegning og regler. Alle på ${finn(OVELSER, kategori).navn} gjør den samme øvelsen samtidig.</p>` : ''}</section>`;
}

/** #ovelser viser alle kategoriene i treningen, #ovelser/dink viser én. */
export function ovelser(id) {
  const { okt } = tilstand, en = OVELSER.find(k => k.id === id), iTreningen = OVELSER.filter(k => okt?.soner?.includes('teknikk') && okt.ovelser.includes(k.id));
  const kategorier = en ? [en] : iTreningen.length ? iTreningen : OVELSER;
  const innhold = k => {
    const kveld = iTreningen.includes(k) ? medIKveld(okt, k.id) : iKategori(k.id), resten = iKategori(k.id).filter(x => !kveld.includes(x));
    return `<section class="stabel">${en ? '' : `<h2 class="teknikktekst">${k.navn}</h2>`}${resten.length && en ? '<h2>I denne treningen</h2>' : ''}${rader(kveld)}
      ${resten.length && en ? `<h2>Andre øvelser</h2>${rader(resten, false)}` : ''}</section>`;
  };
  return `${topp(en ? en.navn : 'Øvelser i Teknikk', 'Tegning og regler', fraListe ?? '#hjem')}${kategorier.map(innhold).join('')}`;
}

/** #egentrening: alle øvelsene for alle, uten påmelding. Det spilleren bør øve på etter testene, står øverst. */
export function egentrening() {
  const meg = tilstand.spillere?.some(s => s.id === hentMeg()), anbefalt = meg ? OVELSER.filter(k => minTest(k.id)?.anbefalt) : [];
  const gruppe = k => `<section class="stabel"><h2 class="teknikktekst">${k.navn}</h2>${rader(iKategori(k.id), false)}</section>`;
  const resten = OVELSER.filter(k => !anbefalt.includes(k));
  return `${topp('Øvelser', 'Tegning og regler')}<p>Øvelser for to, til egentrening når det passer for dere.</p>
  ${anbefalt.length ? `<section class="kort varselkort"><h3>Anbefalt for deg</h3><p class="liten">Etter ferdighetstestene dine bør du øve mest på ${anbefalt.map(k => k.navn).join(' og ')}.</p></section>${anbefalt.map(gruppe).join('')}<h2 class="skille">Alle de andre</h2>` : ''}
  ${resten.map(gruppe).join('')}`;
}

export function ovelse(id) {
  const x = drill(id);
  if (!x) return ovelser();
  const { nr, antall, neste } = plass(id, fraKort === '#egentrening' ? null : tilstand.okt), til = fraKort ?? `#ovelser/${x.kategori}`;
  return `${topp(x.navn, antall > 1 ? `${finn(OVELSER, x.kategori).navn}, øvelse ${nr} av ${antall}` : x.kategori === 'singles' ? 'Kamp på halv bane' : finn(OVELSER, x.kategori).navn, til)}
  ${ovelsestegninger[id]()}
  <ol class="kort regler">${x.steg.map(s => `<li>${s}</li>`).join('')}</ol>
  <section class="vinnkort"><h3>Slik vinner du</h3><p>${x.vinn}</p></section>
  ${x.tips ? `<section class="kort"><h3>Tips</h3><p>${x.tips}</p></section>` : ''}
  <div class="bunn">${neste ? `<a class="knapp hoved" href="#ovelse/${neste.id}">Neste øvelse</a>` : ''}<a class="knapp ${neste ? '' : 'hoved'}" href="${esc(til)}">${til === '#teknikkbane' ? 'Tilbake til banen' : 'Tilbake'}</a></div>`;
}

// ---------- Admin ----------
/** Lenken på styringssiden. Del 2 har sine egne øvelser. */
export function ovelseslenke(okt, del = '') {
  const alle = valgbare(okt).flatMap(k => iKategori(k.id)), n = valgbare(okt).flatMap(k => medIKveld(okt, k.id)).length;
  return alle.length ? `<a class="valg" href="#velgovelser${del ? `/${del}` : ''}"><span class="vokser"><strong>${del ? `Øvelser i Teknikk, del ${del}` : 'Velg øvelser'}</strong><br><span class="dempet liten">${n === alle.length ? `Alle ${n} er med` : `${n} av ${alle.length} er med`}</span></span>${ikon('videre')}</a>` : '';
}

let utkast = null;
export function velgovelser(del, ny) {
  const { admin, okt, okt2 } = tilstand, o = del === '2' ? okt2 : okt;
  if (!admin) return `${topp('Øvelsene i kveld', 'Bare for admin')}<p>Lås opp admin på forsiden for å se denne siden.</p>`;
  if (okt === undefined) return `${topp('Øvelsene i kveld', '')}<p class="laster">Henter …</p>`;
  if (!o || !o.soner.includes('teknikk') || !valgbare(o).length) return `${topp('Øvelsene i kveld', '', '#styr')}<p>Det er ingen øvelser å velge mellom i denne treningen.</p>`;
  const kategorier = valgbare(o);
  if (ny || utkast?.okt !== o.id) utkast = { okt: o.id, valgte: kategorier.flatMap(k => medIKveld(o, k.id)).map(x => x.id) };
  const { valgte } = utkast;
  return `${topp('Øvelsene i kveld', del === '2' ? 'Teknikk, del 2' : 'Teknikk', o.teknikk?.status === 'spiller' ? '#styr/teknikk' : '#styr')}
  <p>På banen ser spillerne bare øvelsene du krysser av, i denne rekkefølgen.</p>
  ${kategorier.map(k => {
    const liste = iKategori(k.id);
    return `<section class="kort"><div class="rad"><h2 class="vokser teknikktekst">${k.navn}</h2><span class="dempet liten">${liste.filter(x => valgte.includes(x.id)).length} av ${liste.length}</span></div>
      ${liste.map(x => `<label class="kryss"><input type="checkbox" data-gjor="velgOvelse" data-id="${x.id}" ${valgte.includes(x.id) ? 'checked' : ''}>${x.navn}</label>`).join('')}</section>`;
  }).join('')}
  <div class="bunn"><button class="knapp hoved" data-gjor="lagreOvelser" data-id="${del === '2' ? 2 : 1}">Lagre</button></div>`;
}

export const ovelserValg = {
  velgOvelse: el => {
    const { id } = el.dataset;
    utkast.valgte = el.checked ? [...utkast.valgte, id] : utkast.valgte.filter(x => x !== id);
    tilstand.tegn();
  },
  lagreOvelser: async el => {
    const o = el.dataset.id === '2' ? tilstand.okt2 : tilstand.okt;
    const gikk = await lagre(el, async () => {
      const { feil, utelatt } = lagUtelatt(o, utkast.valgte);
      if (feil) throw brukerfeil(feil);
      await data.lagreOkt(o.id, { utelatt });
    });
    if (!gikk) return;
    toast('Øvelsene er lagret');
    location.hash = o.teknikk?.status === 'spiller' ? '#styr/teknikk' : '#styr';
  },
};
