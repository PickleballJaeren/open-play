// Admin: alle kampene som pågår, på én side. Trykk på en kamp for å føre eller rette den, og kom tilbake hit av seg selv.
import { esc, topp, ikon } from './ui.js';
import { tilstand } from './tilstand.js';
import { kortenavn } from './navn.js';
import { navn, og } from './skjerm-pamelding.js';
import { poenglenke } from './skjerm-bane.js';
import { NAVN, runderI, sekunder, nedtelling, hindring, stopp } from './neste-runde.js';
import { alle, res, resultattekst } from './runde.js';
import { banerI } from './nivaspill.js';
import { sisteBall, teller, fasestrek } from './skjerm-dynamisk.js';
import { gruppeAv, gruppenavn } from './nivagrupper.js';

/** Aktivitetene som har kamper å føre nå. */
export const medKamper = () => ['niva', 'sosial'].filter(s => tilstand.okt?.[s]?.status === 'spiller' && runderI(s).length);

let sist = null;         // { id, lagret }: kampen admin var inne på sist, så han kommer tilbake til samme sted
const valgt = new Map(); // banene admin selv har åpnet eller lukket: { 'niva-3/2': true }
export function husk(id, lagret = false) { sist = { id, lagret }; }
addEventListener('hashchange', e => { if (!/^#(kamper|poeng)\b/.test(new URL(e.newURL).hash)) { sist = null; valgt.clear(); } });

const idTil = (r, k) => poenglenke(r, k).slice('#poeng/'.length);
/** Blar til kampen admin var inne på. Gir false når den ikke er på siden. */
export function visSist() {
  const el = sist && [...document.querySelectorAll('[data-kamp]')].find(x => x.dataset.kamp === sist.id);
  el?.scrollIntoView({ block: 'center' });
  return !!el;
}

function rad(r, k, kort, foran = '') {
  const x = res(r, k), id = idTil(r, k), par = ider => esc(og(ider.map(i => kort.get(navn(i)))));
  return `<a class="valg kamprad ${x ? 'fort' : ''} ${sist?.lagret && sist.id === id ? 'nyfort' : ''}" href="${poenglenke(r, k)}" data-kamp="${esc(id)}">${foran}<span class="vokser">${par(k.a)} <span class="dempet liten">mot</span> ${par(k.b)}${k.hviler ? `<br><span class="dempet liten">${esc(kort.get(navn(k.hviler)))} hviler</span>` : ''}</span>
    ${x ? `<span class="${x.strok ? 'liten' : 'tall'}">${resultattekst(x)}${teller(r, k) ? `<small>${teller(r, k)}</small>` : ''}</span>` : `<span class="lenketekst">Før</span>${ikon('videre')}`}</a>`;
}

/** Nivåspill: kampene under banen sin. Er alle på banen ført, står banen på én linje til admin åpner den. */
function niva(r, kort) {
  return banerI(r).map(b => {
    const n = b.kamper.filter(k => res(r, k)).length, ferdig = n === b.kamper.length, id = `${r.id}/${b.bane}`;
    const apen = !ferdig || (valgt.get(id) ?? (sist?.lagret && b.kamper.some(k => idTil(r, k) === sist.id)));
    const hode = ferdig ? `<button class="valg kampbane" data-gjor="kamperBane" data-id="${esc(id)}" data-steg="${apen ? 0 : 1}" aria-expanded="${apen ? 'true' : 'false'}"><strong class="vokser">Bane ${b.bane}</strong><span class="dempet liten">${apen ? 'Skjul' : b.kamper.map(k => resultattekst(res(r, k))).join(', ')}</span><span class="framgang liten">${b.ider.length ? 'Ferdig' : 'Stoppet'}</span></button>`
      : `<div class="rad"><h2 class="vokser nivatekst">Bane ${b.bane}</h2><span class="dempet liten">${n} av ${b.kamper.length} er ført</span></div>`;
    return `<section class="kamper">${hode}${apen ? b.kamper.map(k => rad(r, k, kort)).join('') : ''}</section>`;
  }).join('');
}
/** Americano: én kamp på hver bane, delt etter nivå når det er Nivå Americano. */
function americano(r, kort) {
  const { grupper, delt } = tilstand.okt, nr = delt ? [...new Set(r.kamper.map(k => gruppeAv(grupper, k.a[0])))].sort((a, b) => a - b) : [null];
  return nr.map(i => `<section class="kamper">${i === null ? '' : `<h2 class="sosialtekst">${i < 0 ? 'Uten nivå' : gruppenavn(i)}</h2>`}${r.kamper.filter(k => i === null || gruppeAv(grupper, k.a[0]) === i).map(k => rad(r, k, kort, `<span class="banenr" aria-label="Bane ${k.bane}">${k.bane}</span>`)).join('')}</section>`).join('');
}

function status(sone, r) {
  const n = r.kamper.filter(k => !res(r, k)).length;
  if (n) return `${sisteBall(r)}<p>${n === 1 ? 'Én kamp' : `${n} kamper`} mangler resultat. Trykk på en kamp for å føre eller rette den.</p>`;
  if (sekunder(sone) !== null) return `<section class="plakat ${sone}"><strong>Alle kampene er ført. Runde ${r.nr + 1} om</strong><span class="plakattittel">${nedtelling(sone)} sek</span></section>`;
  if (stopp(sone) === 'finale') return '<p class="kort">Alle kampene er ført. Finalerundene venter på deg.</p><a class="knapp hoved" href="#finalen">Se banene og start finalerundene</a>';
  return `<p class="kort">${stopp(sone) === 'slutt' ? 'Det var siste runde. Avslutt aktiviteten under Rediger når dere er klare.' : esc(hindring(sone) ?? 'Runden er ferdig.')}</p><a class="knapp" href="#styr/${sone}">Rediger</a>`;
}

export function kamper() {
  const { admin, okt, runder, spillere, pameldte } = tilstand, soner = medKamper();
  if (!admin) return `${topp('Før poeng', 'Bare for admin')}<p>Lås opp admin på forsiden for å se denne siden.</p>`;
  if (okt === undefined || (okt && !(runder && spillere && pameldte))) return `${topp('Før poeng', '', '#styr')}<p class="laster">Henter …</p>`;
  if (!soner.length) return `${topp('Før poeng', '', '#styr')}<p>Det pågår ingen kamper nå.</p><a class="knapp" href="#styr">Styr treningen</a>`;
  const flere = soner.length > 1, tittel = s => `${NAVN[s]}, runde ${runderI(s).at(-1).nr}`;
  // Navnene kortes ned for hele siden, så to med samme fornavn alltid kan skilles.
  const kort = kortenavn(soner.flatMap(s => { const r = runderI(s).at(-1); return [...alle(r), ...r.kamper.flatMap(k => k.hviler ?? [])]; }).map(navn));
  return `${topp('Før poeng', flere ? soner.map(s => NAVN[s]).join(' og ') : tittel(soner[0]), '#styr')}
  ${soner.map(s => {
    const r = runderI(s).at(-1);
    return `${flere ? `<h2 class="${s}tekst">${tittel(s)}</h2>` : ''}${s === 'sosial' && okt.dynamisk ? fasestrek(r) : ''}${status(s, r)}${s === 'niva' ? niva(r, kort) : americano(r, kort)}
    ${r.hviler.length ? `<p class="dempet liten">${s === 'niva' ? 'Venter' : 'Hviler'}: ${esc(og(r.hviler.map(id => kort.get(navn(id)))))}</p>` : ''}
    ${r.nr > 1 ? `<a class="knapp" href="#${s === 'niva' ? 'nivaresultat' : 'stilling'}">Rett en tidligere runde${flere ? ` i ${NAVN[s]}` : ''}</a>` : ''}`;
  }).join('')}`;
}

export const kamperValg = {
  kamperBane: el => { valgt.set(el.dataset.id, el.dataset.steg === '1'); tilstand.tegn(); },
};
