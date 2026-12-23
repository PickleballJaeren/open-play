// Admin: åpne og endre treningen, og fordele baner mellom aktivitetene.
import { esc, topp, toast, dialog, lagre, brukerfeil } from './ui.js';
import { tilstand } from './tilstand.js';
import { hentForrige, settForrige } from './lager.js';
import { data } from './data.js';
import { SONER, OVELSER, treningsfeil, ibruk, lokalDato, nesteDato, tell, foreslaBaner, sonestatus, banenumre } from './pamelding.js';

const FORMAT = { niva: 'poeng', poengNiva: 15, poengSosial: 15 };
const bareAdmin = tittel => `${topp(tittel, 'Bare for admin')}<p>Lås opp admin på forsiden for å se denne siden.</p>`;

// ---------- Åpne og endre ----------
export function trening() {
  const { admin, okt } = tilstand;
  if (!admin) return bareAdmin('Trening');
  if (okt === undefined) return `${topp('Trening', 'Admin')}<p class="laster">Henter …</p>`;
  const f = hentForrige();
  const t = okt ?? { fra: '18:00', til: '20:00', baner: 7, soner: SONER.map(s => s.id), ovelser: OVELSER.map(o => o.id), ...f, dato: nesteDato(f.dato, lokalDato(new Date())) };
  const kryss = (navn, liste, valgt) => liste.map(x => `<label class="kryss"><input type="checkbox" name="${navn}" value="${x.id}" ${valgt.includes(x.id) ? 'checked' : ''}>${x.navn}</label>`).join('');
  return `${topp(okt ? 'Endre treningen' : 'Åpne påmelding', 'Admin')}
  <form class="stabel" id="treningsskjema">
    <div><label for="dato">Dato</label><input id="dato" type="date" value="${esc(t.dato)}"></div>
    <div class="tre"><div><label for="fra">Fra</label><input id="fra" type="time" value="${esc(t.fra)}"></div>
      <div><label for="til">Til</label><input id="til" type="time" value="${esc(t.til)}"></div>
      <div><label for="antallbaner">Baner</label><input id="antallbaner" type="number" inputmode="numeric" min="1" max="20" value="${esc(t.baner)}"></div></div>
    <fieldset class="kort"><legend>Hva kan spillerne velge?</legend>${kryss('soner', SONER, t.soner)}</fieldset>
    <fieldset class="kort"><legend>Øvelser i Teknikk</legend>${kryss('ovelser', OVELSER, t.ovelser)}</fieldset>
  </form>
  <div class="bunn"><button class="knapp hoved" data-gjor="lagreTrening">${okt ? 'Lagre' : 'Åpne påmelding'}</button>
  ${okt ? `<button class="knapp" data-gjor="stengApne">${okt.apen ? 'Steng påmeldingen' : 'Åpne påmeldingen igjen'}</button>
    <button class="knapp fare" data-gjor="avsluttTrening">Avslutt treningen</button>` : ''}</div>`;
}

// ---------- Fordele baner ----------
let utkast = null;

export function baner(_, ny) {
  const { admin, okt, pameldte } = tilstand;
  if (!admin) return bareAdmin('Fordel baner');
  if (!okt || !pameldte) return `${topp('Fordel baner', 'Admin')}<p>${okt === null ? 'Ingen trening er åpnet.' : 'Henter …'}</p>`;
  const n = tell(pameldte);
  if (ny || utkast?.okt !== okt.id) utkast = { okt: okt.id, f: { ...(okt.fordeling ?? foreslaBaner(n, okt.baner)) }, format: { ...FORMAT, ...okt.format } };
  const { f, format } = utkast, soner = SONER.filter(s => okt.soner.includes(s.id));
  const brukt = f.niva + f.sosial + f.teknikk, ledig = okt.baner - brukt, numre = banenumre(f);
  const kart = [...SONER.flatMap(s => numre[s.id].map(() => s.id)), ...Array(Math.max(0, ledig)).fill('ledig')];
  const status = Object.fromEntries(soner.map(s => [s.id, sonestatus(s.id, n, f[s.id])]));
  const steg = (gjor, id, verdi, navn, min, maks) => `<button class="steg" data-gjor="${gjor}" data-id="${id}" data-steg="-1" aria-label="Færre ${navn}" ${verdi <= min ? 'disabled' : ''}>−</button>
    <span class="tall stegtall">${verdi}</span><button class="steg" data-gjor="${gjor}" data-id="${id}" data-steg="1" aria-label="Flere ${navn}" ${verdi >= maks ? 'disabled' : ''}>+</button>`;
  const poengrad = (id, navn) => `<div class="rad"><span class="vokser">${navn}</span>${steg('poeng', id, format[id], `poeng i ${navn}`, 5, 50)}</div>`;
  const uenig = okt.fordeling && SONER.some(s => okt.fordeling[s.id] !== f[s.id]);
  return `${topp('Fordel baner', `${pameldte.length} påmeldt · ${okt.baner} ${okt.baner === 1 ? 'bane' : 'baner'}`)}
  <div class="banekart" role="img" aria-label="${soner.map(s => `${s.navn}: ${f[s.id]}`).join(', ')}. Ledig: ${ledig}">${kart.map((k, i) => `<span class="${k}">${i + 1}</span>`).join('')}</div>
  ${soner.map(s => `<div class="kort rad"><div class="vokser"><strong class="${s.id}tekst">${s.navn}</strong><div class="liten ${status[s.id].ok ? 'dempet' : 'varsel'}">${status[s.id].tekst}</div></div>${steg('antall', s.id, f[s.id], `baner til ${s.navn}`, 0, f[s.id] + ledig)}</div>`).join('')}
  <div class="rad"><p class="vokser">${ledig ? `${ledig} ${ledig === 1 ? 'bane er ledig' : 'baner er ledige'}.` : 'Alle banene er i bruk.'}</p><button class="knapp smal" data-gjor="foresla">Foreslå på nytt</button></div>
  ${okt.soner.includes('niva') || okt.soner.includes('sosial') ? `<section class="kort stabel"><h3>Kampformat</h3>
    ${okt.soner.includes('niva') ? `<div class="velger to" role="group" aria-label="Kampformat i Nivåspill">
      <button data-gjor="format" data-id="poeng" aria-pressed="${format.niva === 'poeng'}">Nivåspill til poeng</button>
      <button data-gjor="format" data-id="best3" aria-pressed="${format.niva === 'best3'}">Nivåspill best av 3</button></div>
      ${format.niva === 'poeng' ? poengrad('poengNiva', 'Nivåspill') : '<p class="dempet liten">Game til 11, vinn med 2.</p>'}` : ''}
    ${okt.soner.includes('sosial') ? poengrad('poengSosial', 'Sosial Americano') : ''}</section>` : ''}
  <div class="bunn"><p class="dempet liten midt">${okt.fordeling ? (uenig ? 'Spillerne ser fortsatt den forrige fordelingen.' : [okt.sosial, okt.niva].some(x => x?.status === 'spiller') ? 'Endringer gjelder fra neste runde.' : 'Spillerne ser denne fordelingen nå.') : 'Spillerne ser ikke banene før du viser dem.'}</p>
    <button class="knapp hoved" data-gjor="visBaner">${okt.fordeling ? 'Lagre' : 'Vis banene til spillerne'}</button></div>`;
}

// ---------- Knapper ----------
export const treningValg = {
  lagreTrening: async el => {
    const { okt, pameldte } = tilstand, valgt = navn => [...document.querySelectorAll(`#treningsskjema [name=${navn}]:checked`)].map(x => x.value);
    const verdi = id => document.getElementById(id).value;
    const soner = valgt('soner');
    const t = { dato: verdi('dato'), fra: verdi('fra').slice(0, 5), til: verdi('til').slice(0, 5), baner: Number(verdi('antallbaner')), soner, ovelser: soner.includes('teknikk') ? valgt('ovelser') : [] };
    const gikk = await lagre(el, async () => {
      // En trening som alt er i gang eller nettopp ferdig, skal fortsatt kunne rettes.
      const feil = treningsfeil(t, okt && t.dato === okt.dato ? t.dato : lokalDato(new Date())) ?? (okt ? ibruk(t, pameldte ?? []) : null);
      if (feil) throw brukerfeil(feil);
      if (!okt) return data.lagreOkt(null, { ...t, fordeling: null, format: { ...FORMAT, ...hentForrige().format } });
      const f = okt.fordeling, passer = f && f.niva + f.sosial + f.teknikk <= t.baner && SONER.every(s => !f[s.id] || soner.includes(s.id));
      return data.lagreOkt(okt.id, { ...t, fordeling: passer ? f : null });
    });
    if (!gikk) return;
    settForrige({ ...hentForrige(), ...t, ovelser: t.ovelser.length ? t.ovelser : OVELSER.map(o => o.id) });
    toast(okt ? 'Lagret' : 'Påmeldingen er åpen');
    location.hash = '#hjem';
  },
  stengApne: async el => {
    const { okt } = tilstand;
    if (!await lagre(el, () => data.lagreOkt(okt.id, { apen: !okt.apen }))) return;
    toast(okt.apen ? 'Påmeldingen er stengt' : 'Påmeldingen er åpen igjen');
    location.hash = '#hjem';
  },
  avsluttTrening: () => dialog(`<h2>Avslutte treningen?</h2>
    <p>Treningen forsvinner fra forsiden for alle, og kan ikke åpnes igjen. Resultatene finner du under Arkiv.</p>
    <button class="knapp fare" type="submit">Avslutt treningen</button>`, async () => {
    for (const [sone, navn] of [['niva', 'Nivåspill'], ['teknikk', 'Teknikk']]) {
      if (tilstand.okt[sone]?.status === 'spiller') throw brukerfeil(`${navn} pågår. Avslutt det under Styr treningen først, ellers blir ikke ratingen lagret.`);
    }
    await data.lagreOkt(tilstand.okt.id, { aktiv: false, apen: false });
    toast('Treningen er avsluttet');
    location.hash = '#hjem';
  }),
  antall: el => { utkast.f[el.dataset.id] += Number(el.dataset.steg); tilstand.tegn(); },
  poeng: el => { utkast.format[el.dataset.id] += Number(el.dataset.steg); tilstand.tegn(); },
  format: el => { utkast.format.niva = el.dataset.id; tilstand.tegn(); },
  foresla: () => { utkast.f = foreslaBaner(tell(tilstand.pameldte), tilstand.okt.baner); tilstand.tegn(); },
  visBaner: async el => {
    const { f, format } = utkast;
    if (!await lagre(el, () => data.lagreOkt(tilstand.okt.id, { fordeling: f, format }))) return;
    settForrige({ ...hentForrige(), format });
    toast('Spillerne ser banene nå');
    location.hash = '#hjem';
  },
};
