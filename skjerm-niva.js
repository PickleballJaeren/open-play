// Nivåspill for spilleren: min bane, alle banene, kveldens resultat og ratinglisten.
import { esc, topp } from './ui.js';
import { tilstand } from './tilstand.js';
import { hentMeg } from './lager.js';
import { navn } from './skjerm-pamelding.js';
import { lag, poenglenke } from './skjerm-bane.js';
import { sekunder, nedtelling, runderI, trekk, rating as naaRating } from './neste-runde.js';
import { erFerdig, res, resultattekst } from './runde.js';
import { banerI, rangering, flytting, ratingTil } from './nivaspill.js';

function tomt(tittel) {
  const { okt, runder, spillere, pameldte } = tilstand;
  if (okt === undefined || (okt && !(runder && spillere && pameldte))) return `${topp(tittel, '')}<p class="laster">Henter …</p>`;
  return okt?.niva && runder.niva.length ? null : `${topp(tittel, '')}<p>Nivåspill har ikke startet.</p><a class="knapp" href="#hjem">Til forsiden</a>`;
}
const pluss = n => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

function kamprader(r, bane) {
  const kan = tilstand.okt.niva.status === 'spiller', neste = bane.kamper.find(k => !res(r, k));
  return `<ul class="liste">${bane.kamper.map(k => {
    const x = res(r, k), meg = hentMeg();
    const inne = `<span class="vokser">${lag(k.a)}<br><span class="dempet">mot</span> ${lag(k.b)}${k.hviler ? `<br><span class="dempet liten">${k.hviler === meg ? 'Du' : esc(navn(k.hviler))} hviler</span>` : ''}</span>
      <span class="${x && !x.strok ? 'tall' : k === neste ? 'lenketekst liten' : 'dempet liten'}">${x ? resultattekst(x) : k === neste ? 'Spilles nå' : `Kamp ${k.nr}`}</span>`;
    return `<li>${kan ? `<a class="valg ${k === neste ? 'spilles' : ''}" href="${poenglenke(r, k)}" aria-label="Kamp ${k.nr}, ${x ? 'rett' : 'før'} poeng">${inne}</a>` : `<div class="valg">${inne}</div>`}</li>`;
  }).join('')}</ul>`;
}

/** Alle banene i en runde. Baner som ikke er ferdige, står åpne. */
export function nivabaner(r, apne = true) {
  return banerI(r).map(b => {
    const n = b.kamper.filter(k => res(r, k)).length, ferdig = n === b.kamper.length;
    return `<details ${apne && !ferdig ? 'open' : ''}><summary><span class="vokser">Bane ${b.bane}</span><span class="dempet liten">${ferdig ? 'Ferdig' : `${n} av ${b.kamper.length} kamper`}</span></summary>${kamprader(r, b)}</details>`;
  }).join('') + (r.hviler.length ? `<p class="dempet liten">Venter: ${lag(r.hviler)}</p>` : '');
}

/** Rekkefølgen på banen, med hvor hver spiller går når runden er ferdig. */
function plassliste(r, bane, flytt) {
  const meg = hentMeg();
  return `<ol class="stilling">${rangering(r, bane, naaRating).map((x, i) => {
    const f = flytt?.[x.id];
    const hvor = !f ? '' : f.vei === 'opp' ? `<span class="merke opp">Opp til bane ${f.til}</span>` : f.vei === 'ned' ? `<span class="merke ned">Ned til bane ${f.til}</span>` : f.vei === 'venter' ? '<span class="merke ned">Venter</span>' : '<span class="merke">Blir</span>';
    return `<li><span class="tall dempet">${i + 1}</span><span class="vokser"><span class="${x.id === meg ? 'meg' : ''}">${esc(navn(x.id))}</span><br><span class="dempet liten">${x.seire} ${x.seire === 1 ? 'seier' : 'seire'}, ${pluss(x.diff)}</span></span>${hvor}</li>`;
  }).join('')}</ol>`;
}

export function nivabane() {
  const nei = tomt('Min bane');
  if (nei) return nei;
  const { okt, pameldte } = tilstand;
  if (okt.niva.status === 'ferdig') return nivaresultat();
  const id = hentMeg(), r = runderI('niva').at(-1), b = banerI(r).find(x => x.ider.includes(id)), ferdig = erFerdig(r);
  const under = `Runde ${r.nr} · Nivåspill`, teller = sekunder('niva') !== null, neste = ferdig && teller ? trekk('niva') : null;
  const flytt = neste && flytting(r, neste), min = flytt?.[id];
  const alle = '<div class="bunn"><a class="knapp" href="#nivaresultat">Alle banene</a></div>';
  const plakat = min && `<section class="plakat niva"><strong>Runde ${r.nr + 1} om ${nedtelling('niva')} sek</strong><span class="plakatstor">${min.til ? `Bane ${min.til}` : 'Du venter'}</span></section>`;
  const vent = ferdig && !teller ? `<p class="kort">${okt.niva.siste ? 'Det var siste runde. Resultat og rating kommer når admin avslutter.' : 'Runden er ferdig. Vent på admin.'}</p>` : '';
  if (!b) {
    const venter = r.hviler.includes(id), med = pameldte.some(p => p.id === id && p.sone === 'niva');
    return `${topp(venter ? 'Du venter' : 'Nivåspill', under)}
    ${plakat || `<section class="plakat niva"><strong>${venter || med ? `Du er med${venter ? ' igjen' : ''} fra runde ${r.nr + 1}` : 'Du er ikke med i Nivåspill'}</strong><span>${venter ? 'Det er flere spillere enn plasser. De nederste venter én runde, og kommer inn igjen på den nederste banen.' : med ? 'Du starter på den nederste banen.' : 'Snakk med admin hvis du vil være med.'}</span></section>`}
    ${vent}${nivabaner(r)}${alle}`;
  }
  const spilt = b.kamper.filter(k => res(r, k)).length, naa = b.kamper.find(k => !res(r, k));
  if (naa) {
    return `${topp(`Bane ${b.bane}`, under)}
    <section class="plakat niva"><strong>Alle spiller med alle</strong><span class="plakattittel">Kamp ${naa.nr} av ${b.kamper.length}</span>
      <span>${r.format === 'best3' ? 'Best av 3 game til 11.' : `Spill til dere har ${naa.poeng} poeng til sammen.`}${naa.hviler ? ` ${naa.hviler === id ? 'Du' : esc(navn(naa.hviler))} hviler denne kampen.` : ''}</span></section>
    ${kamprader(r, b)}
    <p class="dempet liten">Etter ${b.kamper.length} kamper rangeres dere etter seire, så poengforskjell.</p>
    <div class="bunn"><a class="knapp hoved" href="${poenglenke(r, naa)}">Registrer kamp ${naa.nr}</a><a class="knapp" href="#nivaresultat">Alle banene</a></div>`;
  }
  const venterPa = banerI(r).filter(x => x.kamper.some(k => !res(r, k))).map(x => x.bane);
  return `${topp(min ? { opp: 'Du rykker opp', ned: 'Du rykker ned', blir: 'Du blir', venter: 'Du venter' }[min.vei] : `Bane ${b.bane}`, `Bane ${b.bane}, runde ${r.nr} er ferdig`)}
  ${plakat || ''}${vent}
  ${ferdig ? '' : `<p class="kort">Banen din er ferdig. Venter på bane ${venterPa.join(' og ')}. Neste runde kommer av seg selv.</p>`}
  ${plassliste(r, b, flytt)}
  <details><summary>Rett poengene fra runde ${r.nr}</summary>${kamprader(r, b)}</details>${alle}`;
}

export function nivaresultat() {
  const nei = tomt('Nivåspill');
  if (nei) return nei;
  const { okt, admin } = tilstand, runder = runderI('niva'), r = runder.at(-1), meg = hentMeg(), slutt = okt.niva.resultat;
  const tidligere = [...(okt.niva.status === 'ferdig' ? runder : runder.slice(0, -1))].reverse();
  return `${okt.niva.status === 'ferdig' && slutt
    ? `${topp('Kveldens resultat', `Nivåspill, ${runder.length} ${runder.length === 1 ? 'runde' : 'runder'}`)}
      <div class="rad dempet liten"><span class="vokser">Plassering etter siste bane</span><span>Ny rating</span></div>
      <ol class="stilling">${slutt.map(x => `<li class="${x.id === meg ? 'meg' : ''}"><span class="tall dempet">${x.plass}</span><span class="vokser">${esc(navn(x.id))}</span><span class="tall">${x.til}</span><span class="tall endring ${x.til > x.fra ? 'opp' : x.til < x.fra ? 'ned' : 'dempet'}">${pluss(x.til - x.fra)}</span></li>`).join('')}</ol>
      <a class="knapp hoved" href="#rating">Se ratinglisten</a>`
    : `${topp('Nivåspill', `Runde ${r.nr}`)}${nivabaner(r)}`}
  ${tidligere.map(x => `<h2>Runde ${x.nr}</h2>${nivabaner(x, false)}`).join('')}
  ${admin ? '<div class="bunn"><a class="knapp" href="#styr/niva">Styr treningen</a></div>' : ''}`;
}

export function rating() {
  const { spillere } = tilstand, meg = hentMeg();
  if (!spillere) return `${topp('Ratingliste', 'Nivåspill')}<p class="laster">Henter …</p>`;
  const liste = spillere.filter(s => s.rating !== undefined).sort((a, b) => b.rating - a.rating);
  const plass = s => liste.findIndex(x => x.rating === s.rating) + 1;
  return `${topp('Ratingliste', 'Nivåspill')}
  ${liste.length ? `<ol class="stilling">${liste.map(s => `<li class="${s.id === meg ? 'meg' : ''}"><span class="tall dempet">${plass(s)}</span><span class="vokser">${esc(s.navn)}</span><span class="tall">${ratingTil(s)}</span></li>`).join('')}</ol>` : '<p>Ingen har fått rating ennå.</p>'}
  <p class="dempet liten">Alle starter på 1000 hvis ikke admin har satt et annet startnivå. Du kommer på listen etter første kveld med Nivåspill.</p>`;
}
