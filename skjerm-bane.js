// Spilleren under treningen: min bane, føre poeng og stillingen.
import { esc, topp, toast, lagre } from './ui.js';
import { tilstand } from './tilstand.js';
import { hentMeg } from './lager.js';
import { data } from './data.js';
import { banetekst } from './pamelding.js';
import { navn, og } from './skjerm-pamelding.js';
import { sekunder } from './neste-runde.js';
import { erFerdig, minKamp, forKamp, stilling as regnStilling, resultattekst, hvilepoeng } from './americano.js';

const lag = ider => esc(og(ider.map(navn)));
const poenglenke = (r, k) => `#poeng/${r.nr}-${k.bane}`;

/** Side med en melding når det ikke er noe å vise, ellers null. */
function tomt(tittel) {
  const { okt, runder } = tilstand;
  if (okt === undefined || (okt && !runder)) return `${topp(tittel, '')}<p class="laster">Henter …</p>`;
  return okt?.sosial && runder.length ? null : `${topp(tittel, '')}<p>Sosial Americano har ikke startet.</p><a class="knapp" href="#hjem">Til forsiden</a>`;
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

const nedtelling = r => (sekunder() === null ? '' : `<section class="plakat sosial"><strong>Runde ${r.nr + 1} om</strong><span class="plakattittel"><span id="nedtelling">${sekunder()}</span> sek</span></section>`);

export function bane() {
  const nei = tomt('Min bane');
  if (nei) return nei;
  const { okt, runder } = tilstand, id = hentMeg(), r = runder.at(-1), k = minKamp(r, id);
  if (okt.sosial.status === 'ferdig') return stilling();
  const ferdig = erFerdig(r), res = k && r.resultat[k.bane], under = `Runde ${r.nr} · Sosial Americano`;
  const slutt = ferdig ? `${nedtelling(r)}${sekunder() === null ? `<p class="kort">${okt.sosial.siste ? 'Det var siste runde. Takk for i kveld!' : 'Runden er ferdig. Vent på admin.'}</p>` : ''}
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
  const { okt, runder, admin } = tilstand, liste = regnStilling(runder), slutt = okt.sosial.status === 'ferdig', r = runder.at(-1);
  const forst = liste.filter(x => x.plass === 1);
  const vis = [...runder].reverse();
  return `${topp(slutt ? 'Kveldens resultat' : 'Stillingen', `Sosial Americano, ${slutt ? `${runder.length} ${runder.length === 1 ? 'runde' : 'runder'}` : `runde ${r.nr}`}`)}
  ${slutt ? `<section class="plakat sosial"><strong>Flest poeng</strong><span class="plakattittel">${lag(forst.map(x => x.id))}</span><span>${forst[0].poeng} poeng${forst.length > 1 ? ' hver' : ''}</span></section>` : ''}
  ${tabell(liste)}
  <p class="dempet liten">Hvile gir halvparten av poengene i en kamp, rundet opp. Sosial Americano påvirker ingen rating.</p>
  ${vis.map((x, i) => `<details ${i === 0 && !slutt ? 'open' : ''}><summary>Runde ${x.nr}</summary>${kampliste(x)}</details>`).join('')}
  ${admin ? '<div class="bunn"><a class="knapp" href="#styr">Styr treningen</a></div>' : ''}`;
}

// ---------- Føre poeng ----------
let utkast = null;

export function poeng(id, ny) {
  const nei = tomt('Registrer poeng');
  if (nei) return nei;
  const [nr, banenr] = (id ?? '').split('-').map(Number);
  const r = tilstand.runder.find(x => x.nr === nr), k = r?.kamper.find(x => x.bane === banenr);
  if (!k) return `${topp('Registrer poeng', '')}<p>Fant ikke kampen.</p><a class="knapp" href="#hjem">Til forsiden</a>`;
  if (!tilstand.admin && tilstand.okt.sosial.status !== 'spiller') return `${topp('Registrer poeng', '')}<p>Sosial Americano er avsluttet. Snakk med admin hvis noe må rettes.</p>`;
  if (ny || utkast?.id !== id) {
    const forrige = r.resultat[k.bane];
    // Ditt eget lag står alltid til venstre.
    const venstre = k.b.includes(hentMeg()) ? 'b' : 'a';
    utkast = { id, runde: r.id, kamp: k, forrige, lag: venstre, venstre, a: forrige && !forrige.strok && forrige.a + forrige.b === r.poeng ? forrige.a : null };
  }
  const { a, lag: valgt, venstre } = utkast, verdi = l => (a === null ? null : l === 'a' ? a : r.poeng - a);
  const boks = l => `<button class="lagboks" data-gjor="velgLag" data-id="${l}" aria-pressed="${l === valgt}"><span>${lag(k[l])}</span><b>${verdi(l) ?? '–'}</b></button>`;
  return `${topp(utkast.forrige ? 'Rett poeng' : 'Registrer poeng', `Bane ${k.bane}, runde ${r.nr}`, minKamp(r, hentMeg()) === k ? '#bane' : tilstand.admin ? '#styr' : '#stilling')}
  <div class="tolag">${boks(venstre)}${boks(venstre === 'a' ? 'b' : 'a')}</div>
  <h3>Velg poengene til ${lag(k[valgt])}</h3>
  <div class="tallknapper">${Array.from({ length: r.poeng + 1 }, (_, n) => `<button data-gjor="velgPoeng" data-id="${n}" aria-pressed="${verdi(valgt) === n}">${n}</button>`).join('')}</div>
  <p class="dempet liten">Det andre laget fylles ut selv, for summen er alltid ${r.poeng}. Trykk på et lag for å føre for det.</p>
  <div class="bunn"><button class="knapp hoved" data-gjor="lagrePoeng" ${a === null ? 'disabled' : ''}>Lagre</button></div>`;
}

export const baneValg = {
  velgLag: el => { utkast.lag = el.dataset.id; tilstand.tegn(); },
  velgPoeng: el => {
    const n = Number(el.dataset.id), r = tilstand.runder.find(x => x.id === utkast.runde);
    utkast.a = utkast.lag === 'a' ? n : r.poeng - n;
    tilstand.tegn();
  },
  lagrePoeng: async el => {
    const { runde, kamp, forrige, a } = utkast;
    const min = [...kamp.a, ...kamp.b].includes(hentMeg());
    if (!await lagre(el, () => data.endreRunde(tilstand.okt.id, runde, r => forKamp(r, kamp, { a, b: r.poeng - a }, forrige)))) return;
    toast('Poengene er lagret');
    location.hash = min ? '#bane' : tilstand.admin ? '#styr' : '#stilling';
  },
};
