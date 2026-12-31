// Forsiden mens treningen pågår og etterpå: banen din, hva du skal gjøre nå, og resultatet ditt. Også siden Alle banene.
import { esc, topp, ikon } from './ui.js';
import { tilstand } from './tilstand.js';
import { data } from './data.js';
import { hentMeg } from './lager.js';
import { OVELSER, finn, sonenavn, datotekst, utenRating } from './pamelding.js';
import { navn, og } from './skjerm-pamelding.js';
import { poenglenke } from './skjerm-bane.js';
import { pluss } from './skjerm-niva.js';
import { NAVN, runderI, sekunder, nedtelling, trekk, stopp } from './neste-runde.js';
import { erFerdig, minKamp, res, resultattekst, kampnr, kampsum } from './runde.js';
import { hvilepoeng } from './americano.js';
import { banerI, flytting } from './nivaspill.js';
import { stillinger } from './nivagrupper.js';
import { rundetekst, iFinalen } from './dynamisk.js';
import { sisteBall, FINALE_SNART } from './skjerm-dynamisk.js';
import { endringsvarsel } from './skjerm-underveis.js';
import { livelenke } from './skjerm-live.js';
import { medPlass } from './teknikk.js';
import { testplan } from './tester.js';
import { banenr, halvdel } from './testbane.js';
import { treningsdag, plussDager, resultatTil, glemtFra } from './treninger.js';

const SIDE = { sosial: 'bane', niva: 'nivabane', teknikk: 'teknikkbane', test: 'testbane' };
const RESULTAT = { sosial: 'stilling', niva: 'nivaresultat', teknikk: 'teknikkbane', test: 'testbane' };
const lag = ider => esc(og(ider.map(navn)));
const motet = (k, id) => { const [mitt, deres] = k.a.includes(id) ? [k.a, k.b] : [k.b, k.a]; return `<strong>Du og ${lag(mitt.filter(x => x !== id))}</strong><span>mot</span><strong>${lag(deres)}</strong>`; };

/** Det store kortet. Trykk på det for å se hele siden om banen. */
const kort = (sone, hoyre, stort, inne = '', kl = sone, href = `#${SIDE[sone]}`) => `<a class="plakat ${kl} nakort" href="${href}"><span class="rad"><strong class="vokser">${NAVN[sone]}</strong><strong>${hoyre}</strong></span><span class="plakatstor">${stort}</span>${inne}</a>`;
const knapp = (href, tekst, hoved = true) => `<a class="knapp ${hoved ? 'hoved' : ''}" href="${href}">${tekst}</a>`;

function sosial(id) {
  const { okt } = tilstand, r = runderI('sosial').at(-1), k = minKamp(r, id), ferdig = erFerdig(r), x = k && res(r, k);
  const runde = okt.dynamisk ? rundetekst(okt.dynamisk, r) : `Runde ${r.nr}`, k_ = (stort, inne) => kort('sosial', runde, stort, inne);
  const rett = x ? knapp(poenglenke(r, k), `Rett poengene fra runde ${r.nr}`, false) : '';
  if (ferdig) {
    if (sekunder('sosial') !== null) return `${k_(`${nedtelling('sosial')} sek`, '<span>til neste runde</span>')}${rett}`;
    const s = stopp('sosial');
    return `${k_(s === 'finale' ? 'Finalen' : 'Ferdig', `<span>${s === 'finale' ? `${FINALE_SNART} Vent på admin.` : s === 'slutt' ? 'Det var siste runde. Takk for i kveld!' : 'Runden er ferdig. Vent på admin.'}</span>`)}${rett}`;
  }
  if (!k) {
    return r.hviler.includes(id) ? k_('Du hviler', `<span>Du får ${hvilepoeng(r)} poeng når runden er ferdig, og er med igjen snart.</span>`)
      : k_('Snart', `<span>Du er med fra runde ${r.nr + 1}.</span>`);
  }
  if (x) return `${k_(`Bane ${k.bane}`, `<strong>${resultattekst(x)} er ført</strong><span>Neste runde kommer når de andre banene er ferdige.</span>`)}${rett}`;
  const ball = sisteBall(r);
  return `${ball}${endringsvarsel(r, [k], [...k.a, ...k.b], id)}${k_(`Bane ${k.bane}`, `${motet(k, id)}${ball ? '' : `<span>Til dere har ${kampsum(r, k)} poeng til sammen</span>`}`)}${knapp(poenglenke(r, k), 'Før poeng')}`;
}

function niva(id) {
  const { okt } = tilstand, r = runderI('niva').at(-1), b = banerI(r).find(x => x.ider.includes(id)), ferdig = erFerdig(r), k_ = (stort, inne) => kort('niva', `Runde ${r.nr}`, stort, inne);
  if (ferdig && sekunder('niva') !== null) {
    const neste = trekk('niva'), min = neste && flytting(r, neste)?.[id];
    return k_(min?.til ? `Bane ${min.til}` : 'Du venter', `<strong>${{ opp: 'Du rykker opp', ned: 'Du rykker ned', blir: 'Du blir på banen' }[min?.vei] ?? 'Du er med igjen snart'}</strong><span>Runde ${r.nr + 1} om ${nedtelling('niva')} sek</span>`);
  }
  if (ferdig) return k_('Ferdig', `<span>${okt.niva.siste ? 'Det var siste runde. Resultatet kommer når admin avslutter.' : 'Runden er ferdig. Vent på admin.'}</span>`);
  if (!b) return k_(r.hviler.includes(id) ? 'Du venter' : 'Snart', `<span>Du er med fra runde ${r.nr + 1}.</span>`);
  const naa = b.kamper.find(k => !res(r, k));
  if (!naa) return k_(`Bane ${b.bane}`, '<strong>Banen din er ferdig</strong><span>Neste runde kommer når de andre banene er ferdige.</span>');
  const nr = kampnr(r, naa), format = r.format === 'best3' ? 'Best av 3 game til 11' : `Til dere har ${naa.poeng} poeng til sammen`;
  return `${endringsvarsel(r, b.kamper, b.ider, id)}${k_(`Bane ${b.bane}`, `<span>Kamp ${nr} av ${b.kamper.length}${naa.hviler === id ? '. Du hviler denne kampen' : ''}</span>${naa.hviler === id ? `<strong>${lag(naa.a)}</strong><span>mot</span><strong>${lag(naa.b)}</strong>` : motet(naa, id)}<span>${format}</span>`)}${knapp(poenglenke(r, naa), 'Før poeng')}`;
}

function teknikk(id) {
  const g = tilstand.okt.teknikk.grupper?.find(x => x.baner.some(b => b.spillere.includes(id))), b = g?.baner.find(x => x.spillere.includes(id));
  if (!b) return kort('teknikk', '', 'Snart', '<span>Du har ikke fått bane ennå. Snakk med admin.</span>');
  return `${kort('teknikk', finn(OVELSER, g.ovelse).navn, `Bane ${medPlass(g, b.bane)}`, `<span>Du starter her sammen med</span><strong>${lag(b.spillere.filter(x => x !== id))}</strong>`)}${knapp('#teknikkbane', 'Se øvelsene')}`;
}
function test(id) {
  const { okt } = tilstand, g = okt.test.grupper?.find(x => x.spillere.includes(id));
  if (!g) return kort('test', '', 'Snart', '<span>Du har ikke fått bane ennå. Snakk med admin.</span>');
  return `${kort('test', '', `Bane ${banenr(g.bane)}`, `<strong>Du og ${lag(g.spillere.filter(x => x !== id))}, ${halvdel(g.bane)}</strong><span>${testplan(okt)}</span>`)}${knapp('#testbane', 'Se testene')}`;
}

/** Banen din mens aktiviteten pågår, eller tom. min er påmeldingen din. */
export function naakort(min) {
  const { okt, runder } = tilstand, s = min?.sone;
  if (okt?.[s]?.status !== 'spiller' || (['niva', 'sosial'].includes(s) && !runder?.[s]?.length)) return '';
  return `<section class="stabel" aria-label="Banen din">${{ sosial, niva, teknikk, test }[s](min.id)}${livelenke(s)}</section>`;
}

// ---------- Resultatet ditt ----------
/** Hvordan det gikk med én spiller i én del av en trening: { sone, stort, linje, under }, eller null når han ikke var med. */
export function resultatFor(o, sosiale, id) {
  const n = o.niva?.status === 'ferdig' && o.niva.resultat?.find(x => x.id === id);
  if (n) return { sone: 'niva', stort: `Nr. ${n.plass} av ${o.niva.resultat.length}`, linje: utenRating(o) ? '' : `Rating ${n.til} (${pluss(n.til - n.fra)})`, under: '' };
  if (o.sosial?.status === 'ferdig' && sosiale?.length) {
    const g = stillinger(sosiale, o).find(x => x.liste.some(y => y.id === id)), x = g?.liste.find(y => y.id === id);
    if (x) {
      const forst = g.liste.filter(y => y.plass === 1), bak = forst[0].poeng - x.poeng, finale = o.dynamisk && iFinalen(sosiale);
      return { sone: 'sosial', stort: `Nr. ${x.plass} av ${g.liste.length}`, linje: `${x.poeng} poeng${finale ? ' i finalerundene' : ''}${g.navn && g.navn !== 'Uten nivå' ? `, ${g.navn.toLowerCase()}` : ''}`,
        under: x.plass === 1 ? (forst.length > 1 ? 'Delt vinner. Gratulerer!' : 'Du vant. Gratulerer!') : bak ? `${bak} poeng bak ${lag(forst.map(y => y.id))}` : 'Like mange poeng som vinneren' };
    }
  }
  const t = o.teknikk?.status === 'ferdig' && o.teknikk.resultat?.find(x => x.id === id);
  if (t) return { sone: 'teknikk', stort: `Bane ${medPlass(o.teknikk.grupper?.find(g => g.ovelse === t.ovelse), t.slutt)}`, linje: `${finn(OVELSER, t.ovelse).navn}${t.til !== t.fra ? `, rating ${t.til} (${pluss(t.til - t.fra)})` : ''}`, under: 'Her endte du' };
  if (o.test?.status === 'ferdig' && o.test.grupper?.some(g => g.spillere.includes(id))) return { sone: 'test', stort: 'Ferdig', linje: 'Testene dine er lagret', under: '' };
  return null;
}
const resultatkort = (o, r, href, tekst) => `<section class="stabel" aria-label="Resultatet ditt"><div class="plakat gull nakort"><span class="rad"><strong class="vokser">${sonenavn(r.sone, o)}</strong><strong>${datotekst(o.dato).split(' ').slice(1).join(' ')}</strong></span><span class="plakatstor">${r.stort}</span>${r.linje ? `<strong>${r.linje}</strong>` : ''}${r.under ? `<span>${r.under}</span>` : ''}</div>
  ${knapp(r.sone === 'test' ? '#profiltester' : href, r.sone === 'test' ? 'Se testene dine' : tekst, false)}</section>`;

/** Resultatet ditt i treningen som fortsatt ligger ute, eller tom. */
export function ferdigkort(min) {
  const { okt } = tilstand, s = min?.sone;
  if (okt?.[s]?.status !== 'ferdig' || Date.now() >= glemtFra(okt)) return '';
  const r = resultatFor({ ...okt, ...Object.fromEntries(['niva', 'sosial', 'teknikk', 'test'].filter(x => x !== s).map(x => [x, null])) }, runderI('sosial'), min.id);
  return r ? resultatkort(okt, r, `#${RESULTAT[s]}`, 'Se tabellen') : '';
}

// Etter at treningen er avsluttet, hentes den én gang, og resultatet står på forsiden i to timer.
let siste = { nokkel: null, o: null, r: null, til: 0 };
async function hentSiste(nokkel, id, fra) {
  const denne = siste = { nokkel, o: null, r: null, til: 0 };
  try {
    const alle = (await data.hentSiden(fra)).filter(o => o.aktiv === false), til = o => resultatTil(o, alle);
    const okter = alle.filter(o => til(o) > Date.now()).sort((a, b) => til(b) - til(a) || (b.del ?? 1) - (a.del ?? 1));
    for (const o of okter) {
      const r = resultatFor(o, o.sosial ? (await data.hentRunder(o.id)).filter(x => x.sone === 'sosial') : null, id);
      if (r) { Object.assign(denne, { o, r, til: til(o) }); break; }
    }
  } catch { /* forsiden vises uten */ }
  if (siste !== denne || !denne.r) return;
  tilstand.tegn();
  setTimeout(() => { if (siste === denne) tilstand.tegn(); }, denne.til - Date.now() + 500);
}
export function sistekort() {
  const id = hentMeg(), { kvelder, spillere } = tilstand;
  if (!id || !kvelder || !spillere) return '';
  const idag = treningsdag(new Date()), nokkel = `${id}/${idag}/${kvelder.map(k => k.okt.id).join()}`;
  if (siste.nokkel !== nokkel) hentSiste(nokkel, id, plussDager(idag, -1));
  return siste.r && Date.now() < siste.til ? resultatkort(siste.o, siste.r, `#arkiv/${encodeURIComponent(siste.o.kveld ?? siste.o.id)}`, 'Se alle resultatene') : '';
}

// ---------- Alle banene ----------
/** Aktivitetene som er startet i treningen. */
export const startede = () => ['niva', 'sosial', 'teknikk', 'test'].filter(s => tilstand.okt?.[s]);
export const banelenke = () => { const s = startede(); return s.length ? `#${s.length === 1 && s[0] !== 'niva' && s[0] !== 'sosial' ? RESULTAT[s[0]] : 'banene'}` : null; };
export function banene() {
  const { okt, runder } = tilstand;
  if (okt === undefined || (okt && !runder)) return `${topp('Alle banene', '')}<p class="laster">Henter …</p>`;
  const s = startede();
  if (!s.length) return `${topp('Alle banene', '')}<p>Banene kommer her når admin starter.</p>`;
  return `${topp('Alle banene', datotekst(okt.dato))}
  ${s.map(x => {
    const r = ['niva', 'sosial'].includes(x) ? runderI(x).at(-1) : null, ferdig = okt[x].status === 'ferdig';
    return `<section class="stabel"><h2 class="${x}tekst">${NAVN[x]}</h2><a class="valg" href="#${RESULTAT[x]}"><span class="vokser"><strong>${ferdig ? 'Resultatet' : r ? 'Banene og tidligere runder' : 'Banene'}</strong><br><span class="dempet liten">${ferdig ? 'Avsluttet' : r ? `Runde ${r.nr} pågår` : 'Pågår'}</span></span>${ikon('videre')}</a>${livelenke(x)}</section>`;
  }).join('')}`;
}
