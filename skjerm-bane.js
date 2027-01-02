// Spilleren i Sosial Americano: min bane og stillingen.
import { etterTabell } from './deler.js';
import { esc, topp } from './ui.js';
import { tilstand } from './tilstand.js';
import { hentMeg } from './lager.js';
import { banetekst } from './pamelding.js';
import { navn, og } from './skjerm-pamelding.js';
import { NAVN, sekunder, nedtelling, runderI, stopp } from './neste-runde.js';
import { erFerdig, minKamp, nokkel, resultattekst, kampsum } from './runde.js';
import { hvilepoeng } from './americano.js';
import { endringsvarsel } from './skjerm-underveis.js';
import { livelenke } from './skjerm-live.js';
import { fasestrek, sisteBall, teller as tellerSom, flestPoeng, FINALE_SNART } from './skjerm-dynamisk.js';
import { dynamiskTabell, iFinalen } from './dynamisk.js';
import { stillinger, gruppeAv, gruppenavn, visNiva } from './nivagrupper.js';

export const lag = ider => esc(og(ider.map(navn)));
export const poenglenke = (r, k) => `#poeng/${r.sone}-${r.nr}-${nokkel(k)}`;

/** Side med en melding når det ikke er noe å vise, ellers null. */
function tomt(tittel) {
  const { okt, runder } = tilstand;
  if (okt === undefined || (okt && !(runder && tilstand.spillere))) return `${topp(tittel, '')}<p class="laster">Henter …</p>`;
  return okt?.sosial && runder.sosial.length ? null : `${topp(tittel, '')}<p>${NAVN.sosial} har ikke startet.</p><a class="knapp" href="#hjem">Til forsiden</a>`;
}

/** Kampene i en runde, delt etter gruppe i Nivå Americano. Trykk for å føre eller rette. */
export function kampliste(r) {
  const { okt } = tilstand, kan = tilstand.admin || okt.sosial?.status === 'spiller';
  const liste = kamper => `<ul class="liste">${kamper.map(k => {
    const res = r.resultat[k.bane];
    const inne = `<span class="banenr">${k.bane}</span><span class="vokser">${lag(k.a)}<br><span class="dempet">mot</span> ${lag(k.b)}</span><span class="${res && !res.strok ? 'tall' : 'dempet liten'}">${res ? `${resultattekst(res)}${tellerSom(r, k) ? `<small>${tellerSom(r, k)}</small>` : ''}` : 'Ikke spilt'}</span>`;
    return `<li>${kan ? `<a class="valg" href="${poenglenke(r, k)}" aria-label="Bane ${k.bane}, ${res ? 'rett' : 'før'} poeng">${inne}</a>` : `<div class="valg">${inne}</div>`}</li>`;
  }).join('')}</ul>`;
  const nr = [...new Set(r.kamper.map(k => gruppeAv(okt.grupper, k.a[0])))].sort((a, b) => a - b);
  const delt = visNiva(okt) && nr.length > 1 ? nr.map(i => `<section class="stabel"><h3>${i < 0 ? 'Uten nivå' : gruppenavn(i)}</h3>${liste(r.kamper.filter(k => gruppeAv(okt.grupper, k.a[0]) === i))}</section>`).join('') : liste(r.kamper);
  return `${delt}${r.hviler.length ? `<p class="dempet liten">Hviler: ${lag(r.hviler)}</p>` : ''}`;
}

function tabell(liste) {
  const meg = hentMeg();
  return `<ol class="stilling">${liste.map(x => `<li class="${x.id === meg ? 'meg' : ''}"><span class="tall dempet">${x.plass}</span><span class="vokser">${esc(navn(x.id))}</span><span class="tall">${x.poeng}</span></li>`).join('')}</ol>`;
}

/** Stillingen spilleren er med i: gruppen sin i Nivå Americano, ellers alle. */
function minStilling(runder, id) {
  const alle = stillinger(runder, tilstand.okt);
  return alle.find(x => x.liste.some(y => y.id === id)) ?? (alle.length === 1 ? alle[0] : null);
}
const teller = r => (sekunder('sosial') === null ? '' : `<section class="plakat sosial"><strong>Runde ${r.nr + 1} om</strong><span class="plakattittel">${nedtelling('sosial')} sek</span></section>`);

export function bane() {
  const nei = tomt('Min bane');
  if (nei) return nei;
  const { okt } = tilstand, runder = runderI('sosial'), id = hentMeg(), r = runder.at(-1), k = minKamp(r, id);
  if (okt.sosial.status === 'ferdig') return stilling();
  const ferdig = erFerdig(r), res = k && r.resultat[k.bane], g = okt.delt ? gruppeAv(okt.grupper, id) : -1, under = `${g < 0 || !visNiva(okt) ? '' : `${gruppenavn(g)} · `}${okt.dynamisk ? '' : `Runde ${r.nr} · `}${NAVN.sosial}`, strek = okt.dynamisk ? fasestrek(r) : '', finale = stopp('sosial') === 'finale';
  const min = minStilling(runder, id), hvilken = min?.navn && min.navn !== 'Uten nivå' ? ` på ${min.navn.toLowerCase()}` : '';
  const slutt = ferdig ? `${teller(r)}${sekunder('sosial') === null ? `<p class="kort">${finale ? `${FINALE_SNART} Vent på admin.` : stopp('sosial') === 'slutt' ? 'Det var siste runde. Takk for i kveld!' : 'Runden er ferdig. Vent på admin.'}</p>` : ''}
    ${min ? `<h3>Stillingen${hvilken} etter runde ${r.nr}</h3>${tabell(min.liste)}` : ''}` : '';
  const stillinglenke = `<a class="knapp" href="#stilling">Alle banene og tidligere runder</a>`;
  if (!k) {
    const hviler = r.hviler.includes(id);
    return `${topp(hviler ? 'Du hviler' : NAVN.sosial, under)}
    ${strek}${livelenke('sosial')}${ferdig ? '' : `<section class="plakat sosial"><strong>${hviler ? `Du hviler i runde ${r.nr}` : 'Du er ikke med i denne runden'}</strong>
      <span>${hviler ? `Du får ${hvilepoeng(r)} poeng når runden er ferdig, og er med igjen snart.` : tilstand.pameldte?.some(p => p.id === id && p.sone === 'sosial') ? (okt.delt && g < 0 ? 'Du er påmeldt, men har ikke fått plass ennå. Snakk med admin.' : `Du er med fra runde ${r.nr + 1}.`) : 'Snakk med admin hvis du vil være med.'}</span></section>`}
    ${slutt || kampliste(r)}<div class="bunn">${stillinglenke}</div>`;
  }
  const [mitt, deres] = k.a.includes(id) ? [k.a, k.b] : [k.b, k.a];
  const venter = r.kamper.filter(x => !r.resultat[x.bane]).map(x => x.bane);
  const felt = x => `<span class="${x === id ? 'meg' : ''}">${esc(navn(x))}${x === id ? ' (deg)' : ''}</span>`;
  if (res) {
    return `${topp(`Bane ${k.bane}`, under)}
    ${strek}${livelenke('sosial')}${slutt || `<section class="plakat sosial"><strong>Kampen er ført</strong><span class="plakattittel">${resultattekst(res)}</span>${tellerSom(r, k) ? `<span>${tellerSom(r, k)}</span>` : ''}<span>${lag(k.a)} mot ${lag(k.b)}</span></section>
    <p class="midt">Venter på ${banetekst(venter).toLowerCase()}. ${stopp('sosial', true) === 'finale' ? 'Etterpå starter finalerundene.' : stopp('sosial', true) ? 'Dette er siste runde.' : 'Neste runde kommer av seg selv.'}</p>`}
    <div class="bunn"><a class="knapp" href="${poenglenke(r, k)}">Rett poengene fra runde ${r.nr}</a>${stillinglenke}</div>`;
  }
  return `${topp(`Bane ${k.bane}`, under)}
  ${strek}${sisteBall(r)}${endringsvarsel(r, [k], [...k.a, ...k.b], id)}${livelenke('sosial')}
  <div class="stabel"><p class="dempet liten midt">Motstandere</p>
    <div class="bane"><div>${deres.map(felt).join('')}</div><i></i><div>${mitt.map(felt).join('')}</div></div>
    <p class="dempet liten midt">Ditt lag</p></div>
  ${sisteBall(r) ? '' : `<p class="midt">Spill til dere har ${kampsum(r, k)} poeng til sammen. Én på banen fører for alle fire.</p>`}
  ${!okt.dynamisk ? '' : `<p class="dempet liten midt">${r.fase === 3 ? 'Bare finalerundene teller nå. Flest poeng vinner kvelden.' : `${r.fase === 1 ? 'Nå spiller dere på tvers av nivå.' : 'Banene settes etter nivå, ikke etter plassen på tabellen.'} Poengene teller ved likhet i finalen.`}</p>`}
  <div class="bunn"><a class="knapp hoved" href="${poenglenke(r, k)}">Før poeng</a>${stillinglenke}</div>
  ${okt.delt && min && r.nr > 1 ? `<section class="stabel"><h2>Stilling${hvilken}</h2>${tabell(min.liste)}</section>` : ''}`;
}

export function stilling() {
  const nei = tomt('Stillingen');
  if (nei) return nei;
  const { okt, admin } = tilstand, runder = runderI('sosial'), slutt = okt.sosial.status === 'ferdig', r = runder.at(-1), min = minStilling(runder, hentMeg());
  // Egen gruppe står først. Poengene kan bare sammenlignes innenfor en gruppe.
  const alle = stillinger(runder, okt).sort((a, b) => (b.navn === min?.navn) - (a.navn === min?.navn));
  const vinnere = min ?? (alle.length === 1 ? alle[0] : null), forst = vinnere?.liste.filter(x => x.plass === 1);
  const vis = [...runder].reverse(), finale = okt.dynamisk && iFinalen(runder), mest = okt.dynamisk ? flestPoeng(runder) : null;
  return `${topp(slutt ? 'Kveldens resultat' : 'Stillingen', `${NAVN.sosial}, ${slutt ? `${runder.length} ${runder.length === 1 ? 'runde' : 'runder'}` : `runde ${r.nr}`}`)}
  ${slutt && vinnere ? `<section class="plakat sosial"><strong>${finale || okt.felles ? (forst.length > 1 ? 'Vinnere' : 'Vinner') : 'Flest poeng'}${vinnere.navn ? ` på ${vinnere.navn.toLowerCase()}` : ''}</strong><span class="plakattittel">${lag(forst.map(x => x.id))}</span><span>${forst[0].poeng} poeng${finale ? ' i finalerundene' : ''}${forst.length > 1 ? ' hver' : ''}</span></section>` : ''}
  ${etterTabell(tilstand.okt2) ? `<p class="kort">Tabellen avgjør ${tilstand.okt2.felles ? 'hvem du møter' : 'hvilket nivå du spiller på'} i del 2.</p>` : ''}
  ${alle.map(x => (x.navn ? `<section class="stabel"><h2 class="sosialtekst">${x.navn}</h2>${tabell(x.liste)}</section>` : tabell(x.liste))).join('')}
  ${mest ? `${slutt ? `<p class="kort">Flest poeng hele kvelden: <strong>${lag(mest.ider)}, ${mest.poeng}</strong></p>` : ''}<details><summary>Poeng hele kvelden</summary>${tabell(dynamiskTabell(runder, true))}</details><p class="dempet liten">Bare finalerundene teller. Står noen likt, avgjør poengene fra hele kvelden.</p>` : okt.dynamisk && !slutt ? '<p class="dempet liten">Alle starter på 0 i finalerundene. Poengene her avgjør bare hvis noen står likt til slutt.</p>' : ''}
  <p class="dempet liten">Hvile gir halvparten av poengene i en kamp, rundet opp. ${NAVN.sosial} påvirker ingen rating.</p>
  ${vis.map((x, i) => `<details ${i === 0 && !slutt ? 'open' : ''}><summary>Runde ${x.nr}</summary>${kampliste(x)}</details>`).join('')}
  ${admin ? '<div class="bunn"><a class="knapp" href="#styr/sosial">Styr treningen</a></div>' : ''}`;
}

