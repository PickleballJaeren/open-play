// Livetabellen: slik det står akkurat nå i Nivåspill og Americano. Alt regnes ut fra rundene telefonen alt har, så den leser ingenting ekstra.
import { esc, topp, ikon } from './ui.js';
import { tilstand } from './tilstand.js';
import { hentMeg } from './lager.js';
import { navn } from './skjerm-pamelding.js';
import { NAVN, runderI, sekunder, trekk, rating, stopp } from './neste-runde.js';
import { erFerdig, nokkel, res } from './runde.js';
import { numreI } from './autobaner.js';
import { baneneNaa, rangering, flytting } from './nivaspill.js';
import { fasestrek, FINALE_SNART } from './skjerm-dynamisk.js';
import { dynamiskTabell, iFinalen, forFinalen, rundetekst, antallRunder } from './dynamisk.js';
import { stillinger } from './nivagrupper.js';

const pluss = n => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
const spilles = sone => tilstand.okt?.[sone]?.status === 'spiller' && runderI(sone).length > 0;

/** Banene i Nivåspill med rekkefølgen nå, og hvor hver spiller er på vei: { vei, til } eller null. */
export function nivaliste() {
  const { siste } = tilstand.okt.niva, r = runderI('niva').at(-1), baner = baneneNaa(r), numre = numreI(tilstand.okt).niva;
  // Er runden ferdig, vet vi hvor alle skal. Ellers går den beste opp og den siste ned.
  const neste = !siste && erFerdig(r) && sekunder('niva') !== null ? trekk('niva') : null, flytt = neste && flytting(r, neste);
  // Er en bane stoppet, får de andre nye numre i neste runde.
  const nr = i => numre[i] ?? baner[i].bane;
  return baner.map((b, i) => {
    const spilt = b.kamper.filter(k => res(r, k)).length, liste = rangering(r, b, rating);
    const vei = (x, plass) => (siste || !spilt ? null : flytt ? flytt[x.id] ?? null
      : plass === 0 && i > 0 ? { vei: 'opp', til: nr(i - 1) } : plass === liste.length - 1 && i < baner.length - 1 ? { vei: 'ned', til: nr(i + 1) } : { vei: 'blir', til: nr(i), nytt: nr(i) !== b.bane });
    return { bane: b.bane, spilt, antall: b.kamper.length, liste: liste.map((x, p) => ({ ...x, flytt: vei(x, p) })) };
  });
}
/** Forrige runde i Nivåspill slik den endte, og hvor hver spiller gikk. Tom i runde 1. */
export function forrigeliste() {
  const [r, naa] = runderI('niva').slice(-2);
  if (!naa || !r.kamper.some(k => res(r, k) && !res(r, k).strok)) return [];
  const flytt = flytting(r, naa);
  return baneneNaa(r).map(b => ({ bane: b.bane, spilt: b.kamper.length, antall: b.kamper.length, liste: rangering(r, b, rating).map(x => ({ ...x, flytt: flytt[x.id] ?? null })) }));
}
const merke = f => (!f ? '' : f.vei === 'opp' ? `<span class="merke opp">↑ Bane ${f.til}</span>` : f.vei === 'ned' ? `<span class="merke ned">↓ Bane ${f.til}</span>` : f.vei === 'venter' ? '<span class="merke ned">Venter</span>' : f.nytt ? `<span class="merke">Bane ${f.til}</span>` : '');

/** De som er satt opp i en kamp uten resultat i den siste runden i Americano. */
function mangler() {
  const r = runderI('sosial').at(-1);
  return new Set(r.kamper.filter(k => !r.resultat[nokkel(k)]).flatMap(k => [...k.a, ...k.b]));
}

// ---------- Knappen ----------
function ligger(sone) {
  const id = hentMeg();
  if (sone === 'niva') {
    const min = nivaliste().find(b => b.liste.some(x => x.id === id)), x = min?.liste.find(y => y.id === id);
    if (!min?.spilt) return null;
    return x.flytt ? { opp: 'Du ligger an til opprykk', ned: 'Du ligger an til nedrykk', blir: `Du ligger an til å bli på bane ${min.bane}`, venter: 'Du venter neste runde' }[x.flytt.vei]
      : `Du er nummer ${min.liste.indexOf(x) + 1} på bane ${min.bane}`;
  }
  const min = stillinger(runderI('sosial'), tilstand.okt).find(x => x.liste.some(y => y.id === id));
  if (!min?.liste.some(x => x.poeng)) return null;
  return `Du er nummer ${min.liste.find(x => x.id === id).plass} av ${min.liste.length}${min.navn && min.navn !== 'Uten nivå' ? ` på ${min.navn.toLowerCase()}` : ''}`;
}
/** Knappen til livetabellen. Tom når aktiviteten ikke er i gang. */
export const livelenke = (sone, medNavn) => (spilles(sone) ? `<a class="valg livelenke" href="#live/${sone}"><i aria-hidden="true"></i><span class="vokser"><strong>Livetabell${medNavn ? `, ${NAVN[sone]}` : ''}</strong><br><span class="dempet liten">${ligger(sone) ?? 'Se hvordan alle ligger an'}</span></span>${ikon('videre')}</a>` : '');

// ---------- Siden ----------
function niva() {
  const meg = hentMeg(), r = runderI('niva').at(-1), { siste } = tilstand.okt.niva;
  return `<p>${siste ? 'Dette er siste runde, så ingen rykker opp eller ned. Banen og plassen din avgjør resultatet.' : erFerdig(r) ? 'Runden er ferdig. Slik går det videre.' : 'Slik står det nå. Alt kan endre seg til siste kamp på banen har fått resultat.'}</p>
  ${nivaliste().map(b => `<section class="livebane"><div class="rad"><h2 class="vokser nivatekst">Bane ${b.bane}</h2><span class="dempet liten">${b.spilt === b.antall ? 'Ferdig' : b.spilt ? `${b.spilt} av ${b.antall} kamper` : 'Ingen kamper spilt'}</span></div>
    ${b.spilt ? '<p class="livehode dempet liten"><span class="livetall">Seire</span><span class="livetall diff">+/−</span></p>' : ''}
    <ol>${b.liste.map((x, i) => `<li class="${x.id === meg ? 'meg' : ''}"><span class="plass">${b.spilt ? i + 1 : '–'}</span><span class="vokser">${esc(navn(x.id))}</span>${merke(x.flytt)}${b.spilt ? `<span class="livetall">${x.seire}</span><span class="livetall diff">${pluss(x.diff)}</span>` : ''}</li>`).join('')}</ol></section>`).join('')}
  ${r.hviler.length ? `<p class="dempet">Venter: ${r.hviler.map(id => esc(navn(id))).join(', ')}</p>` : ''}
  <p class="dempet liten">+/− er ${r.format === 'best3' ? 'forskjellen i game' : 'poengforskjellen'}.${nivaliste().some(b => new Set(b.liste.map(x => x.kamper)).size > 1) ? ' Har noen spilt færre kamper enn de andre på banen, går rekkefølgen etter snittet per kamp.' : ''}</p>`;
}

let hele = false;   // Dynamisk Americano: viser tabellen for hele kvelden i stedet for finalen
/** Dynamisk Americano: hvor langt det er til ledelsen i finalen. */
function bakLedelsen(liste, meg, r) {
  const x = liste.find(y => y.id === meg), igjen = antallRunder(tilstand.okt.dynamisk) - r.nr;
  if (!x || !liste[0].poeng) return '';
  const bak = liste[0].poeng - x.poeng, i = liste.filter(y => y.poeng === liste[0].poeng).length;
  const tekst = bak ? `Du er ${bak} poeng bak ledelsen` : i > 1 ? 'Du er likt med ledelsen' : 'Du leder';
  return `<section class="kort"><strong>${tekst}</strong><p class="dempet liten">${igjen ? `${igjen === 1 ? 'Én runde' : `${igjen} runder`} igjen etter denne.` : erFerdig(r) ? 'Alle rundene er spilt.' : 'Dette er siste runde.'}</p></section>`;
}

function americano() {
  const meg = hentMeg(), runder = runderI('sosial'), r = runder.at(-1), uten = mangler(), hviler = new Set(erFerdig(r) ? [] : r.hviler);
  const dyn = tilstand.okt.dynamisk, finale = !!dyn && iFinalen(runder), alle = finale && hele ? [{ navn: null, liste: dynamiskTabell(runder, true) }] : stillinger(runder, tilstand.okt), min = alle.find(x => x.liste.some(y => y.id === meg));
  return `${dyn ? fasestrek(r) : ''}${finale ? `<div class="velger to undervalgt" role="group" aria-label="Hvilken tabell?"><button data-gjor="liveHele" data-id="0" aria-pressed="${!hele}">Finalen</button><button data-gjor="liveHele" data-id="1" aria-pressed="${hele}">Hele kvelden</button></div>` : ''}${alle.sort((a, b) => (b === min) - (a === min)).map(({ navn: gruppe, liste }) => `<section class="livebane">${gruppe ? `<h2 class="sosialtekst">${gruppe}</h2>` : ''}
    <ol>${liste.map(x => `<li class="${x.id === meg ? 'meg' : ''}"><span class="plass">${x.plass}</span><span class="vokser">${esc(navn(x.id))}</span>${uten.has(x.id) ? `<span class="merke">Mangler runde ${r.nr}</span>` : hviler.has(x.id) ? '<span class="merke">Hviler</span>' : ''}<span class="tall">${x.poeng}</span></li>`).join('')}</ol></section>`).join('')}
  ${finale ? `${hele ? '' : bakLedelsen(alle[0].liste, meg, r)}<p class="dempet liten">${hele ? 'Poengene fra hele kvelden avgjør bare når noen står likt i finalen.' : `Bare finalerundene teller. Alle startet på 0 i runde ${forFinalen(dyn) + 1}.`}</p>` : dyn ? `<p class="dempet liten">${stopp('sosial') === 'finale' ? FINALE_SNART : 'Alle starter på 0 i finalerundene. Poengene her avgjør bare hvis noen står likt til slutt.'}</p>` : ''}
  ${uten.size ? `<p class="dempet liten">«Mangler runde ${r.nr}» betyr at kampen ikke har fått resultat ennå. De får flere poeng.${hviler.size ? ' De som hviler, får hvilepoeng når runden er ferdig.' : ''}</p>` : ''}`;
}

export function live(id) {
  const sone = id === 'niva' ? 'niva' : 'sosial', { okt, runder, spillere, pameldte } = tilstand;
  if (okt === undefined || (okt && !(runder && spillere && pameldte))) return `${topp('Livetabell', '')}<p class="laster">Henter …</p>`;
  if (!spilles(sone)) {
    const ferdig = okt?.[sone]?.status === 'ferdig';
    return `${topp('Livetabell', okt ? NAVN[sone] : '')}<p>${ferdig ? 'Aktiviteten er avsluttet.' : 'Aktiviteten har ikke startet.'}</p><a class="knapp hoved" href="#${ferdig ? (sone === 'niva' ? 'nivaresultat' : 'stilling') : 'hjem'}">${ferdig ? 'Se resultatet' : 'Til forsiden'}</a>`;
  }
  const med = pameldte.some(p => p.id === hentMeg() && p.sone === sone);
  return `${topp('Livetabell', `${NAVN[sone]}, ${sone === 'sosial' && okt.dynamisk ? rundetekst(okt.dynamisk, runderI(sone).at(-1)).toLowerCase() : `runde ${runderI(sone).at(-1).nr}`}`, med ? (sone === 'niva' ? '#nivabane' : '#bane') : '#hjem')}
  ${sone === 'niva' ? niva() : americano()}
  <div class="bunn"><a class="knapp" href="#${sone === 'niva' ? 'nivaresultat' : 'stilling'}">Alle banene og tidligere runder</a></div>`;
}

export const liveValg = {
  liveHele: el => { hele = el.dataset.id === '1'; tilstand.tegn(); },
};
