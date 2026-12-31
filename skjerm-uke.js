// Admin: legge ut én trening, eller flere på en gang, med kopier av de siste treningene som utgangspunkt.
// #ny er én trening, med de faste oppsettene øverst, #flere er listen, og #ukedag/nr er én dag i listen.
import { esc, topp, toast, dialog, lagre, ikon, brukerfeil, feiltekst } from './ui.js';
import { tilstand } from './tilstand.js';
import { data } from './data.js';
import { hentUke, settUke, hentForrige } from './lager.js';
import { datotekst, klokke, lokalDato, nesteDato, SONER, sonenavn } from './pamelding.js';
import { bestemt } from './deler.js';
import { planDynamisk } from './dynamisk.js';
import { kopier, ledigDag, tomPlan, plussDager } from './treninger.js';
import { lesSkjema, skjemafeil, nyttFormat, treningsskjema, TOMT, ANTALL } from './skjerm-trening.js';

const ANTALL_KOPIER = 3;
let oppsett = null;   // [{ navn, dato, fra, til, baner, to, en, tto }], felles for alle som er admin
let arkiv = null, henter = false, feil = null;   // de avsluttede treningene, som kopiene lages av
const idag = () => lokalDato(new Date());
const ute = () => (tilstand.kvelder ?? []).flatMap(k => [k.okt, k.okt2]).filter(Boolean);
const kopiene = (dager = []) => kopier([...arkiv, ...ute()], idag(), dager);
const bareAdmin = tittel => `${topp(tittel, 'Bare for admin')}<p>Lås opp admin på forsiden for å se denne siden.</p>`;

// ---------- Hente ----------
/** Henter de tidligere treningene når siden åpnes, og lager listen når alt er her. */
export function folgUke(skjerm) {
  if (!['ny', 'flere'].includes(skjerm)) { if (skjerm !== 'ukedag') { arkiv = null; feil = null; } return; }
  if (!tilstand.admin || !tilstand.kvelder || feil) return;
  if (!arkiv) { hentArkiv(); return; }
  if (skjerm === 'flere') friskOpp();
}
async function hentArkiv() {
  if (henter) return;
  henter = true; feil = null;
  // Svikter de faste oppsettene, kan admin fortsatt fylle ut selv eller kopiere.
  try { [arkiv, oppsett] = await Promise.all([data.hentArkiv(), data.hentOppsett().catch(() => [])]); } catch (e) { feil = feiltekst(e); }
  henter = false;
  // Kopiene settes inn for seg selv, så det admin har begynt å fylle ut, ikke blir borte.
  if (document.getElementById('kopier')) visKopier(); else tilstand.tegn();
}
/** Listen lages på nytt hver dag, så lenge admin ikke har endret noe i den. Dager som har vært, tas bort. */
function friskOpp() {
  const u = hentUke(), dager = u?.laget ? u.dager.filter(d => d.dato >= idag()) : [];
  if (u?.laget && (u.laget === idag() || (u.rort && dager.length))) { if (dager.length !== u.dager.length) settUke({ ...u, dager }); return; }
  settUke({ laget: idag(), rort: false, dager: sorter(kopiene().slice(0, ANTALL_KOPIER)) });
}
const sorter = l => l.sort((a, b) => (a.dato + a.fra < b.dato + b.fra ? -1 : 1));
const endreDager = f => { const u = hentUke(); settUke({ ...u, rort: true, dager: sorter(f(u.dager)) }); };

const kortdato = d => datotekst(d).split(' ').slice(1).join(' ');
const planen = p => (p.soner.length ? `${SONER.filter(s => p.soner.includes(s.id)).map(s => sonenavn(s.id, p)).join(', ')}${bestemt(p) ? ', bestemt av deg' : ''}${p.utenRating ? ', uten rating' : ''}` : null);
const mangler = d => [d.en, d.to && d.tto].filter(Boolean).some(p => !p.soner.length);
function innhold(d) {
  const planer = [d.en, d.to && d.tto].filter(Boolean).map(planen);
  return `<span class="dempet liten">${klokke(d.fra)}–${klokke(d.til)} · ${d.baner} ${d.baner === 1 ? 'bane' : 'baner'}</span><br>
    ${planer.some(Boolean) ? `<span class="liten">${planer.map((p, j) => `${d.to ? `Del ${j + 1}: ` : ''}${p ?? '<span class="varsel">ikke valgt</span>'}`).join('<br>')}</span>` : '<span class="liten varsel">Aktivitet er ikke valgt</span>'}`;
}

// ---------- Én trening ----------
let kopi = null;   // datoen til treningen som er kopiert inn i skjemaet
function visKopier() {
  const apen = !!document.querySelector('#kopier details')?.open;
  document.getElementById('oppsettene').innerHTML = oppsettvalg();
  document.getElementById('kopier').innerHTML = kopivalg(apen);
}
/** De faste oppsettene. Et trykk fyller ut alt i skjemaet, med neste ledige dato på samme ukedag. */
function oppsettvalg() {
  if (!oppsett?.length) return '';
  return `<h3>Bruk et fast oppsett</h3><div class="oppsett">${oppsett.map((o, i) => `<button class="valg" data-gjor="brukOppsett" data-id="${i}" aria-pressed="${brukt === o.navn}">${esc(o.navn)}</button>`).join('')}</div>
    ${brukt ? `<button class="lenkeknapp" data-gjor="slettOppsett">Slett oppsettet «${esc(brukt)}»</button>` : ''}`;
}
let brukt = null;   // navnet på oppsettet som står i skjemaet
function kopivalg(apen = false) {
  if (feil) return `<p class="varsel">De siste treningene ble ikke hentet: ${esc(feil)}</p>`;
  if (!arkiv) return '<p class="laster">Henter de siste treningene …</p>';
  const liste = kopiene().slice(0, ANTALL_KOPIER);
  if (!liste.length) return '';
  return `<details ${apen ? 'open' : ''}><summary>Kopier en av de siste</summary><div class="stabel">${liste.map((d, i) => `<button class="valg" data-gjor="kopierTrening" data-id="${i}" aria-pressed="${kopi === d.kopiAv + d.fra}"><span class="vokser"><strong>${esc(datotekst(d.kopiAv))}</strong><br>${innhold(d)}</span><span class="lenketekst">Kopier</span></button>`).join('')}</div></details>`;
}
/** En dag slik den skal stå i skjemaet. Er ingen aktivitet valgt, står det samme som sist på Valgfri eller Admin bestemmer. */
function iSkjema(d) {
  const plan = p => ({ antallTester: ANTALL, ...p, ...(p.soner.length ? {} : { valg: d.valgSist }), ovelser: p.ovelser.length ? p.ovelser : TOMT.ovelser, tester: p.tester.length ? p.tester : TOMT.tester });
  return treningsskjema({ ...d, ...plan(d.en) }, d.tto ? plan(d.tto) : { valg: 'admin', antallTester: ANTALL, ...TOMT }, { deler: d.to ? 2 : 1 });
}
/** Klokkeslett, baner og valgene fra sist huskes, men aktivitetene velges på nytt når ingenting er kopiert. */
export function ny(_, forste) {
  if (!tilstand.admin) return bareAdmin('Legg ut én trening');
  if (forste) { kopi = null; brukt = null; }
  const f = hentForrige(), t = { fra: '18:00', til: '20:00', baner: 7, antallTester: ANTALL, ...f, ...TOMT, dato: nesteDato(f.dato, idag()) };
  return `${topp('Legg ut trening', 'Påmeldingen åpner når du legger ut')}
  <section class="stabel" id="oppsettene">${oppsettvalg()}</section>
  <section class="stabel" id="kopier">${kopivalg()}</section>
  ${treningsskjema(t, { valg: 'admin', antallTester: ANTALL, ...f.del2, ...TOMT }, { deler: f.deler ?? 1 })}
  <div class="bunn"><button class="knapp hoved" data-gjor="lagreTrening">Legg ut</button>
    <button class="knapp" data-gjor="nyttOppsett">Lagre som fast oppsett</button><a class="knapp" href="#flere">Legg ut flere på en gang</a></div>`;
}

// ---------- Flere treninger ----------
const dagrad = (d, i) => `<div class="valg dagkopi ${d.med ? '' : 'utenhake'}"><button class="hake" data-gjor="ukeHake" data-id="${i}" aria-pressed="${!!d.med}" aria-label="Legg ut ${esc(datotekst(d.dato).toLowerCase())}"><i aria-hidden="true">${d.med ? '✓' : ''}</i></button>
  <a class="vokser" href="#ukedag/${i}"><span><strong>${esc(datotekst(d.dato))}</strong><br>${d.kopiAv ? `<span class="dempet liten">Kopi av ${kortdato(d.kopiAv)}</span><br>` : ''}${innhold(d)}</span>${ikon('videre')}</a></div>`;

export function flere() {
  const tittel = 'Flere treninger', u = hentUke();
  if (!tilstand.admin) return bareAdmin(tittel);
  if (feil) return `${topp(tittel, 'Admin', '#ny')}<p class="varsel">${esc(feil)}</p><button class="knapp" data-gjor="ukeIgjen">Prøv igjen</button>`;
  if (!arkiv || !u?.laget) return `${topp(tittel, 'Admin', '#ny')}<p class="laster">Henter …</p>`;
  const n = u.dager.filter(d => d.med).length;
  return `${topp(tittel, 'Spillerne ser ingenting før du legger ut', '#ny')}
  ${u.dager.length ? `<p class="dempet liten">Dagene med hake legges ut. Trykk på en dag for å endre dato, tid, baner eller aktiviteter.</p>${u.dager.map(dagrad).join('')}` : '<p class="kort">Det er ingen dager i listen. Legg til dagene dere skal trene.</p>'}
  ${kopiene(u.dager).length ? '<button class="knapp" data-gjor="hentKopi">Hent en til av de siste</button>' : ''}
  <button class="knapp" data-gjor="nyUkedag">Legg til en ny dag</button>
  <div class="bunn"><button class="knapp hoved" data-gjor="leggUtUken" ${n ? '' : 'disabled'}>${n ? `Legg ut ${n} ${n === 1 ? 'trening' : 'treninger'}` : u.dager.length ? 'Sett hake på dagene' : 'Legg ut'}</button></div>`;
}

/** Én dag i listen. Ingenting er synlig for spillerne før den legges ut. */
export function ukedag(nr) {
  const d = hentUke()?.dager[nr];
  if (!tilstand.admin) return bareAdmin('Flere treninger');
  if (!d) return `${topp('Flere treninger', '', '#flere')}<p>Fant ikke dagen.</p>`;
  return `${topp(datotekst(d.dato), d.kopiAv ? `Kopi av ${kortdato(d.kopiAv)}` : 'Ny dag', '#flere')}
  ${iSkjema(d)}
  <div class="bunn"><button class="knapp hoved" data-gjor="lagreUkedag" data-id="${esc(nr)}">Lagre dagen</button>
    <button class="knapp fare" data-gjor="fjernUkedag" data-id="${esc(nr)}">Ta bort dagen</button></div>`;
}

// ---------- Knapper ----------
const samme = (a, b) => a.dato === b.dato && a.fra === b.fra;
/** Legger ut dagene med hake. De andre blir liggende i listen. */
async function leggUt() {
  const valgte = hentUke().dager.filter(d => d.med), gammel = valgte.find(d => d.dato < idag());
  if (gammel) throw brukerfeil(`${datotekst(gammel.dato)} har vært. Ta den bort, eller velg en annen dato.`);
  const dobbel = valgte.find(d => ute().some(o => samme(o, d)));
  if (dobbel) throw brukerfeil(`${datotekst(dobbel.dato)} klokken ${klokke(dobbel.fra)} er alt lagt ut.`);
  // En dag tas ut av listen når den er lagret, så et avbrudd ikke gir to like treninger.
  for (const d of valgte) {
    const felles = { dato: d.dato, fra: d.fra, til: d.til, baner: d.baner }, nytt = { fordeling: null, format: nyttFormat() };
    const plan = ({ antallTester, ...r }) => ({ ...r, ...(r.soner.includes('test') ? { antallTester } : {}) });
    await data.lagreDeler(null, { ...felles, ...plan(d.en), ...nytt }, null, d.to && d.tto ? { ...felles, ...plan(d.tto), ...nytt } : null);
    endreDager(l => l.filter(x => !samme(x, d)));
  }
  settUke({ ...hentUke(), rort: false });
  toast(valgte.length === 1 ? 'Treningen er lagt ut' : `${valgte.length} treninger er lagt ut`);
  location.hash = '#hjem';
}

/** Det som skal huskes i et fast oppsett: alt i skjemaet, uten det som hører til én kveld. */
function tilOppsett(navn) {
  const { felles, to, en, tto } = lesSkjema(null, null), nei = skjemafeil(felles, en, tto, felles.dato);
  if (nei) throw brukerfeil(nei);
  const plan = p => { const { dynamisk, ...r } = p; return { ...r, ...(dynamisk ? { dynamisk: planDynamisk(dynamisk) } : {}) }; };
  return { navn, ...felles, to, en: plan(en), tto: tto ? plan(tto) : null };
}
const lagreListe = async liste => { await data.lagreOppsett(liste); oppsett = liste; };

export const ukeValg = {
  brukOppsett: el => {
    const o = oppsett[Number(el.dataset.id)];
    let dato = o.dato >= idag() ? o.dato : nesteDato(o.dato, idag());
    while (ute().some(x => x.dato === dato && x.fra === o.fra)) dato = plussDager(dato, 7);
    brukt = o.navn; kopi = null;
    document.getElementById('treningsskjema').outerHTML = iSkjema({ ...o, dato, valgSist: o.en.valg });
    visKopier();
    toast(`${o.navn}: ${datotekst(dato).toLowerCase()}`);
  },
  nyttOppsett: () => {
    dialog(`<h2>Lagre som fast oppsett</h2><p>Tid, baner, aktiviteter og valgene under Tilpass lagres. Datoen foreslås neste gang ut fra ukedagen.</p>
      <div><label for="oppsettnavn">Navn</label><input id="oppsettnavn" name="navn" maxlength="30" autocomplete="off" placeholder="Vanlig tirsdag" value="${esc(brukt ?? '')}"></div>
      <button class="knapp hoved" type="submit">Lagre</button>`, async f => {
      const navn = f.oppsettnavn.value.trim().replace(/\s+/g, ' ');
      if (!navn) throw brukerfeil('Gi oppsettet et navn.');
      if (!oppsett) throw brukerfeil('Oppsettene er ikke hentet ennå. Prøv igjen om litt.');
      const ny = tilOppsett(navn), i = oppsett.findIndex(o => o.navn.toLowerCase() === navn.toLowerCase());
      if (i < 0 && oppsett.length >= 12) throw brukerfeil('Du kan ha tolv faste oppsett. Slett et av dem først.');
      await lagreListe(i < 0 ? [...oppsett, ny] : oppsett.map((o, j) => (j === i ? ny : o)));
      brukt = navn;
      visKopier();
      toast(i < 0 ? `${navn} er lagret` : `${navn} er oppdatert`);
    });
  },
  slettOppsett: () => {
    dialog(`<h2>Slette «${esc(brukt)}»?</h2><p>Treningene som er lagt ut, blir ikke endret.</p><button class="knapp fare" type="submit">Slett oppsettet</button>`, async () => {
      await lagreListe(oppsett.filter(o => o.navn !== brukt));
      brukt = null;
      visKopier();
      toast('Oppsettet er slettet');
    });
  },
  kopierTrening: el => {
    const d = kopiene()[Number(el.dataset.id)];
    kopi = d.kopiAv + d.fra;
    document.getElementById('treningsskjema').outerHTML = iSkjema(d);
    brukt = null;
    visKopier();
    document.getElementById('treningsskjema').scrollIntoView({ block: 'start' });
    toast(`Kopiert til ${datotekst(d.dato).toLowerCase()}`);
  },
  ukeIgjen: () => { feil = null; tilstand.tegn(); },
  ukeHake: el => { const nr = Number(el.dataset.id); endreDager(l => l.map((d, i) => (i === nr ? { ...d, med: !d.med } : d))); tilstand.tegn(); },
  hentKopi: () => { const [d] = kopiene(hentUke().dager); if (d) endreDager(l => [...l, d]); tilstand.tegn(); },
  nyUkedag: () => {
    const { dager } = hentUke(), sist = dager.at(-1);
    const ny = { dato: ledigDag(idag(), [...dager, ...ute()].map(d => d.dato)), fra: sist?.fra ?? '18:00', til: sist?.til ?? '20:00', baner: sist?.baner ?? 7, to: false, en: tomPlan(), tto: null, valgSist: 'fri', med: true };
    endreDager(l => [...l, ny]);
    location.hash = `#ukedag/${hentUke().dager.findIndex(d => samme(d, ny))}`;
  },
  lagreUkedag: el => lagre(el, async () => {
    const nr = Number(el.dataset.id), { felles, to, en, tto } = lesSkjema(null, null), { dager } = hentUke();
    // Valgfri uten aktiviteter betyr at admin ikke har bestemt seg ennå.
    const plan = d => (d && !d.soner.length ? { ...d, valg: 'admin' } : d), e = plan(en), t = plan(tto);
    const nei = skjemafeil(felles, e, t, idag()) ?? ([...dager.filter((_, i) => i !== nr), ...ute()].some(d => samme(d, felles)) ? 'Det er alt en trening på samme dag og tid.' : null);
    if (nei) throw brukerfeil(nei);
    const { kopiAv, kopiFra } = dager[nr];
    endreDager(l => l.map((d, i) => (i === nr ? { ...felles, to, en: e, tto: t, valgSist: en.valg, med: true, ...(kopiAv ? { kopiAv, kopiFra } : {}) } : d)));
    location.hash = '#flere';
  }),
  fjernUkedag: el => { endreDager(l => l.filter((_, i) => i !== Number(el.dataset.id))); location.hash = '#flere'; },
  leggUtUken: async el => {
    const uten = hentUke().dager.filter(d => d.med && mangler(d)).map(d => datotekst(d.dato));
    if (!uten.length) { if (!await lagre(el, leggUt)) tilstand.tegn(); return; }
    dialog(`<h2>Legge ut uten aktivitet?</h2><p class="varsel">${uten.length > 1 ? `${uten.slice(0, -1).join(', ')} og ${uten.at(-1).toLowerCase()}` : uten[0]} mangler aktivitet.</p>
      <p>Legger du ut likevel, melder spillerne seg på med «Jeg kommer», og du velger aktivitet senere.</p>
      <button class="knapp hoved" type="submit">Legg ut likevel</button>`, leggUt);
  },
};
