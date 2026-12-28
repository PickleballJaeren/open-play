// Admin: legge ut flere treninger samtidig, med utgangspunkt i forrige uke.
import { esc, topp, toast, dialog, lagre, ikon, brukerfeil, feiltekst } from './ui.js';
import { tilstand } from './tilstand.js';
import { data } from './data.js';
import { hentUke, settUke } from './lager.js';
import { datotekst, klokke, lokalDato, SONER, sonenavn } from './pamelding.js';
import { bestemt } from './deler.js';
import { foreslaUke, ukeforslag, ukenummer, mandagI, plussDager, ledigDag, tomPlan, treningsdag } from './treninger.js';
import { lesSkjema, skjemafeil, nyttFormat } from './skjerm-trening.js';

let arkiv = null, henter = false, feil = null;   // de avsluttede treningene, som forslaget bygger på
const idag = () => lokalDato(new Date());
const ute = () => (tilstand.kvelder ?? []).flatMap(k => [k.okt, k.okt2]).filter(Boolean);

/** Henter det forslaget trenger når siden åpnes, og lager forslaget når alt er her. */
export function folgUke(skjerm) {
  if (skjerm !== 'uke') { if (skjerm !== 'ukedag') { arkiv = null; feil = null; } return; }
  if (!tilstand.admin || !tilstand.kvelder || feil) return;
  const u = hentUke();
  if (u && plussDager(u.mandag, 6) >= idag()) return;
  if (arkiv) { lagUke(foreslaUke(treningsdag(new Date()), ute())); return; }
  hentArkiv();
}
async function hentArkiv() {
  if (henter) return;
  henter = true; feil = null;
  try { arkiv = await data.hentArkiv(); } catch (e) { feil = feiltekst(e); }
  henter = false;
  tilstand.tegn();
}
const lagUke = mandag => settUke({ mandag, dager: ukeforslag([...arkiv, ...ute()], mandag, idag()) });
const endreDager = f => { const u = hentUke(); settUke({ ...u, dager: f(u.dager).sort((a, b) => (a.dato + a.fra < b.dato + b.fra ? -1 : 1)) }); };

const planen = p => (p.soner.length ? `${SONER.filter(s => p.soner.includes(s.id)).map(s => sonenavn(s.id, p)).join(', ')}${bestemt(p) ? ', bestemt av deg' : ''}` : null);
function dagrad(d, i) {
  const planer = [d.en, d.to && d.tto].filter(Boolean).map(planen);
  const tekst = planer.some(Boolean) ? planer.map((p, j) => `${d.to ? `Del ${j + 1}: ` : ''}${p ?? 'ikke valgt'}`).join('<br>') : null;
  return `<a class="valg" href="#ukedag/${i}"><span class="vokser"><strong>${esc(datotekst(d.dato))}</strong><br><span class="dempet liten">${klokke(d.fra)}–${klokke(d.til)} · ${d.baner} ${d.baner === 1 ? 'bane' : 'baner'}${d.to ? ' · to deler' : ''}</span><br>
    ${tekst ? `<span class="liten">${tekst}</span>` : `<span class="liten varsel">Aktivitet er ikke valgt</span>${d.sist ? `<br><span class="dempet liten">Forrige uke: ${esc(d.sist)}</span>` : ''}`}</span>${ikon('videre')}</a>`;
}

export function uke() {
  if (!tilstand.admin) return `${topp('Legg ut treninger', 'Bare for admin')}<p>Lås opp admin på forsiden for å se denne siden.</p>`;
  const u = hentUke();
  if (feil) return `${topp('Legg ut treninger', 'Admin')}<p class="varsel">${esc(feil)}</p><button class="knapp" data-gjor="ukeIgjen">Prøv igjen</button>`;
  if (!u || !tilstand.kvelder || plussDager(u.mandag, 6) < idag()) return `${topp('Legg ut treninger', 'Admin')}<p class="laster">Henter …</p>`;
  const slutt = plussDager(u.mandag, 6), dag = d => datotekst(d).split(' ').slice(1).join(' '), finnes = (tilstand.kvelder ?? []).filter(k => mandagI(k.okt.dato) === u.mandag);
  const uten = u.dager.filter(d => !d.en.soner.length).length, n = u.dager.length;
  return `${topp('Legg ut treninger', 'Spillerne ser ingenting før du legger ut')}
  <div class="kort rad"><button class="steg" data-gjor="ukeSteg" data-id="uke" data-steg="-1" aria-label="Uken før" ${mandagI(idag()) >= u.mandag ? 'disabled' : ''}>−</button>
    <div class="vokser midt"><strong>Uke ${ukenummer(u.mandag)}</strong><div class="dempet liten">${dag(u.mandag)} til ${dag(slutt)}</div></div>
    <button class="steg" data-gjor="ukeSteg" data-id="uke" data-steg="1" aria-label="Uken etter">+</button></div>
  ${finnes.length ? `<section class="stabel"><h2>Ligger ute</h2>${finnes.map(k => `<a class="valg" href="#dag/${encodeURIComponent(k.id)}"><span class="vokser"><strong>${esc(datotekst(k.okt.dato))}</strong><br><span class="dempet liten">${klokke(k.okt.fra)}–${klokke(k.okt.til)}</span></span>${ikon('videre')}</a>`).join('')}</section><h2>Nye</h2>` : ''}
  ${n ? `<p class="dempet liten">Dager, tider og baner er hentet fra forrige uke. Trykk på en dag for å velge aktiviteter eller endre den.</p>${u.dager.map(dagrad).join('')}` : `<p class="kort">${finnes.length ? 'Det er ingen flere dager å legge ut.' : 'Det finnes ingen tidligere uke å hente dagene fra.'} Legg til dagene dere skal trene.</p>`}
  <button class="knapp" data-gjor="nyUkedag">Legg til en dag</button>
  <div class="bunn">${uten ? `<p class="dempet liten midt">${uten === 1 ? 'Én dag' : `${uten} dager`} mangler aktivitet. Du kan legge ut likevel. Da melder spillerne seg på med «Jeg kommer», og du velger aktivitet senere.</p>` : ''}
    <button class="knapp hoved" data-gjor="leggUtUken" ${n ? '' : 'disabled'}>${n > 1 ? `Legg ut alle ${n}` : 'Legg ut'}</button>
    <a class="knapp" href="#ny">Legg ut bare én trening</a></div>`;
}

export const ukeValg = {
  ukeIgjen: () => { feil = null; tilstand.tegn(); },
  ukeSteg: el => {
    const u = hentUke(), til = plussDager(u.mandag, 7 * Number(el.dataset.steg));
    const bytt = async () => {
      if (!arkiv) arkiv = await data.hentArkiv();
      lagUke(til);
      tilstand.tegn();
    };
    if (u.dager.every(d => d.urort)) lagre(el, bytt);
    else dialog(`<h2>Bytte uke?</h2><p>Det du har valgt for uke ${ukenummer(u.mandag)}, blir borte.</p><button class="knapp hoved" type="submit">Bytt til uke ${ukenummer(til)}</button>`, bytt);
  },
  nyUkedag: () => {
    const u = hentUke(), sist = u.dager.at(-1), dato = ledigDag(u.mandag, idag(), [...u.dager, ...ute()].map(d => d.dato));
    const ny = { dato, fra: sist?.fra ?? '18:00', til: sist?.til ?? '20:00', baner: sist?.baner ?? 7, to: false, en: tomPlan(), tto: null, urort: true, valgSist: sist?.valgSist ?? 'fri', sist: '' };
    endreDager(l => [...l, ny]);
    location.hash = `#ukedag/${hentUke().dager.findIndex(d => d.dato === ny.dato && d.fra === ny.fra)}`;
  },
  lagreUkedag: el => lagre(el, async () => {
    const nr = Number(el.dataset.id), { felles, to, en, tto } = lesSkjema(null, null), u = hentUke();
    // Valgfri uten aktiviteter betyr at admin ikke har bestemt seg ennå.
    const plan = d => (d && !d.soner.length ? { ...d, valg: 'admin' } : d), e = plan(en), t = plan(tto);
    const nei = skjemafeil(felles, e, t, idag()) ?? (mandagI(felles.dato) !== u.mandag ? `Datoen er ikke i uke ${ukenummer(u.mandag)}.` : null)
      ?? ([...u.dager.filter((_, i) => i !== nr), ...ute()].some(d => d.dato === felles.dato && d.fra === felles.fra) ? 'Det er alt en trening på samme dag og tid.' : null);
    if (nei) throw brukerfeil(nei);
    const { valgSist, sist } = u.dager[nr];
    endreDager(l => l.map((d, i) => (i === nr ? { ...felles, to, en: e, tto: t, urort: !e.soner.length && !t?.soner.length, valgSist: en.valg, sist } : d)));
    location.hash = '#uke';
  }),
  fjernUkedag: el => { endreDager(l => l.filter((_, i) => i !== Number(el.dataset.id))); location.hash = '#uke'; },
  leggUtUken: async el => {
    const alle = hentUke().dager.length;
    const gikk = await lagre(el, async () => {
      const gammel = hentUke().dager.find(d => d.dato < idag());
      if (gammel) throw brukerfeil(`${datotekst(gammel.dato)} har vært. Ta den bort, eller velg en annen dato.`);
      // En dag tas ut av listen når den er lagret, så et avbrudd ikke gir to like treninger.
      while (hentUke().dager.length) {
        const [d] = hentUke().dager, felles = { dato: d.dato, fra: d.fra, til: d.til, baner: d.baner }, ny = { fordeling: null, format: nyttFormat() };
        const plan = p => { const { antallTester, ...r } = p; return { ...r, ...(p.soner.includes('test') ? { antallTester } : {}) }; };
        await data.lagreDeler(null, { ...felles, ...plan(d.en), ...ny }, null, d.to && d.tto ? { ...felles, ...plan(d.tto), ...ny } : null);
        endreDager(l => l.slice(1));
      }
      settUke(null);
    });
    if (!gikk) { tilstand.tegn(); return; }
    toast(alle === 1 ? 'Treningen er lagt ut' : `${alle} treninger er lagt ut`);
    location.hash = '#hjem';
  },
};
