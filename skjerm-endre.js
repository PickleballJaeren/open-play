// Admin: endre hvem som står hvor. #bytt/sone gjelder runden som pågår, #oppsett/sone gjelder runde 1 før start.
import { esc, topp, toast, dialog, lagre, brukerfeil } from './ui.js';
import { tilstand } from './tilstand.js';
import { data } from './data.js';
import { sonenavn, endringer } from './pamelding.js';
import { laasBaner, numreI } from './autobaner.js';
import { taGruppen } from './skjerm-grupper.js';
import { navn, og, velgSpiller } from './skjerm-pamelding.js';
import { NAVN, runderI, trekk, hindring, krevAlene, stopp } from './neste-runde.js';
import { byttSpillere, lagreBytte, sammeOppsett, apneKamper, byttUt, strykFor, erFerdig, res, alle } from './runde.js';
import { banerI, baneneNaa, gjenstar, flyttbare, flyttSpiller, byttPlass, byttInn } from './nivaspill.js';
import { apneGaar, venterNiva } from './skjerm-underveis.js';

const bareAdmin = tittel => `${topp(tittel, 'Bare for admin')}<p>Lås opp admin på forsiden for å se denne siden.</p>`;
const pameldtI = sone => tilstand.pameldte.filter(p => p.sone === sone).map(p => p.id);

/** Neste runde, eller en feil som forklarer hvorfor den ikke kan settes opp. */
export function krevRunde(sone) {
  if (stopp(sone) === 'finale') throw brukerfeil('Se på banene under Klar for finalerundene først.');
  const runde = trekk(sone);
  if (!runde) throw brukerfeil(hindring(sone) ?? 'Parene og gruppene går ikke opp på banene. Flytt en spiller til Miks meg.');
  return runde;
}

// utkast: { sone, start, fra, til, valgt, grunnlag }. start er true før runde 1.
let utkast = null;

function skjerm(tittel, under, tilbake) {
  const { sone, fra, til, valgt, start } = utkast, niva = sone === 'niva';
  const knapp = id => `<button class="valg byttvalg" data-gjor="byttVelg" data-id="${esc(id)}" aria-pressed="${id === valgt}">${esc(navn(id))}</button>`;
  const baner = niva ? baneneNaa(til).map(b => ({ ...b, html: `<div class="tolag">${b.ider.map(knapp).join('')}</div>` }))
    : til.kamper.map(k => ({ bane: k.bane, kamper: [k], html: `<div class="tolag">${k.a.map(knapp).join('')}</div><p class="dempet liten midt">mot</p><div class="tolag">${k.b.map(knapp).join('')}</div>` }));
  const merke = b => {
    if (start) return '';
    const gml = fra.kamper.filter(k => k.bane === b.bane), endret = gml.length !== b.kamper.length || gml.some((k, i) => [...k.a, ...k.b].join() !== [...b.kamper[i].a, ...b.kamper[i].b].join());
    return endret ? `<span class="varsel liten">${niva ? 'Endret, nye kamper' : gml.some(k => res(fra, k)) ? 'Poengene må føres på nytt' : 'Endret'}</span>` : '';
  };
  const paa = niva ? [...baneneNaa(til).flatMap(b => b.ider), ...til.hviler] : alle(til), nye = start ? [] : pameldtI(sone).filter(id => !paa.includes(id));
  const gruppe = (navnet, ider) => (ider.length ? `<section class="stabel"><h2>${navnet}</h2><div class="tolag">${ider.map(knapp).join('')}</div></section>` : '');
  const urort = til === fra;
  return `${topp(tittel, under, tilbake)}
  <p class="dempet">Trykk på to spillere for å la dem bytte plass${start ? '' : ', eller på én for å se hva du kan gjøre'}.${sone === 'sosial' && tilstand.okt.delt ? ' Bytter du mellom to nivåer, gjelder det bare denne runden.' : ''}</p>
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
  else if (r !== utkast.fra) {
    // I Nivåspill lages kampene etter hvor mange som er spilt. Kommer det et resultat på en bane admin har endret, må han se på nytt.
    const endret = new Set(utkast.til.kamper.filter(k => !utkast.fra.kamper.includes(k)).map(k => k.bane)), nytt = Object.keys(r.resultat).some(n => !utkast.fra.resultat[n] && endret.has(Number(n.split('-')[0])));
    if (utkast.til === utkast.fra || (sone === 'niva' && nytt)) { if (utkast.til !== utkast.fra) toast('Det ble ført et resultat, så endringene er tatt bort'); utkast.til = r; }
    utkast.fra = r;
  }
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
  const grunnlag = JSON.stringify([okt.id, pameldte.filter(p => p.sone === sone).map(p => [p.id, p.med]), numreI(okt)[sone], okt.format, okt.grupper ?? [], okt.dynamisk ?? null]);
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
export function velgInn(sone, ut, valg = null) {
  const r = runderI(sone).at(-1), niva = sone === 'niva';
  // I Nivåspill kan også en fra en bane med fem ta plassen, så lenge det er kamper igjen der.
  const fem = niva ? baneneNaa(r).filter(b => b.ider.length === 5 && gjenstar(r, b.bane) && !b.ider.includes(ut)) : [], kan = new Set(fem.flatMap(b => b.ider));
  const opptatt = [...new Set([ut, ...r.kamper.filter(k => !res(r, k)).flatMap(k => [...k.a, ...k.b, k.hviler])])].filter(id => !kan.has(id));
  const venter = niva ? venterNiva(r) : pameldtI(sone).filter(id => !opptatt.includes(id));
  const forst = new Map([...venter.map(id => [id, 'Påmeldt, ikke på bane']), ...r.hviler.map(id => [id, niva ? 'Venter nå' : 'Hviler nå']), ...fem.flatMap(b => b.ider.map(id => [id, `På bane ${b.bane} med fem`]))]);
  const annen = id => {
    const p = tilstand.pameldte.find(x => x.id === id);
    return p && p.sone !== sone ? `Påmeldt ${sonenavn(p.sone, tilstand.okt)}` : null;
  };
  velgSpiller(`Hvem går inn for ${esc(navn(ut))}?`, opptatt, annen, inn => bekreftBytte(sone, ut, inn, valg), forst);
}

function bekreftBytte(sone, ut, inn, valg = null) {
  const niva = sone === 'niva', r = runderI(sone).at(-1), apne = apneKamper(r, ut), fra = niva && baneneNaa(r).find(b => b.ider.includes(inn));
  if (!apne.length) throw brukerfeil(`${navn(ut)} har ingen kamper igjen i denne runden.`);
  const fort = sone === 'niva' && r.kamper.some(k => res(r, k) && [...k.a, ...k.b].includes(ut));
  dialog(`<h2>${esc(navn(inn))} inn for ${esc(navn(ut))}?</h2>
    <p>Bane ${apne[0].bane}. ${niva ? `Kampene uten resultat lages på nytt med ${esc(navn(inn))}.${fort ? ` De som er spilt, står på ${esc(navn(ut))}.` : ''}${fra && gjenstar(r, fra.bane) ? ` De fire andre på bane ${fra.bane} får nye kamper.` : ''}` : `Kampen fortsetter fra samme stilling, og poengene går til ${esc(navn(inn))}.`}</p>
    ${valg ? '' : `<label class="kryss kort"><input type="checkbox" name="ferdig" checked><span>${esc(navn(ut))} er ferdig for i dag og meldes av</span></label>`}
    <button class="knapp hoved" type="submit">Bytt ut</button>`, async f => {
    const { okt, kart } = tilstand, avmeld = valg || f.ferdig.checked;
    if (!kart[inn]) await data.meldPa(okt.id, inn, { sone, maate: sone === 'sosial' ? 'miks' : null, ovelse: null, med: [] }, navn);
    await data.endreRunde(okt.id, r.id, naa => { if (!niva) return byttUt(naa, ut, inn); const { kamper, hviler, resultat } = byttInn(naa, ut, inn); return { kamper, hviler, resultat }; });
    if (sone === 'sosial') await taGruppen(ut, inn);
    if (avmeld && kart[ut]) await data.meldPa(okt.id, ut, valg, navn);
    toast(`${navn(inn)} er inne på bane ${apne[0].bane}`);
    if (location.hash.startsWith('#gaar')) location.hash = '#styr/niva';
  });
}

/** Aktiviteten der spilleren har en kamp som ikke er ført, eller undefined. */
export const spillerNaa = id => ['sosial', 'niva'].find(s => tilstand.okt?.[s]?.status === 'spiller' && runderI(s).length && apneKamper(runderI(s).at(-1), id).length);

/**
 * Når admin melder av en som er på en bane, må noen ta plassen eller kampen strykes.
 * Gir false når spilleren ikke er på en bane, så vanlig avmelding brukes i stedet.
 */
export function avPaBane(id, valg = null) {
  const sone = spillerNaa(id);
  if (!sone || !tilstand.admin) return false;
  if (valg) endringer(tilstand.kart, id, valg, navn, true);   // stopper et ugyldig valg før banen endres
  if (sone === 'niva') { document.getElementById('dialog').close(); apneGaar(id, valg); return true; }
  const r = runderI(sone).at(-1), apne = apneKamper(r, id), strykes = apne.filter(k => k.hviler !== id).length;
  const med = tilstand.pameldte.find(p => p.id === id)?.med ?? [];
  const form = dialog(`<h2>${esc(navn(id))} er på bane ${apne[0].bane}</h2>
    <p>Hva skal skje med ${apne.length === 1 ? 'kampen' : `de ${apne.length} kampene som er igjen`}?</p>
    ${med.length ? `<p class="dempet">${esc(og(med.map(navn)))} går over til Miks meg fra neste runde.</p>` : ''}
    <button class="knapp hoved" type="button" data-inn>Sett inn en annen</button>
    <button class="knapp fare" type="submit">Stryk ${strykes === 1 ? 'kampen' : `${strykes} kamper`} og meld av</button>
    <p class="dempet liten">De andre banene spiller videre. Alle fire får hvilepoeng.</p>`, async () => {
    await data.endreRunde(tilstand.okt.id, r.id, naa => strykFor(naa, id));
    if (tilstand.kart[id]) await data.meldPa(tilstand.okt.id, id, valg, navn);
    toast(valg ? `${navn(id)} har byttet aktivitet` : `${navn(id)} er meldt av`);
  });
  form.querySelector('[data-inn]').onclick = () => velgInn(sone, id, valg);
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
    } else try { utkast.til = (sone === 'niva' ? byttPlass : byttSpillere)(til, valgt, id); } catch (e) { toast(e.message); }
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
    if (!await lagre(el, async () => { krevAlene(); await data.startSone(tilstand.okt.id, til, laasBaner(tilstand.okt)); })) return;
    toast(`${NAVN[sone]} er i gang`);
    location.hash = `#styr/${sone}`;
  },
};
