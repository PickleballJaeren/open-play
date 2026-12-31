// Teknikk: spillerens bane og resultat, og admins oppsett, ombytting og registrering av sluttrekkefølge.
import { esc, topp, toast, dialog, ikon, lagre, brukerfeil } from './ui.js';
import { tilstand } from './tilstand.js';
import { krevAlene } from './neste-runde.js';
import { hentMeg, hentRekker, settRekker } from './lager.js';
import { data } from './data.js';
import { OVELSER, finn, banetekst } from './pamelding.js';
import { navn, og } from './skjerm-pamelding.js';
import { lag } from './skjerm-bane.js';
import { pluss } from './skjerm-niva.js';
import { laasBaner, numreI } from './autobaner.js';
import { kveldens, ovelseslenke } from './skjerm-ovelser.js';
import { settOpp, endret, oppdater, bytt, sluttbaner, resultat, ratingI, kategori, kategorinavn, plassen, medPlass } from './teknikk.js';

const ovelse = id => finn(OVELSER, id).navn;
const pameldte = () => tilstand.pameldte.filter(p => p.sone === 'teknikk');
const baner = () => numreI(tilstand.okt).teknikk;
const rating = (id, kat) => ratingI(tilstand.spillere.find(s => s.id === id), kat);

function venter(tittel) {
  const { okt, pameldte: p, spillere } = tilstand;
  if (okt === undefined || (okt && !(p && spillere))) return `${topp(tittel, '')}<p class="laster">Henter …</p>`;
  return okt?.teknikk ? null : `${topp(tittel, '')}<p>Teknikk har ikke startet.</p><a class="knapp" href="#hjem">Til forsiden</a>`;
}
const bareAdmin = tittel => `${topp(tittel, 'Bare for admin')}<p>Lås opp admin på forsiden for å se denne siden.</p>`;
const pagar = tittel => (!tilstand.admin ? bareAdmin(tittel) : venter(tittel)
  ?? (tilstand.okt.teknikk.status === 'spiller' ? null : `${topp(tittel, '')}<p>Teknikk er avsluttet.</p><a class="knapp" href="#styr">Styr treningen</a>`));

// ---------- Spilleren ----------
/** Banen med plassen i mindre skrift: 4A (1). */
const banenavn = (g, bane) => { const n = plassen(g, bane); return `${bane}${n ? ` <small>(${n})</small>` : ''}`; };
const gruppen = o => tilstand.okt.teknikk.grupper?.find(g => g.ovelse === o);
const baneliste = g => `<ul class="liste">${g.baner.map(b => `<li class="valg ${b.spillere.includes(hentMeg()) ? 'minbane' : ''}"><span class="banenr teknikktekst">${banenavn(g, b.bane)}</span><span class="vokser">${lag(b.spillere)}</span></li>`).join('')}</ul>`;

/** Pickleballbanen med begge halvdelene, og hvem som er på dem. */
function tegning(bane) {
  const nr = parseInt(bane, 10), alle = tilstand.okt.teknikk.grupper.flatMap(g => g.baner.map(b => ({ ...b, g })));
  const side = h => {
    const b = alle.find(x => x.bane === `${nr}${h}`), [en, ...andre] = b?.spillere ?? [];
    const n = id => `<span class="${id === hentMeg() ? 'meg' : ''}">${esc(navn(id))}${id === hentMeg() ? ' (deg)' : ''}</span>`;
    return `<div class="halv ${b?.bane === bane ? '' : 'annen'}"><b>${b ? banenavn(b.g, b.bane) : `${nr}${h}`}</b><div>${en ? n(en) : '<span>Ledig</span>'}</div><i></i><div>${andre.map(n).join('')}</div></div>`;
  };
  return `<div class="delt">${side('A')}${side('B')}</div>`;
}

export function teknikkbane() {
  const nei = venter('Teknikk');
  if (nei) return nei;
  const { okt, admin } = tilstand, t = okt.teknikk, id = hentMeg();
  if (t.status === 'ferdig') return ferdig();
  const g = t.grupper.find(x => x.baner.some(b => b.spillere.includes(id))), b = g?.baner.find(x => x.spillere.includes(id));
  const resten = t.grupper.filter(x => x !== g);
  const alle = resten.map(x => `<section class="stabel"><h2 class="teknikktekst">${ovelse(x.ovelse)}</h2>${baneliste(x)}</section>`).join('');
  const bunn = admin ? '<div class="bunn"><a class="knapp" href="#styr/teknikk">Styr Teknikk</a></div>' : '';
  if (!g) {
    const med = pameldte().some(p => p.id === id);
    return `${topp('Teknikk', 'Pågår nå')}${med ? '<p class="kort">Du er påmeldt, men har ikke fått bane ennå. Snakk med admin.</p>' : ''}${alle}${bunn}`;
  }
  const nr = g.baner.length;
  return `${topp(ovelse(g.ovelse), `Du starter på ${medPlass(g, b.bane)}`)}
  ${tegning(b.bane)}
  ${b.spillere.length > 2 ? `<p class="kort">Dere er ${b.spillere.length} på denne halvdelen, og bytter på å spille.</p>` : ''}
  <p class="kort">${nr > 1 ? `Når admin roper bytt, går vinneren én bane opp og taperen én bane ned. Tallet i parentes viser plassen: (1) er øverst og (${nr}) nederst. Bli stående på banen din når admin avslutter.` : 'Det er bare én bane i denne kategorien, så den gir ikke rating i dag.'}</p>
  ${kveldens(g.ovelse)}
  ${nr > 1 ? `<section class="stabel"><h3>Slik starter dere</h3>${baneliste(g)}</section>` : ''}
  ${alle}${bunn}`;
}

function ferdig() {
  const { okt, admin } = tilstand, meg = hentMeg(), liste = okt.teknikk.resultat ?? [];
  // Egen kategori først.
  const mine = liste.find(r => r.id === meg)?.ovelse;
  const grupper = [...new Set(liste.map(r => r.ovelse))].sort((a, b) => (b === mine) - (a === mine));
  return `${topp('Resultat', 'Teknikk')}
  ${grupper.map(o => {
    const her = liste.filter(r => r.ovelse === o), gir = new Set(her.map(r => r.slutt)).size > 1;
    return `<section class="stabel"><h2 class="teknikktekst">${ovelse(o)}</h2>
      <ol class="stilling">${her.map(r => `<li><span class="vokser"><span class="${r.id === meg ? 'meg' : ''}">${esc(navn(r.id))}</span><br><span class="dempet liten">${medPlass(gruppen(o), r.start)} til ${medPlass(gruppen(o), r.slutt)}${r.vei > 0 ? ', opp' : r.vei < 0 ? ', ned' : ''}</span></span>
        <span class="tall">${gir ? r.til : ''}</span><span class="tall endring ${r.til > r.fra ? 'opp' : r.til < r.fra ? 'ned' : 'dempet'}">${gir ? pluss(r.til - r.fra) : '–'}</span></li>`).join('')}</ol>
      <p class="dempet liten">${gir ? `Rating i ${kategorinavn(kategori(o))}. Den regnes ut fra hvilken bane du endte på, og ratingen til dem på de andre banene.` : 'Bare én bane, så ingen fikk ny rating.'}</p></section>`;
  }).join('') || '<p>Ingen ble registrert.</p>'}
  <div class="bunn">${mine ? `<a class="knapp hoved" href="#rating/${kategori(mine)}">Se ratinglisten</a>` : '<a class="knapp" href="#rating/allround">Ratinglister</a>'}${admin ? '<a class="knapp" href="#styr">Styr treningen</a>' : ''}</div>`;
}

// ---------- Styring ----------
/** Hvorfor Teknikk ikke kan startes, eller null. */
export const teknikkfeil = () => settOpp(pameldte(), baner(), rating).feil ?? null;
/** '8 spillere på Dink og Volley' */
export const teknikkstatus = () => { const { grupper } = tilstand.okt.teknikk; return `${grupper.flatMap(g => g.baner.flatMap(b => b.spillere)).length} spillere på ${og(grupper.map(g => ovelse(g.ovelse)))}`; };
export function teknikkkort() {
  const { okt } = tilstand, t = okt.teknikk, ramme = inne => `<section class="kort stabel"><h2 class="teknikktekst">Teknikk</h2>${inne}</section>`;
  if (!t) {
    const p = pameldte(), plan = settOpp(p, baner(), rating);
    return ramme(`<p>${p.length} ${p.length === 1 ? 'spiller' : 'spillere'}${baner().length ? `, ${banetekst(baner()).toLowerCase()}` : ''}.</p>
      ${plan.feil ? `<p class="varsel">${plan.feil}</p>` : plan.uten.length ? `<p class="varsel">${lag(plan.uten)} mangler motspiller, og får ikke bane.</p>` : ''}
      <button class="knapp hoved" data-gjor="startTeknikk" ${plan.feil ? 'disabled' : ''}>Start Teknikk</button>${ovelseslenke(okt)}`);
  }
  if (t.status === 'ferdig') return ramme('<p>Avsluttet.</p><a class="knapp" href="#teknikkbane">Se resultatet</a><button class="knapp" data-gjor="gjenapne" data-id="teknikk">Åpne igjen for å rette</button>');
  const n = t.grupper.flatMap(g => g.baner.flatMap(b => b.spillere)).length;
  return ramme(`<p>${n} spillere på ${t.grupper.length} ${t.grupper.length === 1 ? 'kategori' : 'kategorier'}: ${og(t.grupper.map(g => ovelse(g.ovelse)))}.</p>
    <a class="knapp" href="#teknikkslutt">Avslutt og registrer</a><a class="knapp" href="#styr/teknikk">Mer om Teknikk</a>`);
}

function endringstekst({ nye, borte }) {
  return [nye.length && `Ikke satt opp på bane: ${lag(nye)}.`, borte.length && `Ikke lenger med: ${lag(borte)}.`].filter(Boolean).join(' ');
}

export function styrTeknikk() {
  const { grupper } = tilstand.okt.teknikk, e = endret(grupper, pameldte()), ulik = e.nye.length + e.borte.length;
  const lenke = (href, tekst, under) => `<a class="valg" href="${href}"><span class="vokser"><strong>${tekst}</strong><br><span class="dempet liten">${under}</span></span>${ikon('videre')}</a>`;
  return `${topp('Teknikk', 'Pågår nå', '#styr')}
  <p class="dempet">Spillerne flytter seg selv mellom banene. Dette er oppsettet de startet med.</p>
  ${grupper.map(g => `<section class="stabel"><h2>${ovelse(g.ovelse)}</h2>${baneliste(g)}</section>`).join('')}
  ${ulik ? `<section class="kort stabel"><p class="varsel">${endringstekst(e)}</p><button class="knapp" data-gjor="oppdaterTeknikk">Oppdater banene</button><p class="dempet liten">Nye går inn på den nederste banen i kategorien. De andre blir stående, men mangler noen motspiller, rykker de under opp.</p></section>` : ''}
  <div class="stabel">${ovelseslenke(tilstand.okt)}${lenke('#pameldte', 'Spillere', 'Legg til, flytt eller ta ut')}${lenke('#teknikkbytt', 'Bytt om på banene', 'Bytt plass på to spillere')}</div>
  <div class="bunn"><a class="knapp hoved" href="#teknikkslutt">Avslutt og registrer</a><button class="knapp fare" data-gjor="avbrytSone" data-id="teknikk">Avbryt uten å lagre</button></div>`;
}

let bytte = null;
export function teknikkbytt(_, ny) {
  const nei = pagar('Bytt om på banene');
  if (nei) return nei;
  const fra = tilstand.okt.teknikk.grupper;
  // Har noen andre endret banene i mellomtiden, begynner vi på nytt.
  if (ny || !bytte || bytte.fra !== JSON.stringify(fra)) bytte = { fra: JSON.stringify(fra), til: fra, valgt: null };
  const { til, valgt } = bytte;
  return `${topp('Bytt om på banene', 'Teknikk', '#styr/teknikk')}
  <p class="dempet">${valgt ? `Trykk på den som skal bytte plass med ${esc(navn(valgt))}.` : 'Trykk på to spillere i samme kategori for å la dem bytte plass.'}</p>
  ${til.map(g => `<section class="stabel"><h2 class="teknikktekst">${ovelse(g.ovelse)}</h2>${g.baner.map(b => `<h3>${medPlass(g, b.bane)}</h3><div class="tolag">${b.spillere.map(id => `<button class="valg byttvalg" data-gjor="teknikkVelg" data-id="${esc(id)}" aria-pressed="${id === valgt}">${esc(navn(id))}</button>`).join('')}</div>`).join('')}</section>`).join('')}
  <div class="bunn"><button class="knapp hoved" data-gjor="teknikkLagreBytte" ${til === fra || JSON.stringify(til) === bytte.fra ? 'disabled' : ''}>Lagre</button></div>`;
}

// ---------- Registrere hvor de endte ----------
// Rekkefølgen lagres på telefonen underveis, så den ikke går tapt om skjermen låses.
const rekker = () => {
  const { id, teknikk: t } = tilstand.okt, lagret = hentRekker(id);
  return Object.fromEntries(t.grupper.map(g => [g.ovelse, (lagret[g.ovelse] ?? []).filter(x => g.baner.some(b => b.spillere.includes(x)))]));
};
const antall = g => g.baner.reduce((s, b) => s + b.spillere.length, 0);

export function teknikkslutt() {
  const nei = pagar('Hvor endte de?');
  if (nei) return nei;
  const { grupper } = tilstand.okt.teknikk, r = rekker(), e = endret(grupper, pameldte());
  const halvferdig = grupper.some(g => r[g.ovelse].length && r[g.ovelse].length < antall(g)), noen = grupper.some(g => r[g.ovelse].length);
  return `${topp('Hvor endte de?', 'Teknikk', '#styr/teknikk')}
  <p>Trykk på spillerne i rekkefølge. Start med dem på den øverste banen, (1), og gå nedover. Hvem du tar først på samme bane, har ingenting å si.</p>
  ${e.nye.length + e.borte.length ? `<p class="kort varsel">${endringstekst(e)} Gå tilbake og oppdater banene før du registrerer.</p>` : ''}
  ${grupper.map(g => {
    const rekke = r[g.ovelse], slutt = sluttbaner(g, rekke), neste = g.baner.flatMap(b => b.spillere.map(() => b.bane))[rekke.length];
    return `<section class="stabel"><div class="rad"><h2 class="vokser teknikktekst">${ovelse(g.ovelse)}</h2><span class="dempet liten">${rekke.length} av ${antall(g)}</span></div>
      <h3>${neste ? `Hvem endte på ${medPlass(g, neste)}?` : 'Alle er registrert'}</h3>
      <div class="stabel">${g.baner.flatMap(b => b.spillere).map(id => `<button class="valg teknikkvalg" data-gjor="teknikkPlasser" data-id="${esc(id)}" data-ovelse="${g.ovelse}" aria-pressed="${slutt.has(id)}"><span class="vokser">${esc(navn(id))}</span><span class="banenr teknikktekst">${slutt.has(id) ? banenavn(g, slutt.get(id)) : ''}</span></button>`).join('')}</div>
      ${rekke.length ? `<button class="knapp" data-gjor="teknikkAngre" data-id="${g.ovelse}">Angre siste</button>` : ''}</section>`;
  }).join('')}
  <div class="bunn">${halvferdig ? '<p class="dempet liten midt">Alle i kategorien må registreres før du kan fullføre.</p>' : ''}
    <button class="knapp hoved" data-gjor="teknikkFullfor" ${!noen || halvferdig ? 'disabled' : ''}>Fullfør</button></div>`;
}

// ---------- Knapper ----------
const lagreTeknikk = felter => data.lagreOkt(tilstand.okt.id, { teknikk: { ...tilstand.okt.teknikk, ...felter } });

export async function startTeknikkNaa() {
  const plan = settOpp(pameldte(), baner(), rating);
  if (plan.feil) throw brukerfeil(plan.feil);
  krevAlene();
  await data.lagreOkt(tilstand.okt.id, { ...laasBaner(tilstand.okt), apen: false, teknikk: { status: 'spiller', siste: false, grupper: plan.grupper } });
}

export const teknikkValg = {
  startTeknikk: el => lagre(el, async () => {
    await startTeknikkNaa();
    toast('Teknikk er i gang');
  }),
  oppdaterTeknikk: el => lagre(el, async () => {
    const ny = oppdater(tilstand.okt.teknikk.grupper, pameldte(), baner());
    if (!ny.grupper.length) throw brukerfeil('Det er ingen spillere igjen. Bruk Avbryt uten å lagre.');
    await lagreTeknikk({ grupper: ny.grupper });
    toast(ny.uten.length ? `Ingen ledig bane eller motspiller til ${og(ny.uten.map(navn))}` : 'Banene er oppdatert');
  }),
  teknikkVelg: el => {
    const { id } = el.dataset, { valgt, til } = bytte, gruppe = x => til.find(g => g.baner.some(b => b.spillere.includes(x)));
    if (valgt && valgt !== id && gruppe(valgt) !== gruppe(id)) { toast('De er i ulike kategorier. Bytt aktivitet under Spillere i stedet.'); bytte.valgt = null; }
    else if (valgt) { if (valgt !== id) bytte.til = bytt(til, valgt, id); bytte.valgt = null; }
    else bytte.valgt = id;
    tilstand.tegn();
  },
  teknikkLagreBytte: async el => {
    if (!await lagre(el, () => lagreTeknikk({ grupper: bytte.til }))) return;
    toast('Banene er endret');
    location.hash = '#styr/teknikk';
  },
  teknikkPlasser: el => {
    const r = rekker(), { id, ovelse: o } = el.dataset;
    if (!r[o].includes(id)) r[o].push(id);
    settRekker(tilstand.okt.id, r);
    tilstand.tegn();
  },
  teknikkAngre: el => {
    const r = rekker();
    r[el.dataset.id].pop();
    settRekker(tilstand.okt.id, r);
    tilstand.tegn();
  },
  teknikkFullfor: () => {
    const { okt } = tilstand, { grupper } = okt.teknikk, r = rekker(), uten = grupper.filter(g => !r[g.ovelse].length);
    dialog(`<h2>Fullføre Teknikk?</h2><p>Ny rating lagres for alle som er registrert.</p>
      ${uten.length ? `<p class="varsel">${og(uten.map(g => ovelse(g.ovelse)))} er ikke registrert, og gir ingen rating.</p>` : ''}
      <button class="knapp hoved" type="submit">Fullfør og vis resultatet</button>`, async () => {
      await data.avsluttTeknikk(okt.id, Object.values(r).flat(), spiller => resultat(grupper, r, spiller));
      location.hash = '#teknikkbane';
    });
  },
};
