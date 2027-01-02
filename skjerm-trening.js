// Admin: åpne og endre treningen, og fordele baner mellom aktivitetene.
import { esc, topp, toast, dialog, lagre, brukerfeil } from './ui.js';
import { tilstand } from './tilstand.js';
import { hentForrige, settForrige } from './lager.js';
import { data } from './data.js';
import { bestemt, egetValg, erStartet, planfeil, etterTabell } from './deler.js';
import { TESTER } from './tester.js';
import { banerUt, nyeNumre } from './underveis.js';
import { endreNaa, pagaende } from './skjerm-underveis.js';
import { passerIkke, numreI } from './autobaner.js';
import { SONER, OVELSER, treningsfeil, ibruk, lokalDato, tell, foreslaBaner, sonestatus, banenumre, banetekst, sumBaner, sonenavn, datotekst } from './pamelding.js';
import { banestorrelser, poengMedFem, uavgjort } from './nivaspill.js';
import { runderI } from './neste-runde.js';
import { DYNAMISK, FASER, planDynamisk } from './dynamisk.js';
import { foreslaGruppebaner, storrelser, gruppebaner, gruppenavn, MAKS_GRUPPER } from './nivagrupper.js';

const FORMAT = { niva: 'poeng', poengNiva: 15, poengSosial: 15 };
const RUNDER = [[2, '6 runder<small>2 + 2 + 2</small>'], [3, '9 runder<small>3 + 3 + 3</small>']];
const TESTVALG = TESTER.map(t => t.id);
export const ANTALL = 2;   // forslag første gang
const bareAdmin = tittel => `${topp(tittel, 'Bare for admin')}<p>Lås opp admin på forsiden for å se denne siden.</p>`;

// ---------- Åpne og endre ----------
/** Skjemaet for en trening. t og p2 er det som står i feltene for del 1 og del 2. */
export function treningsskjema(t, p2, { deler, laast = false, sistDel = false }) {
  return `<form class="stabel" id="treningsskjema">
    <div><label for="dato">Dato</label><input id="dato" type="date" value="${esc(t.dato)}"></div>
    <div class="tre"><div><label for="fra">Fra</label><input id="fra" type="time" value="${esc(t.fra)}"></div>
      <div><label for="til">Til</label><input id="til" type="time" value="${esc(t.til)}"></div>
      <div><label for="antallbaner">Baner</label><input id="antallbaner" type="number" inputmode="numeric" min="1" max="20" value="${esc(t.baner)}"></div></div>
    ${sistDel ? '<input type="hidden" name="deler" value="1">' : ''}
    ${delskjema(1, t, laast, sistDel ? 'Del 2' : null, sistDel ? null : deler)}
    ${sistDel ? '' : delskjema(2, p2, false, 'Del 2')}
  </form>`;
}
export const TOMT = { delt: false, felles: false, dynamisk: null, etter: 'allround', utenRating: false, soner: [], ovelser: OVELSER.map(o => o.id), tester: TESTVALG };

export function trening() {
  const { admin, okt } = tilstand;
  if (!admin) return bareAdmin('Trening');
  if (okt === undefined) return `${topp('Trening', 'Admin')}<p class="laster">Henter …</p>`;
  if (!okt) return `${topp('Trening', 'Admin')}<p>Ingen trening er lagt ut.</p><a class="knapp" href="#ny">Legg ut trening</a>`;
  const okt2 = tilstand.okt2 ?? null, f = hentForrige();
  return `${topp('Dag, tid og aktiviteter', datotekst(okt.dato), '#styr')}
  ${treningsskjema(okt, okt2 ?? { valg: 'admin', antallTester: ANTALL, ...f.del2, ...TOMT }, { deler: okt2 ? 2 : 1, laast: erStartet(okt), sistDel: okt.del === 2 })}
  <div class="bunn"><button class="knapp hoved" data-gjor="lagreTrening">Lagre</button></div>`;
}
/** To eller flere valg ved siden av hverandre. */
const radio = (navn, valg, naa, laast) => `<div class="velgere">${valg.map(([v, tekst]) => `<label><input type="radio" name="${navn}" value="${v}" ${String(naa) === String(v) ? 'checked' : ''} ${laast ? 'disabled' : ''}>${tekst}</label>`).join('')}</div>`;

/** Planen for én del. Hvilke felter som vises, styres av valgene i styles.css. Er delen i gang, kan ikke valg endres. */
function delskjema(d, o, laast, tittel, deler = null) {
  const admin = o.valg === 'admin', kryss = (navn, liste, valgt, type = 'checkbox') => liste.map(x => `<label class="kryss"><input type="${type}" name="${navn}" value="${x.id}" ${valgt.includes(x.id) ? 'checked' : ''}>${x.navn}</label>`).join('');
  return `<fieldset class="kort del del${d}"><legend><span class="${tittel ? '' : 'baretodelt'}">${tittel ?? 'Del 1'}</span></legend>
    <h3>Aktiviteter</h3><div class="aktiviteter">${kryss(`soner${d}`, SONER, o.soner)}</div>
    <p class="dempet liten bareadmin">Velg én for alle, eller flere hvis du vil fordele spillerne. Velger du ingen, ser spillerne at planen kommer senere.</p>
    <details class="tilpass"><summary><span class="vokser">Tilpass<br><small id="tilpass${d}">${tilpasstekst(o, deler)}</small></span></summary><div class="tilpassinne">
    ${deler === null ? '' : `<h3>Hvor mange deler har treningen?</h3>${radio('deler', [[1, 'Én del'], [2, 'To deler']], deler)}`}
    <h3>Hvem velger aktivitet?</h3>${radio(`valg${d}`, [['fri', 'Spillerne'], ['admin', 'Admin bestemmer']], admin ? 'admin' : 'fri', laast)}
    <div class="nivarating"><h3>Skal Nivåspill telle på ratingen?</h3>${radio(`rating${d}`, [['ja', 'Ja'], ['nei', 'Nei']], o.utenRating ? 'nei' : 'ja', o.niva?.status === 'ferdig')}
      <p class="dempet liten">${o.niva?.status === 'ferdig' ? 'Nivåspill er avsluttet. Åpne det igjen under Styr treningen hvis du vil endre dette.' : 'Velger du nei, spiller dere som vanlig og får plasseringer, men ingen får ny rating. Spillerne ser det på forhånd. Du kan endre det til du avslutter Nivåspill.'}</p></div>
    <div class="americano"><h3>Hvordan skal Americano spilles?</h3>${radio(`delt${d}`, [['nei', 'Miks alle'], ['ja', 'Delt i nivåer'], ['dyn', 'Dynamisk']], o.dynamisk ? 'dyn' : o.delt ? 'ja' : 'nei', !!o.sosial)}
      ${dynamiskfelt(d, o)}
      <p class="dempet liten baredelt">Spillerne melder seg på alene. Appen foreslår nivåer, og du kan flytte spillere før start.</p>
      <div class="baredelt"><h3>Hvem kjemper om seieren?</h3>${radio(`felles${d}`, [['nei', 'Én vinner per nivå'], ['ja', 'Én vinner for alle']], o.felles ? 'ja' : 'nei', o.sosial?.status === 'ferdig')}
        <p class="dempet liten">Med én vinner per nivå heter det Nivå Americano. Med én vinner for alle heter det Åpen Americano. Da er alle med i samme tabell, og bare du ser nivåene. Du kan endre det til du avslutter.</p></div>
      ${d === 2 ? `<div class="etter"><h3>Hva skal nivåene settes etter?</h3>${radio('etter', [['allround', 'Allround'], ['del1', 'Tabellen i del 1']], o.etter ?? 'allround')}
        <p class="dempet liten">Allround er ratingen fra Teknikk. Velger du tabellen, ser spillerne på forhånd at resultatet i del 1 avgjør hvem de møter. Alle begynner på 0 poeng i del 2.</p></div>` : ''}</div>
    <div class="ovelser"><h3>Kategorier i Teknikk</h3><div class="barefri">${kryss(`ovelser${d}`, OVELSER, admin ? OVELSER.map(x => x.id) : o.ovelser)}</div>
      <div class="bareadmin">${kryss(`ovelse${d}`, OVELSER, admin && o.ovelser.length === 1 ? o.ovelser : [], 'radio')}</div></div>
    <div class="testene"><h3>Hvilke tester kan de velge mellom?</h3>${kryss(`tester${d}`, TESTER.map(t => (t.teip ? { ...t, navn: `<span class="vokser">${t.navn}</span><span class="dempet liten">Krever teip</span>` } : t)), o.tester?.length ? o.tester : TESTVALG)}
      <h3>Hvor mange skal hver ta?</h3>${radio(`antall${d}`, [[1, '1'], [2, '2'], [3, '3'], [TESTER.length, 'Alle']], o.soner.includes('test') || o.antallTester ? o.antallTester ?? TESTER.length : ANTALL)}
      <p class="dempet liten">Paret velger selv hvilke. Regn med omtrent 15–20 minutter per test. Skal alle ta de samme, krysser du bare av for dem og velger Alle.</p></div></div></details></fieldset>`;
}
/** Det som er valgt under Tilpass, i én linje, så admin ser det uten å åpne. deler er null når det ikke kan velges. */
function tilpasstekst(o, deler) {
  const har = s => o.soner.includes(s), n = o.ovelser?.length ?? 0;
  return [deler === null ? '' : Number(deler) === 2 ? 'To deler' : 'Én del', o.valg === 'admin' ? 'admin bestemmer' : 'spillerne velger selv', har('niva') ? `rating ${o.utenRating ? 'av' : 'på'}` : '',
    har('sosial') ? `Americano: ${o.dynamisk ? `Dynamisk, ${o.dynamisk.faser.reduce((s, x) => s + x, 0)} runder` : o.delt ? `Delt i nivåer, én vinner ${o.felles ? 'for alle' : 'per nivå'}` : 'Miks alle'}` : '', har('teknikk') ? (n === OVELSER.length ? 'alle kategorier' : `${n} ${n === 1 ? 'kategori' : 'kategorier'}`) : '',
    har('test') ? `${o.tester?.length ?? 0} ${o.tester?.length === 1 ? 'test' : 'tester'} å velge mellom` : ''].filter(Boolean).join(', ').replace(/^./, t => t.toUpperCase());
}
/** Oppdaterer linjene når noe endres i skjemaet. */
export function visTilpass() {
  const deler = document.querySelector('#treningsskjema [name=deler][type=radio]:checked')?.value ?? null;
  for (const d of [1, 2]) { const el = document.getElementById(`tilpass${d}`); if (el) el.textContent = tilpasstekst(lesDel(d, null), d === 1 ? deler : null); }
}
/** Antall runder og poeng i de tre fasene i Dynamisk Americano. */
function dynamiskfelt(d, o) {
  const x = o.dynamisk ?? DYNAMISK, i_gang = !!o.sosial;
  return `<div class="dynamisk"><p class="dempet liten">Starter blandet og blir jevnere for hver runde. Vinneren kåres i finalerundene. Spillerne melder seg på alene.</p>
    <h3>Antall runder</h3>${radio(`runder${d}`, RUNDER, x.faser[2] === 2 ? 2 : 3, i_gang)}
    <h3>Poeng per kamp</h3><div class="tre">${FASER.map((f, i) => `<div><label for="dyn${d}${i}">${i + 1}. ${f.replace('runder', '')}</label><input id="dyn${d}${i}" type="number" inputmode="numeric" min="5" max="50" value="${x.poeng[i]}" ${i_gang ? 'disabled' : ''}></div>`).join('')}</div>
    <p class="dempet liten">${i_gang ? 'Rundene er i gang, så dette kan ikke endres nå.' : 'Velg oddetall, så ingen kamp kan ende uavgjort.'}</p></div>`;
}
/** Dynamisk Americano slik det står i skjemaet, eller null. Startnivåene admin har satt, følger med. */
function lesDynamisk(d, gammel) {
  if (gammel?.sosial) return gammel.dynamisk ?? null;
  const n = Number(document.querySelector(`#treningsskjema [name=runder${d}]:checked`)?.value ?? 3);
  return { ...(gammel?.dynamisk?.start ? { start: gammel.dynamisk.start } : {}), faser: [n, n, n], poeng: FASER.map((_, i) => Number(document.getElementById(`dyn${d}${i}`).value)) };
}
function lesDel(d, gammel) {
  const valgt = navn => [...document.querySelectorAll(`#treningsskjema [name=${navn}]:checked`)].map(x => x.value);
  const valg = valgt(`valg${d}`)[0] ?? gammel?.valg ?? 'fri', soner = valgt(`soner${d}`);
  return { valg, soner, utenRating: soner.includes('niva') && valgt(`rating${d}`)[0] === 'nei', delt: soner.includes('sosial') && valgt(`delt${d}`)[0] === 'ja', felles: soner.includes('sosial') && valgt(`delt${d}`)[0] === 'ja' && valgt(`felles${d}`)[0] === 'ja', dynamisk: soner.includes('sosial') && valgt(`delt${d}`)[0] === 'dyn' ? lesDynamisk(d, gammel) : null, ovelser: soner.includes('teknikk') ? valgt(valg === 'admin' ? `ovelse${d}` : `ovelser${d}`) : [], tester: soner.includes('test') ? valgt(`tester${d}`) : [], antallTester: Number(valgt(`antall${d}`)[0] ?? gammel?.antallTester ?? TESTER.length) };
}

/** Alt som står i skjemaet: { felles, to, en, tto }. okt og okt2 er treningen fra før, når det er en. */
export function lesSkjema(okt, okt2) {
  const verdi = id => document.getElementById(id).value;
  const to = document.querySelector('#treningsskjema [name=deler]:checked')?.value === '2';
  const en = lesDel(1, okt), tto = to ? lesDel(2, okt2) : null;
  // Tabellen kan bare brukes når alle i Americano i del 1 har spilt mot hverandre.
  if (tto) tto.etter = tto.delt && en.soner.includes('sosial') && !en.delt && !en.dynamisk && document.querySelector('#treningsskjema [name=etter]:checked')?.value === 'del1' ? 'del1' : 'allround';
  return { felles: { dato: verdi('dato'), fra: verdi('fra').slice(0, 5), til: verdi('til').slice(0, 5), baner: Number(verdi('antallbaner')) }, to, en, tto };
}
export const skjemafeil = (felles, en, tto, idag) => treningsfeil(felles, idag)
  ?? [en, tto].filter(Boolean).map((d, i) => { const f = planfeil(d); return f && (tto ? `Del ${i + 1}: ${f[0].toLowerCase()}${f.slice(1)}` : f); }).find(Boolean) ?? null;
export const nyttFormat = () => ({ ...FORMAT, ...hentForrige().format });

// ---------- Fordele baner ----------
/** Det poengvalget i Nivåspill betyr på banene, også når noen må være fem. */
function nivaformat(okt, antall, baner, format) {
  const forrige = okt.niva?.status === 'spiller' ? runderI('niva').at(-1) : null;
  const storrelser = banestorrelser(antall, baner.length, forrige), fem = baner.filter((_, i) => storrelser[i] === 5);
  const hvem = `${banetekst(fem)} får fem spillere`;
  if (format.niva === 'best3') return `<p class="dempet liten">Game til 11, vinn med 2.</p>${fem.length ? `<p class="varsel liten">${hvem} og fem fulle kamper. ${fem.length === baner.length ? 'Runden tar mye lengre tid enn med fire.' : `${fem.length > 1 ? 'De' : 'Den'} bruker mye lengre tid enn de andre.`}</p>` : ''}`;
  const { summer, velg } = uavgjort(format.poengNiva, storrelser.length ? storrelser : [4]), linje = (a, b) => `<div class="rad liten"><span class="formatantall">${a}</span><span>${b}</span></div>`;
  return `<div class="formatinfo">${fem.length ? `${fem.length < storrelser.length ? linje('4 spillere', `3 kamper til ${format.poengNiva}`) : ''}${linje('5 spillere', `5 kamper til ${poengMedFem(format.poengNiva)}`)}
      <p class="dempet liten">${hvem}. Kampene der er kortere, så ${fem.length < storrelser.length ? 'banene blir ferdige omtrent samtidig' : 'runden ikke tar lengre tid enn med fire'}.</p>`
    : `<p class="dempet liten">3 kamper til ${format.poengNiva} på hver bane.</p>`}
    ${summer.length ? `<p class="varsel liten">Kampene til ${summer.join(' og ')} kan ende uavgjort. Velg ${velg.join(' eller ')} for å unngå det.</p>` : ''}</div>`;
}

// auto: appen fordeler banene. fra: om den gjorde det da utkastet ble laget. rort: admin har endret noe som ikke er lagret.
let utkast = null;
const utkastene = new Map();   // ett for hver del, så ingenting blir borte når admin bytter fane
let byttetFane = false;
/** Delen siden gjelder: { okt, pameldte, del, to }. Del 2 kan settes opp helt til den starter. */
function delen(del) {
  const { okt, okt2, pameldte, pameldte2, fase } = tilstand, to = !!okt2 && (fase === 'pause' || del === '2');
  return to ? { okt: okt2, pameldte: pameldte2, del: 2, to } : { okt, pameldte, del: 1, to };
}
const denne = () => delen(tilstand.okt2 && utkast?.okt === tilstand.okt2.id ? '2' : '1');
const startet = okt => SONER.some(s => okt[s.id]);

/** Banene i del 2, til kortet på styringssiden: 'Nivåspill bane 1, 2 og 3, Americano bane 4 og 5' */
export function baneneIDel2() {
  const { okt2 } = tilstand, nr = numreI(okt2), f = { ...FORMAT, ...okt2.format }, til = { niva: f.niva === 'best3' ? 'best av 3' : `til ${f.poengNiva} poeng`, sosial: okt2.dynamisk ? '' : `til ${f.poengSosial} poeng` };
  return SONER.filter(s => okt2.soner.includes(s.id) && nr[s.id].length).map(s => `${sonenavn(s.id, okt2)}: ${banetekst(nr[s.id]).toLowerCase()}${til[s.id] ? `, ${til[s.id]}` : ''}`);
}
/** Linjen under Baner og poeng på styringssiden. */
export function banelinje(del) {
  const { okt, pameldte } = delen(del);
  if (!pameldte) return 'Baner og poeng per kamp';
  if (startet(okt)) return 'Baner og poeng per kamp';
  if (okt.auto) return 'Fordeles automatisk. Trykk for å endre';
  return passerIkke(okt, pameldte) ? '<span class="varsel">Passer ikke lenger med påmeldingen</span>' : 'Du har bestemt banene selv';
}

export function baner(valgtDel, ny) {
  const { admin } = tilstand, { okt, pameldte, del, to } = delen(valgtDel);
  if (!admin) return bareAdmin('Baner og poeng');
  if (!okt || !pameldte) return `${topp('Baner og poeng', 'Admin', '#styr')}<p>${okt === null ? 'Ingen trening er åpnet.' : 'Henter …'}</p>`;
  const n = tell(pameldte);
  if (ny && !byttetFane) utkastene.clear();
  byttetFane = false;
  utkast = utkastene.get(okt.id) ?? null;
  if (utkast?.okt !== okt.id || utkast.fra !== !!okt.auto) utkastene.set(okt.id, utkast = { okt: okt.id, fra: !!okt.auto, auto: !!okt.auto, rort: false, f: { test: 0, ...(okt.fordeling ?? foreslaBaner(n, okt.baner)) }, format: { ...FORMAT, ...okt.format } });
  const delt = !!okt.delt && okt.soner.includes('sosial'), i_gang = startet(okt);
  // Så lenge fordelingen er automatisk, følger siden påmeldingen.
  if (utkast.auto) Object.assign(utkast, { f: { ...okt.fordeling }, g: null });
  if (delt) utkast.g ??= okt.fordeling && okt.grupper?.length && okt.grupper.reduce((s, g) => s + g.baner, 0) === utkast.f.sosial ? okt.grupper.map(g => g.baner) : foreslaGruppebaner(utkast.f.sosial);
  const { f, format } = utkast, soner = SONER.filter(s => okt.soner.includes(s.id));
  const brukt = sumBaner(f), ledig = okt.baner - brukt, naa = numreI(okt);
  // Er noe i gang, beholder banene nummeret sitt.
  const numre = i_gang ? nyeNumre(okt, f, Object.fromEntries(SONER.map(({ id }) => [id, banerUt(id, naa[id], naa[id].length - f[id], ['niva', 'sosial'].includes(id) ? pagaende(id) : null, okt[id]?.grupper)]))) : banenumre(f);
  const kart = Array.from({ length: okt.baner }, (_, i) => SONER.find(s => numre[s.id].includes(i + 1))?.id ?? 'ledig');
  const status = Object.fromEntries(soner.map(s => [s.id, sonestatus(s.id, n, f[s.id])]));
  const steg = (gjor, id, verdi, navn, min, maks) => `<button class="steg" data-gjor="${gjor}" data-id="${id}" data-steg="-1" aria-label="Færre ${navn}" ${verdi <= min ? 'disabled' : ''}>−</button>
    <span class="tall stegtall">${verdi}</span><button class="steg" data-gjor="${gjor}" data-id="${id}" data-steg="1" aria-label="Flere ${navn}" ${verdi >= maks ? 'disabled' : ''}>+</button>`;
  const poengrad = (id, navn) => `<div class="rad"><span class="vokser">${navn}</span>${steg('poeng', id, format[id], `poeng i ${navn}`, 5, 50)}</div>`;
  const uenig = okt.fordeling && (SONER.some(s => (okt.fordeling[s.id] ?? 0) !== f[s.id]) || (delt && (okt.grupper ?? []).map(g => g.baner).join() !== utkast.g.join()));
  const gruppene = () => {
    const { g } = utkast, nr = gruppebaner(numre.sosial, g.map(b => ({ baner: b }))), antall = storrelser(n.sosial, g);
    return `<div class="undervalg stabel"><div class="rad"><span class="vokser">Antall nivåer</span>${steg('gruppeantall', 'antall', g.length, 'nivåer', 1, Math.min(MAKS_GRUPPER, f.sosial))}</div>
      ${g.map((b, i) => `<div class="kort rad"><i class="gruppefarge g${i}"></i><div class="vokser"><strong>${gruppenavn(i)}</strong><div class="dempet liten">${antall[i]} spillere, ${banetekst(nr[i]).toLowerCase()}</div></div>${steg('gruppebaner', i, b, `baner til ${gruppenavn(i)}`, 1, b + ledig)}</div>`).join('')}
      ${g.length > 1 && g.includes(1) ? '<p class="varsel liten">Med bare én bane møter de fire de samme hele tiden. To baner gir mer variasjon.</p>' : ''}</div>`;
  };
  const hode = `${topp('Baner og poeng', `${pameldte.length} påmeldt · ${okt.baner} ${okt.baner === 1 ? 'bane' : 'baner'}`, '#styr')}
  ${tilstand.okt2 && tilstand.fase !== 'pause' ? `<nav class="faner to" aria-label="Del"><a class="delfane" href="#baner/1" data-gjor="baneDel" ${to ? '' : 'aria-current="page"'}>Del 1</a><a class="delfane" href="#baner/2" data-gjor="baneDel" ${to ? 'aria-current="page"' : ''}>Del 2</a></nav>` : ''}`;
  if (!okt.soner.length) return `${hode}<p class="kort">Velg først hva dere skal gjøre${to ? ' i del 2' : ''}.</p><a class="knapp hoved" href="#trening">Dag, tid og aktiviteter</a>`;
  return `${hode}
  ${i_gang ? '' : utkast.auto ? `<section class="kort"><div class="rad"><h3 class="vokser autotittel">Fordeles automatisk</h3><span class="brikke paa">På</span></div><p class="dempet liten">Endres av seg selv når noen melder seg på eller av. Låses når ${to ? 'del 2 starter' : 'du starter den første aktiviteten'}. Trykk på + eller − hvis du vil bestemme selv.</p></section>`
    : '<section class="kort varselkort stabel"><div><h3>Du har bestemt banene selv</h3><p class="liten">Appen endrer dem ikke når påmeldingen endrer seg.</p></div><button class="knapp" data-gjor="autoBaner">Tilbake til automatisk</button></section>'}
  <div class="banekart" role="img" aria-label="${soner.map(s => `${s.navn}: ${f[s.id]}`).join(', ')}. Ledig: ${ledig}">${kart.map((k, i) => `<span class="${k}${k === 'sosial' && delt ? ` g${gruppebaner(numre.sosial, utkast.g.map(b => ({ baner: b }))).findIndex(x => x.includes(i + 1))}` : ''}">${i + 1}</span>`).join('')}</div>
  ${soner.map(s => `<div class="kort rad"><div class="vokser"><strong class="${s.id}tekst">${sonenavn(s.id, okt)}</strong><div class="liten ${status[s.id].ok ? 'dempet' : 'varsel'}">${status[s.id].tekst}</div></div>${s.id === 'sosial' && delt && utkast.g.length ? `<span class="tall stegtall">${f.sosial}</span>` : steg('antall', s.id, f[s.id], `baner til ${s.navn}`, okt[s.id]?.status === 'spiller' ? 1 : 0, f[s.id] + ledig)}</div>${s.id === 'sosial' && delt && utkast.g.length ? gruppene() : ''}`).join('')}
  <div class="rad"><p class="vokser">${ledig ? `${ledig} ${ledig === 1 ? 'bane er ledig' : 'baner er ledige'}.` : 'Alle banene er i bruk.'}</p>${i_gang ? '<button class="knapp smal" data-gjor="foresla">Foreslå på nytt</button>' : ''}</div>
  ${okt.soner.includes('niva') || okt.soner.includes('sosial') ? `<section class="kort stabel"><h3>Kampformat</h3>
    ${okt.soner.includes('niva') ? `<div class="velger to" role="group" aria-label="Kampformat i Nivåspill">
      <button data-gjor="format" data-id="poeng" aria-pressed="${format.niva === 'poeng'}">Nivåspill til poeng</button>
      <button data-gjor="format" data-id="best3" aria-pressed="${format.niva === 'best3'}">Nivåspill best av 3</button></div>
      ${format.niva === 'poeng' ? poengrad('poengNiva', 'Nivåspill') : ''}${nivaformat(okt, n.niva, numre.niva, format)}` : ''}
    ${okt.soner.includes('sosial') && okt.dynamisk ? `<p class="dempet liten">Dynamisk Americano spilles til ${okt.dynamisk.poeng.slice(0, 2).join(', ')} og ${okt.dynamisk.poeng[2]} poeng i de tre fasene.${okt.sosial ? '' : ' Du kan endre det under Dag, tid og aktiviteter.'}</p>` : okt.soner.includes('sosial') ? poengrad('poengSosial', sonenavn('sosial', okt)) : ''}</section>` : ''}
  ${to && etterTabell(okt) ? '<p class="dempet liten">Hvem som havner på hvilket nivå, avgjøres av tabellen i del 1. Du ser over nivåene når du starter del 2.</p>' : ''}
  <div class="bunn"><p class="dempet liten midt">${uenig || utkast.rort ? 'Endringene er ikke lagret ennå.' : [okt.sosial, okt.niva].some(x => x?.status === 'spiller') ? 'Endringer gjelder med en gang.' : to ? 'Spillerne ser banene når del 2 starter.' : okt.apen && !i_gang ? 'Spillerne ser banenummeret sitt når påmeldingen er stengt.' : 'Spillerne ser denne fordelingen nå.'}</p>
    <button class="knapp hoved" data-gjor="visBaner">${delt && f.sosial && !(to && etterTabell(okt)) ? 'Lagre og se nivåene' : tilstand.okt2 && tilstand.fase !== 'pause' ? `Lagre del ${del}` : 'Lagre'}</button></div>`;
}

// ---------- Knapper ----------
export const treningValg = {
  lagreTrening: async el => {
    const { okt, okt2, pameldte, kart2 } = location.hash.startsWith('#ny') ? {} : tilstand, { felles, to, en, tto } = lesSkjema(okt, okt2);
    const ny = { fordeling: null, format: { ...FORMAT, ...(okt?.format ?? hentForrige().format) } };
    // En fordeling som ikke passer lenger, må lages på nytt.
    const behold = (o, d) => { const f = o.auto ? null : o.fordeling; return f && sumBaner(f) <= felles.baner && SONER.every(s => !f[s.id] || d.soner.includes(s.id)) ? f : null; };
    const gikk = await lagre(el, async () => {
      // En trening som alt er i gang eller nettopp ferdig, skal fortsatt kunne rettes.
      const feil = skjemafeil(felles, en, tto, okt && felles.dato === okt.dato ? felles.dato : lokalDato(new Date()))
        // Velger spillerne selv, kan ikke det de har valgt fjernes. Bestemmer admin, følger alle med.
        ?? (okt && (erStartet(okt) || (!bestemt(okt) && !bestemt(en))) ? ibruk(en, pameldte ?? []) : null)
        ?? (okt2 && tto && !bestemt(okt2) && !bestemt(tto) ? ibruk(tto, (pameldte ?? []).map(p => kart2?.[p.id]).filter(p => egetValg(okt2, p))) : null);
      if (feil) { if (en.soner.length) document.querySelectorAll('.tilpass').forEach(x => { x.open = true; }); throw brukerfeil(feil); }
      if (!okt && tilstand.kvelder?.some(k => k.okt.dato === felles.dato && k.okt.fra === felles.fra)) throw brukerfeil('Det ligger alt ute en trening på samme dag og tid.');
      if (okt && !okt2 && !tto) return data.lagreOkt(okt.id, { ...felles, ...en, fordeling: behold(okt, en) });
      return data.lagreDeler(okt?.id ?? null, { ...felles, ...en, ...(okt ? { fordeling: behold(okt, en) } : ny) }, okt2?.id ?? null, tto && { ...felles, ...tto, ...(okt2 ? { fordeling: behold(okt2, tto) } : ny) });
    });
    if (!gikk) return;
    const husk = d => ({ ...d, dynamisk: d.dynamisk && planDynamisk(d.dynamisk), ovelser: d.ovelser.length ? d.ovelser : OVELSER.map(o => o.id), tester: d.tester.length ? d.tester : TESTVALG });
    if (okt?.del !== 2) settForrige({ ...hentForrige(), ...felles, ...husk(en), deler: to ? 2 : 1, ...(tto ? { del2: husk(tto) } : {}) });
    toast(okt ? 'Lagret' : 'Treningen er lagt ut');
    location.hash = okt ? '#styr' : '#hjem';
  },
  stengApne: async el => {
    const { okt } = tilstand;
    if (!await lagre(el, () => data.lagreOkt(okt.id, { apen: !okt.apen }))) return;
    toast(okt.apen ? 'Påmeldingen er stengt' : 'Påmeldingen er åpen igjen');
  },
  avsluttTrening: () => dialog(`<h2>Avslutte treningen?</h2>
    <p>Treningen forsvinner fra forsiden for alle, og kan ikke åpnes igjen. Resultatene finner du under Tidligere treninger.${tilstand.okt2 ? ' Del 2 blir ikke spilt.' : ''}</p>
    <button class="knapp fare" type="submit">Avslutt treningen</button>`, async () => {
    for (const [sone, navn] of [['niva', 'Nivåspill'], ['teknikk', 'Teknikk']]) {
      if (tilstand.okt[sone]?.status === 'spiller') throw brukerfeil(`${navn} pågår. Avslutt det under Styr treningen først, ellers blir ikke resultatet lagret.`);
    }
    const { okt, okt2 } = tilstand, slutt = { aktiv: false, apen: false, avsluttet: Date.now() };
    await (okt2 ? data.lagreDeler(okt.id, slutt, okt2.id, slutt) : data.lagreOkt(okt.id, slutt));
    toast('Treningen er avsluttet');
    location.hash = '#hjem';
  }),
  baneDel: () => { byttetFane = true; },
  antall: el => {
    utkast.auto = false; utkast.rort = true;
    utkast.f[el.dataset.id] += Number(el.dataset.steg);
    if (el.dataset.id === 'sosial') utkast.g = null;
    tilstand.tegn();
  },
  gruppebaner: el => {
    const steg = Number(el.dataset.steg);
    utkast.auto = false; utkast.rort = true;
    utkast.g[Number(el.dataset.id)] += steg;
    utkast.f.sosial += steg;
    tilstand.tegn();
  },
  gruppeantall: el => { utkast.auto = false; utkast.rort = true; utkast.g = foreslaGruppebaner(utkast.f.sosial, utkast.g.length + Number(el.dataset.steg)); tilstand.tegn(); },
  poeng: el => { utkast.rort = true; utkast.format[el.dataset.id] += Number(el.dataset.steg); tilstand.tegn(); },
  format: el => { utkast.rort = true; utkast.format.niva = el.dataset.id; tilstand.tegn(); },
  foresla: () => { const { okt, pameldte } = denne(); utkast.rort = true; utkast.f = foreslaBaner(tell(pameldte), okt.baner); utkast.g = null; tilstand.tegn(); },
  autoBaner: async el => {
    const { okt } = denne();
    if (!okt.auto && !await lagre(el, () => data.lagreOkt(okt.id, { fordeling: null, banenr: null }))) return;
    utkastene.delete(okt.id);
    toast('Banene fordeles automatisk');
    tilstand.tegn();
  },
  visBaner: async el => {
    const { f, format, g, auto } = utkast, { okt, del, to } = denne(), delt = okt.delt && okt.soner.includes('sosial');
    // Er banene per gruppe endret før start, foreslår appen gruppene på nytt. Underveis beholder alle gruppen sin.
    const like = g?.join() === (okt.grupper ?? []).map(x => x.baner).join();
    const grupper = delt && f.sosial ? g.map((baner, i) => ({ spillere: [], ...(like || okt.sosial ? okt.grupper?.[i] : {}), baner })) : null;
    if (startet(okt)) {
      await endreNaa(el, { f, format, grupper }, () => { settForrige({ ...hentForrige(), format }); location.hash = grupper ? '#grupper' : '#styr'; });
      return;
    }
    if (!await lagre(el, () => data.lagreOkt(okt.id, { format, ...(auto ? {} : { fordeling: f, banenr: null, ...(grupper ? { grupper } : {}) }) }))) return;
    if (!to) settForrige({ ...hentForrige(), format });
    utkastene.delete(okt.id);
    const igjen = [...utkastene.values()].some(u => u.rort) ? 3 - del : 0;
    if (grupper && !(to && etterTabell(okt))) { byttetFane = !!igjen; toast(igjen ? `Lagret. Del ${igjen} er ikke lagret ennå` : 'Lagret'); location.hash = to ? '#grupper/2' : '#grupper'; return; }
    if (igjen) { byttetFane = true; toast(`Del ${del} er lagret. Husk å lagre del ${igjen} også`); location.hash = `#baner/${igjen}`; return; }
    toast('Lagret');
    location.hash = '#styr';
  },
};
