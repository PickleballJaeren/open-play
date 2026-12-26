// Min utvikling: profilen til en spiller, med faner for Nivåspill, Teknikk og tester (skjerm-tester.js).
import { esc, topp, feiltekst } from './ui.js';
import { tilstand } from './tilstand.js';
import { hentMeg } from './lager.js';
import { data } from './data.js';
import { OVELSER, finn, datotekst } from './pamelding.js';
import { navn } from './skjerm-pamelding.js';
import { pluss } from './skjerm-niva.js';
import { fokuskort } from './skjerm-tester.js';
import { ratingTil } from './nivaspill.js';
import { sorterHistorikk, nivaprofil, teknikkprofil, punkter, skala } from './profil.js';

let hentet = {}, punkt = null;

/** Historikken leses når noen åpner profilen, men ikke når de bare bytter fane. */
async function hent(id) {
  const denne = { id, tid: Date.now(), liste: null, feil: null };
  hentet = denne;
  try { denne.liste = sorterHistorikk(await data.hentHistorikk(id)); } catch (e) { denne.feil = feiltekst(e); }
  if (hentet === denne) tilstand.tegn();
}

export const faner = (id, naa) => `<nav class="faner to" aria-label="Velg">${[['profil', 'Nivåspill', 'niva'], ['profilteknikk', 'Teknikk', ''], ['profiltester', 'Tester', 'testfane']].map(([skjerm, navnet, kl]) => `<a href="#${skjerm}/${encodeURIComponent(id)}" class="${kl}" ${skjerm === naa ? 'aria-current="page"' : ''}>${navnet}</a>`).join('')}</nav>`;

function side(id, ny, sone, inne) {
  const s = tilstand.spillere?.find(x => x.id === id);
  if (!tilstand.spillere) return `${topp('Min utvikling', '')}<p class="laster">Henter …</p>`;
  if (!s) return `${topp('Min utvikling', '')}<p>Fant ikke spilleren.</p><a class="knapp" href="#hjem">Til forsiden</a>`;
  if (ny) punkt = null;
  if (hentet.id !== id || (ny && (hentet.feil || Date.now() - hentet.tid > 30000))) hent(id);
  return `${topp(s.navn, id === hentMeg() ? 'Min utvikling' : 'Profil', id === hentMeg() ? '#hjem' : `#rating/${sone === 'niva' ? 'niva' : 'allround'}`)}
  ${faner(id, sone === 'niva' ? 'profil' : 'profilteknikk')}
  ${hentet.feil ? `<p class="varsel">${esc(hentet.feil)}</p><button class="knapp" data-gjor="profilIgjen" data-id="${esc(id)}">Prøv igjen</button>` : hentet.liste ? inne(s, hentet.liste) : '<p class="laster">Henter …</p>'}`;
}

/** Linjegraf. felles gir samme akse i flere grafer. liten har bare topp og bunn på aksen, og ingen trykkepunkter. */
function graf(p, tittel, { felles = null, liten = false } = {}) {
  const { min, maks, merker } = felles ?? skala(p.map(x => x.v));
  const B = liten ? 140 : 318, H = liten ? 64 : 150, v = liten ? 38 : 46, x = i => v + 6 + (i * (B - v - 14)) / Math.max(1, p.length - 1), y = t => 10 + ((maks - t) * (H - 20)) / (maks - min);
  const xy = p.map((q, i) => `${x(i).toFixed(1)},${y(q.v).toFixed(1)}`);
  const vist = liten ? p.length - 1 : punkt ?? p.length - 1;
  return `<svg class="graf" viewBox="0 0 ${B} ${H}" role="img" aria-label="${esc(tittel)}, fra ${p[0].v} til ${p.at(-1).v}">
    ${(liten ? [merker[0], merker.at(-1)] : merker).map(m => `<line class="akse" x1="${v}" x2="${B}" y1="${y(m)}" y2="${y(m)}"/><text x="${v - 6}" y="${y(m) + 4}" text-anchor="end">${m}</text>`).join('')}
    <polyline class="linjen" points="${xy.join(' ')}"/>
    ${p.map((q, i) => (liten && i < p.length - 1 ? '' : `<circle class="punkt ${!liten && i === vist ? 'valgtpunkt' : ''}" cx="${x(i)}" cy="${y(q.v)}" r="${liten ? 4 : 5}"/>`)).join('')}
    ${liten ? '' : p.map((q, i) => `<rect class="treff" data-gjor="profilpunkt" data-id="${i}" x="${x(i) - 13}" y="0" width="26" height="${H}"/>`).join('')}</svg>
    ${liten ? '' : `<p class="liten midt" aria-live="polite">${p[vist].dato ? `${datotekst(p[vist].dato)}: <strong>${p[vist].v}</strong> (${pluss(p[vist].endring)})` : `Før dette: <strong>${p[vist].v}</strong>`}</p>`}`;
}

const endring = n => `<span class="tall endring ${n > 0 ? 'opp' : n < 0 ? 'ned' : 'dempet'}">${pluss(n)}</span>`;
const kortdato = d => datotekst(d).split(' ').slice(1).join(' ');

export const profil = (id = hentMeg(), ny) => side(id, ny, 'niva', (s, historikk) => {
  const p = nivaprofil(historikk);
  const plass = s.rating === undefined ? null : tilstand.spillere.filter(x => x.rating > s.rating).length + 1;
  if (!p) return `${plass ? `<section class="plakat niva ratingplakat"><div><strong>Rating i Nivåspill</strong><b>${s.rating}</b></div><p>Nr. ${plass} i klubben</p></section>` : ''}<p class="kort">Ingen kamper i Nivåspill ennå. Profilen fylles ut etter første kveld.</p>`;
  return `<section class="plakat niva ratingplakat"><div><strong>Rating i Nivåspill</strong><b>${ratingTil(s)}</b></div>
    <p>${plass ? `Nr. ${plass} i klubben<br>${pluss(p.endring)} siste økt` : 'Startnivå'}</p></section>
  <section class="kort stabel" style="--farge:var(--niva)"><h3>${p.okter.length > 10 ? 'De ti siste øktene' : 'Utvikling'}</h3>${graf(punkter(p.okter), 'Rating i Nivåspill')}</section>
  <div class="tallrad"><div><b>${p.vunnet} %</b>Kamper vunnet</div><div><b>${p.kamper}</b>Kamper</div><div><b>${p.bestePlass.plass}.</b>Beste plass av ${p.bestePlass.antall}</div></div>
  <section class="kort stabel"><div class="rad brytes"><h3>Siste fem kamper</h3><div class="utfall">${p.sisteFem.map(u => `<span class="${u}" title="${{ V: 'Vant', T: 'Tapte', U: 'Uavgjort' }[u]}">${u}</span>`).join('')}</div></div>
    ${p.makker ? `<div class="rad brytes"><h3>Beste makker</h3><span>${esc(navn(p.makker.id))}, vant ${p.makker.vant} av ${p.makker.kamper}</span></div>` : '<p class="dempet liten">Beste makker vises når du har spilt tre kamper med samme partner.</p>'}</section>
  <section class="stabel"><h2>Siste økter</h2><ol class="stilling">${[...p.okter].reverse().slice(0, 10).map(o => `<li><span class="vokser">${kortdato(o.dato)}</span><span class="dempet">${o.plass} av ${o.antall}</span>${endring(o.til - o.fra)}</li>`).join('')}</ol></section>`;
});

export const profilteknikk = (id = hentMeg(), ny) => side(id, ny, 'teknikk', (s, historikk) => {
  const p = teknikkprofil(s, historikk), fokus = fokuskort(id, ny);
  if (!p) return `${fokus}<p class="kort">Ingen rating i Teknikk ennå. En kategori gir rating når minst fire er med.</p>`;
  const spilt = p.kategorier.filter(k => k.rating !== null), linjer = spilt.map(k => punkter(k.okter));
  // Samme akse i alle grafene, så de kan sammenlignes.
  const felles = skala([...linjer.flat().map(q => q.v), ...spilt.map(k => k.rating)]);
  return `${fokus}<section class="plakat teknikk ratingplakat"><div><strong>Allround</strong><b>${p.allround ?? '–'}</b></div><p>${p.allround ? 'Snittet av<br>kategoriene' : `${spilt.length} av minst 3<br>kategorier`}</p></section>
  <div class="smaa" style="--farge:var(--teknikk)">${p.kategorier.map(k => {
    const l = punkter(k.okter);
    return `<section class="kort"><div class="rad"><h3>${k.navn}</h3><span class="tall">${k.rating ?? '–'}</span></div>${l.length ? graf(l, k.navn, { felles, liten: true }) : '<p class="dempet liten">Ikke spilt ennå</p>'}</section>`;
  }).join('')}
    <section class="kort"><h3>Styrker</h3><p>${p.styrker.map(k => k.navn).join('<br>')}</p></section></div>
  <section class="stabel"><h2>Siste økter</h2><ol class="stilling">${[...p.okter].reverse().slice(0, 10).map(o => `<li><span class="vokser">${finn(OVELSER, o.ovelse).navn}<br><span class="dempet liten">${kortdato(o.dato)} · ${o.start} til ${o.slutt}</span></span>${endring(o.til - o.fra)}</li>`).join('')}</ol></section>
  <p class="dempet liten">Ratingen kommer fra spill mot andre, og fokus kommer fra testene. Har du spilt få økter, betyr små forskjeller mellom kategoriene lite.</p>`;
});

export const profilValg = {
  profilpunkt: el => { punkt = Number(el.dataset.id); tilstand.tegn(); },
  profilIgjen: el => { hent(el.dataset.id); tilstand.tegn(); },
};
