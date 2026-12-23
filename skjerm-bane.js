// Spilleren i Sosial Americano: min bane og stillingen.
import { esc, topp } from './ui.js';
import { tilstand } from './tilstand.js';
import { hentMeg } from './lager.js';
import { banetekst } from './pamelding.js';
import { navn, og } from './skjerm-pamelding.js';
import { sekunder, nedtelling, runderI } from './neste-runde.js';
import { erFerdig, minKamp, nokkel, resultattekst } from './runde.js';
import { stilling as regnStilling, hvilepoeng } from './americano.js';

export const lag = ider => esc(og(ider.map(navn)));
export const poenglenke = (r, k) => `#poeng/${r.sone}-${r.nr}-${nokkel(k)}`;

/** Side med en melding når det ikke er noe å vise, ellers null. */
function tomt(tittel) {
  const { okt, runder } = tilstand;
  if (okt === undefined || (okt && !(runder && tilstand.spillere))) return `${topp(tittel, '')}<p class="laster">Henter …</p>`;
  return okt?.sosial && runder.sosial.length ? null : `${topp(tittel, '')}<p>Sosial Americano har ikke startet.</p><a class="knapp" href="#hjem">Til forsiden</a>`;
}

/** Kampene i en runde. Trykk for å føre eller rette. */
export function kampliste(r) {
  const kan = tilstand.admin || tilstand.okt.sosial?.status === 'spiller';
  return `<ul class="liste">${r.kamper.map(k => {
    const res = r.resultat[k.bane];
    const inne = `<span class="banenr">${k.bane}</span><span class="vokser">${lag(k.a)}<br><span class="dempet">mot</span> ${lag(k.b)}</span><span class="${res && !res.strok ? 'tall' : 'dempet liten'}">${res ? resultattekst(res) : 'Spiller'}</span>`;
    return `<li>${kan ? `<a class="valg" href="${poenglenke(r, k)}" aria-label="Bane ${k.bane}, ${res ? 'rett' : 'før'} poeng">${inne}</a>` : `<div class="valg">${inne}</div>`}</li>`;
  }).join('')}</ul>${r.hviler.length ? `<p class="dempet liten">Hviler: ${lag(r.hviler)}</p>` : ''}`;
}

function tabell(liste) {
  const meg = hentMeg();
  return `<ol class="stilling">${liste.map(x => `<li class="${x.id === meg ? 'meg' : ''}"><span class="tall dempet">${x.plass}</span><span class="vokser">${esc(navn(x.id))}</span><span class="tall">${x.poeng}</span></li>`).join('')}</ol>`;
}

const teller = r => (sekunder('sosial') === null ? '' : `<section class="plakat sosial"><strong>Runde ${r.nr + 1} om</strong><span class="plakattittel">${nedtelling('sosial')} sek</span></section>`);

export function bane() {
  const nei = tomt('Min bane');
  if (nei) return nei;
  const { okt } = tilstand, runder = runderI('sosial'), id = hentMeg(), r = runder.at(-1), k = minKamp(r, id);
  if (okt.sosial.status === 'ferdig') return stilling();
  const ferdig = erFerdig(r), res = k && r.resultat[k.bane], under = `Runde ${r.nr} · Sosial Americano`;
  const slutt = ferdig ? `${teller(r)}${sekunder('sosial') === null ? `<p class="kort">${okt.sosial.siste ? 'Det var siste runde. Takk for i kveld!' : 'Runden er ferdig. Vent på admin.'}</p>` : ''}
    <h3>Stillingen etter runde ${r.nr}</h3>${tabell(regnStilling(runder))}` : '';
  const stillinglenke = '<a class="knapp" href="#stilling">Alle banene og stillingen</a>';
  if (!k) {
    const hviler = r.hviler.includes(id);
    return `${topp(hviler ? 'Du hviler' : 'Sosial Americano', under)}
    ${ferdig ? '' : `<section class="plakat sosial"><strong>${hviler ? `Du hviler i runde ${r.nr}` : 'Du er ikke med i denne runden'}</strong>
      <span>${hviler ? `Du får ${hvilepoeng(r)} poeng når runden er ferdig, og er med igjen snart.` : tilstand.pameldte?.some(p => p.id === id && p.sone === 'sosial') ? `Du er med fra runde ${r.nr + 1}.` : 'Snakk med admin hvis du vil være med.'}</span></section>`}
    ${slutt || kampliste(r)}<div class="bunn">${stillinglenke}</div>`;
  }
  const [mitt, deres] = k.a.includes(id) ? [k.a, k.b] : [k.b, k.a];
  const venter = r.kamper.filter(x => !r.resultat[x.bane]).map(x => x.bane);
  const felt = x => `<span class="${x === id ? 'meg' : ''}">${esc(navn(x))}${x === id ? ' (deg)' : ''}</span>`;
  if (res) {
    return `${topp(`Bane ${k.bane}`, under)}
    ${slutt || `<section class="plakat sosial"><strong>Kampen er ført</strong><span class="plakattittel">${resultattekst(res)}</span><span>${lag(k.a)} mot ${lag(k.b)}</span></section>
    <p class="midt">Venter på ${banetekst(venter).toLowerCase()}. Neste runde kommer av seg selv.</p>`}
    <div class="bunn"><a class="knapp" href="${poenglenke(r, k)}">Rett poengene fra runde ${r.nr}</a>${stillinglenke}</div>`;
  }
  return `${topp(`Bane ${k.bane}`, under)}
  <div class="stabel"><p class="dempet liten midt">Motstandere</p>
    <div class="bane"><div>${deres.map(felt).join('')}</div><i></i><div>${mitt.map(felt).join('')}</div></div>
    <p class="dempet liten midt">Ditt lag</p></div>
  <p class="midt">Spill til dere har ${r.poeng} poeng til sammen. Én på banen fører for alle fire.</p>
  <div class="bunn"><a class="knapp hoved" href="${poenglenke(r, k)}">Registrer poeng</a>${stillinglenke}</div>`;
}

export function stilling() {
  const nei = tomt('Stillingen');
  if (nei) return nei;
  const { okt, admin } = tilstand, runder = runderI('sosial'), liste = regnStilling(runder), slutt = okt.sosial.status === 'ferdig', r = runder.at(-1);
  const forst = liste.filter(x => x.plass === 1);
  const vis = [...runder].reverse();
  return `${topp(slutt ? 'Kveldens resultat' : 'Stillingen', `Sosial Americano, ${slutt ? `${runder.length} ${runder.length === 1 ? 'runde' : 'runder'}` : `runde ${r.nr}`}`)}
  ${slutt ? `<section class="plakat sosial"><strong>Flest poeng</strong><span class="plakattittel">${lag(forst.map(x => x.id))}</span><span>${forst[0].poeng} poeng${forst.length > 1 ? ' hver' : ''}</span></section>` : ''}
  ${tabell(liste)}
  <p class="dempet liten">Hvile gir halvparten av poengene i en kamp, rundet opp. Sosial Americano påvirker ingen rating.</p>
  ${vis.map((x, i) => `<details ${i === 0 && !slutt ? 'open' : ''}><summary>Runde ${x.nr}</summary>${kampliste(x)}</details>`).join('')}
  ${admin ? '<div class="bunn"><a class="knapp" href="#styr/sosial">Styr treningen</a></div>' : ''}`;
}

