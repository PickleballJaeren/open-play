// Admin: endre hvem som står hvor. #bytt/sone gjelder runden som pågår, #oppsett/sone gjelder runde 1 før start.
import { esc, topp, toast, dialog, lagre, brukerfeil } from './ui.js';
import { tilstand } from './tilstand.js';
import { data } from './data.js';
import { sonenavn, banenumre } from './pamelding.js';
import { laasBaner } from './autobaner.js';
import { taGruppen } from './skjerm-grupper.js';
import { navn, og, velgSpiller } from './skjerm-pamelding.js';
import { NAVN, runderI, trekk, hindring } from './neste-runde.js';
import { byttSpillere, lagreBytte, sammeOppsett, apneKamper, byttUt, strykFor, erFerdig, res, alle } from './runde.js';
import { banerI, flyttbare, flyttSpiller, byttPlass } from './nivaspill.js';

const bareAdmin = tittel => `${topp(tittel, 'Bare for admin')}<p>Lås opp admin på forsiden for å se denne siden.</p>`;
const pameldtI = sone => tilstand.pameldte.filter(p => p.sone === sone).map(p => p.id);

/** Neste runde, eller en feil som forklarer hvorfor den ikke kan settes opp. */
export function krevRunde(sone) {
  const runde = trekk(sone);
  if (!runde) throw brukerfeil(hindring(sone) ?? 'Parene og gruppene går ikke opp på banene. Flytt en spiller til Miks meg.');
  return runde;
}

// utkast: { sone, start, fra, til, valgt, grunnlag }. start er true før runde 1.
let utkast = null;

function skjerm(tittel, under, tilbake) {
  const { sone, fra, til, valgt, start } = utkast, niva = sone === 'niva';
  const knapp = id => `<button class="valg byttvalg" data-gjor="byttVelg" data-id="${esc(id)}" aria-pressed="${id === valgt}">${esc(navn(id))}</button>`;
  const baner = niva ? banerI(til).map(b => ({ ...b, html: `<div class="tolag">${b.ider.map(knapp).join('')}</div>` }))
    : til.kamper.map(k => ({ bane: k.bane, kamper: [k], html: `<div class="tolag">${k.a.map(knapp).join('')}</div><p class="dempet liten midt">mot</p><div class="tolag">${k.b.map(knapp).join('')}</div>` }));
  const merke = b => {
    if (start) return '';
    const gml = fra.kamper.filter(k => k.bane === b.bane), endret = gml.length !== b.kamper.length || gml.some((k, i) => [...k.a, ...k.b].join() !== [...b.kamper[i].a, ...b.kamper[i].b].join());
    return endret ? `<span class="varsel liten">${gml.some(k => res(fra, k)) ? 'Poengene må føres på nytt' : 'Endret'}</span>` : '';
  };
  const nye = start ? [] : pameldtI(sone).filter(id => !alle(til).includes(id));
  const gruppe = (navnet, ider) => (ider.length ? `<section class="stabel"><h2>${navnet}</h2><div class="tolag">${ider.map(knapp).join('')}</div></section>` : '');
  const urort = til === fra;
  return `${topp(tittel, under, tilbake)}
  <p class="dempet">Trykk på to spillere for å la dem bytte plass${start ? '' : ', eller på én for å se hva du kan gjøre'}.${sone === 'sosial' && tilstand.okt.delt ? ' Bytter du mellom to grupper, gjelder det bare denne runden.' : ''}</p>
  ${baner.map(b => `<section class="stabel"><div class="rad"><h2 class="vokser">Bane ${b.bane}</h2>${merke(b)}</div>${b.html}</section>`).join('')}
  ${gruppe(niva ? 'Venter' : 'Hviler', til.hviler)}${gruppe('Nye, ikke med ennå', nye)}
  <div class="bunn festet">${valgt ? handlinger(nye) : start ? `<button class="knapp hoved" data-gjor="oppsettStart">Start runde 1</button><button class="knapp" data-gjor="oppsettNytt">Sett opp på nytt</button>`
    : `<button class="knapp hoved" data-gjor="byttLagre" ${urort ? 'disabled' : ''}>Lagre</button>`}</div>`;
}

/** Det admin kan gjøre med spilleren som er valgt. */
function handlinger(nye) {
  const { sone, til, valgt, start } = utkast, paBane = !til.hviler.includes(valgt) && !nye.includes(valgt);
  const baner = sone === 'niva' ? flyttbare(til, valgt) : [];
  return `<p class="midt"><strong>${esc(navn(valgt))}</strong><br><span class="dempet liten">Trykk på ${nye.includes(valgt) ? 'den som skal ut' : 'en annen for å bytte plass'}, eller velg:</span></p>
  ${paBane && !start ? '<div class="tolag"><button class="knapp" data-gjor="byttUt">Bytt ut</button><button class="knapp" data-gjor="byttAv">Meld av</button></div>' : ''}
  ${baner.length ? `<div class="tolag">${baner.map(b => `<button class="knapp" data-gjor="flyttTil" data-id="${b}">${paBane ? 'Flytt til' : 'Sett inn på'} bane ${b}</button>`).join('')}</div>` : ''}
  <button class="knapp" data-gjor="byttAngre">Avbryt</button>`;
}

export function bytt(sone, ny) {
  const { admin, runder, spillere, pameldte, okt } = tilstand;
  if (!admin) return bareAdmin('Endre banene');
  const r = runder && spillere && pameldte && NAVN[sone] ? runderI(sone).at(-1) : null;
  if (!r || okt?.[sone]?.status !== 'spiller') return `${topp('Endre banene', '', '#styr')}<p>Ingen runde pågår.</p>`;
  if (erFerdig(r)) return `${topp('Endre banene', `Runde ${r.nr}`, `#styr/${sone}`)}<p>Runden er ferdig. Banene kan endres igjen når neste runde har startet.</p>`;
  // Har noen andre endret banene, begynner vi på nytt med det som gjelder nå. Nye poeng beholder utkastet.
  if (ny || !utkast || utkast.start || utkast.sone !== sone || utkast.fra.id !== r.id || !sammeOppsett(r, utkast.fra)) utkast = { sone, start: false, fra: r, til: r, valgt: null };
  else if (r !== utkast.fra) { if (utkast.til === utkast.fra) utkast.til = r; utkast.fra = r; }
  return skjerm('Endre banene', `${NAVN[sone]}, runde ${r.nr}`, `#styr/${sone}`);
}

export function oppsett(sone, ny) {
  const { admin, okt, runder, spillere, pameldte } = tilstand;
  if (!admin) return bareAdmin('Banene i runde 1');
  if (!okt || !runder || !spillere || !pameldte || !['niva', 'sosial'].includes(sone)) return `${topp('Banene i runde 1', '', '#styr')}<p class="laster">Henter …</p>`;
  if (okt[sone]) return `${topp('Banene i runde 1', '', '#styr')}<p>${NAVN[sone]} er alt startet.</p>`;
  const nei = hindring(sone);
  if (nei) return `${topp('Banene i runde 1', '', '#styr')}<p class="varsel">${nei}</p>`;
  // Kommer eller går noen mens admin ser på, settes banene opp på nytt.
  const grunnlag = JSON.stringify([okt.id, pameldte.filter(p => p.sone === sone).map(p => [p.id, p.med]), banenumre(okt.fordeling)[sone], okt.format, okt.grupper ?? []]);
  if (ny || !utkast?.start || utkast.sone !== sone || utkast.grunnlag !== grunnlag) {
    const til = trekk(sone);
    if (!til) return `${topp('Banene i runde 1', '', '#styr')}<p class="varsel">Parene og gruppene går ikke opp på banene. Flytt en spiller til Miks meg.</p>`;
    if (!ny && utkast?.start && utkast.sone === sone) toast('Påmeldingen er endret, så banene er satt opp på nytt');
    utkast = { sone, start: true, fra: til, til, valgt: null, grunnlag };
  }
  return skjerm('Banene i runde 1', `${NAVN[sone]}, ikke startet`, '#styr');
}

// ---------- Bytte ut ----------

/** Alle som ikke er på en bane nå, med dem som hviler eller nettopp er kommet øverst. */
function velgInn(sone, ut) {
  const r = runderI(sone).at(-1), opptatt = [...new Set([ut, ...r.kamper.filter(k => !res(r, k)).flatMap(k => [...k.a, ...k.b, k.hviler])])];
  const forst = new Map([...pameldtI(sone).filter(id => !opptatt.includes(id)).map(id => [id, 'Påmeldt, ikke på bane']), ...r.hviler.map(id => [id, sone === 'niva' ? 'Venter nå' : 'Hviler nå'])]);
  const annen = id => {
    const p = tilstand.pameldte.find(x => x.id === id);
    return p && p.sone !== sone ? `Påmeldt ${sonenavn(p.sone, tilstand.okt)}` : null;
  };
  velgSpiller(`Hvem går inn for ${esc(navn(ut))}?`, opptatt, annen, inn => bekreftBytte(sone, ut, inn), forst);
}

function bekreftBytte(sone, ut, inn) {
  const r = runderI(sone).at(-1), apne = apneKamper(r, ut);
  if (!apne.length) throw brukerfeil(`${navn(ut)} har ingen kamper igjen i denne runden.`);
  const fort = sone === 'niva' && r.kamper.some(k => res(r, k) && [...k.a, ...k.b].includes(ut));
  dialog(`<h2>${esc(navn(inn))} inn for ${esc(navn(ut))}?</h2>
    <p>Bane ${apne[0].bane}. Kampen fortsetter fra samme stilling, og ${sone === 'niva' ? 'teller for' : 'poengene går til'} ${esc(navn(inn))}.${fort ? ` Kampene som alt er ført, står på ${esc(navn(ut))}.` : ''}</p>
    <label class="kryss kort"><input type="checkbox" name="ferdig" checked><span>${esc(navn(ut))} er ferdig for i dag og meldes av</span></label>
    <button class="knapp hoved" type="submit">Bytt ut</button>`, async f => {
    const { okt, kart } = tilstand, avmeld = f.ferdig.checked;
    if (!kart[inn]) await data.meldPa(okt.id, inn, { sone, maate: sone === 'sosial' ? 'miks' : null, ovelse: null, med: [] }, navn);
    await data.endreRunde(okt.id, r.id, naa => byttUt(naa, ut, inn));
    if (sone === 'sosial') await taGruppen(ut, inn);
    if (avmeld && kart[ut]) await data.meldPa(okt.id, ut, null, navn);
    toast(`${navn(inn)} er inne på bane ${apne[0].bane}`);
  });
}

/** Aktiviteten der spilleren har en kamp som ikke er ført, eller undefined. */
export const spillerNaa = id => ['sosial', 'niva'].find(s => tilstand.okt?.[s]?.status === 'spiller' && runderI(s).length && apneKamper(runderI(s).at(-1), id).length);

/**
 * Når admin melder av en som er på en bane, må noen ta plassen eller kampen strykes.
 * Gir false når spilleren ikke er på en bane, så vanlig avmelding brukes i stedet.
 */
export function avPaBane(id) {
  const sone = spillerNaa(id);
  if (!sone || !tilstand.admin) return false;
  const r = runderI(sone).at(-1), apne = apneKamper(r, id), strykes = apne.filter(k => k.hviler !== id).length;
  const med = tilstand.pameldte.find(p => p.id === id)?.med ?? [];
  const form = dialog(`<h2>${esc(navn(id))} er på bane ${apne[0].bane}</h2>
    <p>Hva skal skje med ${apne.length === 1 ? 'kampen' : `de ${apne.length} kampene som er igjen`}?</p>
    ${med.length ? `<p class="dempet">${esc(og(med.map(navn)))} går over til Miks meg fra neste runde.</p>` : ''}
    <button class="knapp hoved" type="button" data-inn>Sett inn en annen</button>
    <button class="knapp fare" type="submit">Stryk ${strykes === 1 ? 'kampen' : `${strykes} kamper`} og meld av</button>
    <p class="dempet liten">De andre banene spiller videre. ${sone === 'sosial' ? 'Alle fire får hvilepoeng.' : 'Strøkne kamper teller ikke i ratingen.'}</p>`, async () => {
    await data.endreRunde(tilstand.okt.id, r.id, naa => strykFor(naa, id));
    if (tilstand.kart[id]) await data.meldPa(tilstand.okt.id, id, null, navn);
    toast(`${navn(id)} er meldt av`);
  });
  form.querySelector('[data-inn]').onclick = () => velgInn(sone, id);
  return true;
}

/** Den valgte skal ut av runden. Endringer som ikke er lagret, må lagres først. */
function gaar(videre) {
  const { valgt, til, fra } = utkast;
  if (til !== fra) { toast('Lagre endringene først.'); return; }
  if (!apneKamper(fra, valgt).length) { toast(`${navn(valgt)} har ingen kamper igjen i denne runden.`); return; }
  utkast.valgt = null;
  tilstand.tegn();
  videre(valgt);
}

// ---------- Knapper ----------
export const endreValg = {
  byttVelg: el => {
    const { id } = el.dataset, { valgt, til, sone, start } = utkast;
    if (!valgt || valgt === id) { utkast.valgt = valgt ? null : id; tilstand.tegn(); return; }
    // En som ikke er med i runden, kan bare komme inn ved å ta over for noen.
    const ute = start ? [] : [valgt, id].filter(x => !alle(til).includes(x));
    utkast.valgt = null;
    if (ute.length === 2 || (ute.length && til.hviler.includes(ute[0] === id ? valgt : id))) toast('Trykk på en spiller som er på en bane.');
    else if (ute.length) {
      if (til !== utkast.fra) toast('Lagre endringene først, og sett så inn den nye.');
      else try { bekreftBytte(sone, ute[0] === id ? valgt : id, ute[0]); } catch (e) { toast(e.message); }
    } else utkast.til = (sone === 'niva' ? byttPlass : byttSpillere)(til, valgt, id);
    tilstand.tegn();
  },
  byttAngre: () => { utkast.valgt = null; tilstand.tegn(); },
  flyttTil: el => {
    utkast.til = flyttSpiller(utkast.til, utkast.valgt, Number(el.dataset.id));
    utkast.valgt = null;
    tilstand.tegn();
  },
  byttUt: () => gaar(id => velgInn(utkast.sone, id)),
  byttAv: () => gaar(avPaBane),
  byttLagre: async el => {
    const { sone, fra, til } = utkast;
    if (!await lagre(el, () => data.endreRunde(tilstand.okt.id, fra.id, r => lagreBytte(r, fra, til)))) return;
    toast('Banene er endret');
    location.hash = `#styr/${sone}`;
  },
  oppsettNytt: () => { utkast = null; tilstand.tegn(); },
  oppsettStart: async el => {
    const { sone, til } = utkast;
    if (!await lagre(el, () => data.startSone(tilstand.okt.id, til, laasBaner(tilstand.okt)))) return;
    toast(`${NAVN[sone]} er i gang`);
    location.hash = `#styr/${sone}`;
  },
};
