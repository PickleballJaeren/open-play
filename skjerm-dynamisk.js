// Det som er spesielt for Dynamisk Americano: fasestreken, «Slik blir kvelden», startnivå, klar for finalerundene, tidsvarselet og jevnheten.
// Nivåtallene vises bare for admin. Regnestykkene ligger i dynamisk.js.
import { esc, topp, toast, dialog, lagre, brukerfeil } from './ui.js';
import { tilstand } from './tilstand.js';
import { data } from './data.js';
import { banetekst, klokke } from './pamelding.js';
import { navn } from './skjerm-pamelding.js';
import { NAVN, runderI, rating, trekk, stopp, hindring, sisteBallNaa } from './neste-runde.js';
import { erFerdig, res, fylt, byttSpillere, alle } from './runde.js';
import { FASER, antallRunder, forFinalen, rundetekst, nivatall, jevnBane, jevnhet, ferdigTid, kuttRunde, dynamiskTabell, iFinalen } from './dynamisk.js';

const bareAdmin = tittel => `${topp(tittel, 'Bare for admin')}<p>Lås opp admin på forsiden for å se denne siden.</p>`;
const dyn = () => tilstand.okt?.dynamisk;
const komma = x => x.toFixed(1).replace('.', ',');
const spenn = (d, f) => { const fra = d.faser.slice(0, f).reduce((s, x) => s + x, 1), til = fra + d.faser[f] - 1; return fra === til ? `Runde ${fra}` : `Runde ${fra}–${til}`; };

// ---------- For alle ----------
/** Streken som viser hvor langt kvelden er kommet, med et felt for hver runde. */
export function fasestrek(r) {
  const d = dyn();
  let nr = 0;
  const felt = d.faser.map(n => `<span>${Array.from({ length: n }, () => { nr++; return `<i class="${nr < r.nr || (nr === r.nr && erFerdig(r)) ? 'spilt' : nr === r.nr ? 'naa' : ''}"></i>`; }).join('')}</span>`).join('');
  return `<div class="fasestrek"><div aria-hidden="true">${felt}</div><p><strong>${rundetekst(d, r)}</strong><span>${FASER[r.fase - 1]}</span></p></div>`;
}
/** Påmeldingen: hva som skjer i de tre fasene. */
export function slikBlirKvelden(d) {
  const kort = (f, tekst) => `<section class="kort ${f === 2 ? 'varselkort' : ''}"><h3 class="fasenavn">${f + 1}. ${FASER[f]}</h3><p>${spenn(d, f)}, til ${d.poeng[f]} poeng. ${tekst}</p></section>`;
  return `<p>Ny makker og nye motstandere hele kvelden. Kampene blir jevnere etter hvert.</p>
  ${kort(0, 'Du spiller med folk på alle nivåer.')}${kort(1, 'Appen finner nivået ditt.')}${kort(2, 'Alle starter på 0 poeng og møter spillere på sitt nivå. Flest poeng her vinner kvelden.')}
  <p class="dempet liten">Står noen likt til slutt, avgjør poengene fra alle rundene.</p>`;
}
/** Beskjeden når så mange baner er ferdige at resten skal stoppe, ellers tom. */
export function sisteBall(r, tekst = 'Spill ferdig ballvekslingen, og før stillingen slik den er. Poengene som ikke ble spilt, deles likt mellom lagene.') {
  if (!sisteBallNaa(r)) return '';
  return `<section class="kort varselkort sisteball" role="status"><strong>Siste ball!</strong><p>${tekst}</p></section>`;
}
/** 'teller 6–5' når kampen ble stoppet før alle poengene var spilt, ellers tom. */
export function teller(r, k) {
  const x = res(r, k), f = fylt(r, k);
  return x && !x.strok && f.a !== x.a ? `teller ${f.a}–${f.b}` : '';
}
/** De med flest poeng hele kvelden, eller null før finalerundene. */
export function flestPoeng(runder) {
  if (!iFinalen(runder)) return null;
  const liste = dynamiskTabell(runder, true).filter(x => x.plass === 1);
  return liste.length ? { ider: liste.map(x => x.id), poeng: liste[0].poeng } : null;
}

// ---------- Startnivå ----------
const pameldte = () => tilstand.pameldte.filter(p => p.sone === 'sosial').map(p => p.id);
const harRating = id => { const s = tilstand.spillere.find(x => x.id === id); return s?.rating !== undefined || (s?.startrating ?? 1000) !== 1000; };
const satt = id => (dyn().start ?? []).some(x => x.id === id);

export function startniva() {
  const { admin, okt, runder, spillere } = tilstand;
  if (!admin) return bareAdmin('Startnivå');
  if (!okt || !runder || !spillere || !tilstand.pameldte) return `${topp('Startnivå', '', '#styr')}<p class="laster">Henter …</p>`;
  if (!dyn() || okt.sosial) return `${topp('Startnivå', '', '#styr')}<p>${dyn() ? 'Treningen er i gang, så startnivået kan ikke endres. Du kan flytte spillere før finalerundene.' : 'Startnivå brukes bare i Dynamisk Americano.'}</p>`;
  const tall = nivatall([], { ...dyn(), juster: [] }, rating, pameldte()), liste = [...tall].sort((a, b) => b[1] - a[1]);
  return `${topp('Startnivå', `${NAVN.sosial}, ${liste.length} spillere`, '#styr')}
  <p>Tallet er ratingen fra Nivåspill. Trykk på en spiller for å endre det for i kveld. Bare du ser det, og ratingen endres ikke.</p>
  <ul class="liste">${liste.map(([id, t]) => `<li><button class="valg" data-gjor="dynStart" data-id="${esc(id)}"><span class="vokser">${esc(navn(id))}${satt(id) ? '<br><span class="dempet liten">Satt av deg</span>' : harRating(id) ? '' : '<br><span class="varsel liten">Mangler rating</span>'}</span><span class="tall">${Math.round(t)}</span></button></li>`).join('') || '<li>Ingen er påmeldt ennå.</li>'}</ul>
  <div class="bunn"><a class="knapp hoved" href="#styr">Ferdig</a></div>`;
}

// ---------- Klar for finalerundene ----------
// utkast: { grunnlag, runde, fra, tall, valgt }. fra er nivåtallene før admin flyttet noen.
let utkast = null;

export function finalen(_, ny) {
  const { admin, okt, runder, spillere } = tilstand, tittel = 'Klar for finalerundene';
  if (!admin) return bareAdmin(tittel);
  if (!okt || !runder || !spillere || !tilstand.pameldte) return `${topp(tittel, '', '#styr')}<p class="laster">Henter …</p>`;
  const spilt = runderI('sosial'), d = dyn();
  if (stopp('sosial') !== 'finale') return `${topp(tittel, '', '#styr')}<p>${iFinalen(spilt) ? 'Finalerundene er i gang.' : 'Banene i finalen settes når den siste runden i Tilpasning er ferdig.'}</p><a class="knapp" href="#styr">Styr treningen</a>`;
  const grunnlag = JSON.stringify([okt.id, d, okt.banenr ?? okt.fordeling, pameldte(), spilt.map(r => [r.kamper.map(k => [...k.a, ...k.b]), Object.entries(r.resultat).sort().map(([k, x]) => [k, x.a, x.b])])]);
  if (ny || utkast?.grunnlag !== grunnlag) {
    const runde = trekk('sosial');
    if (!runde) return `${topp(tittel, '', '#styr')}<p class="varsel">${hindring('sosial')}</p>`;
    if (!ny && utkast) toast('Noe er endret, så banene er satt opp på nytt');
    const fra = nivatall(spilt, d, rating, pameldte());
    utkast = { grunnlag, runde, fra, tall: new Map(fra), valgt: null };
  }
  const { runde, tall, valgt } = utkast, knapp = id => `<button class="valg byttvalg" data-gjor="dynVelg" data-id="${esc(id)}" aria-pressed="${id === valgt}"><span class="vokser">${esc(navn(id))}</span><span class="dempet liten">${Math.round(tall.get(id))}</span></button>`;
  const forst = id => spilt.find(r => alle(r).includes(id))?.nr, se = alle(runde).map(id => {
    const nr = forst(id), hvorfor = !nr ? 'har ikke spilt ennå' : nr > 1 ? `kom i runde ${nr}` : !harRating(id) && !satt(id) ? 'manglet rating før start' : '';
    return hvorfor && `<li><strong>${esc(navn(id))}</strong>: ${Math.round(tall.get(id))}, ${hvorfor}</li>`;
  }).filter(Boolean);
  return `${topp(tittel, `Runde ${spilt.at(-1).nr} av ${antallRunder(d)} er ferdig`, '#styr')}
  <p class="dempet">Banene er satt etter nivåtallet, og bane 1 er øverst. Trykk på to spillere for å bytte dem. Bare du ser denne siden.</p>
  ${se.length ? `<section class="kort varselkort"><h3>Se ekstra på disse</h3><ul class="ekstra">${se.join('')}</ul></section>` : ''}
  ${runde.kamper.map(k => `<section class="stabel"><h2>Bane ${k.bane}</h2><div class="tolag">${[...k.a, ...k.b].sort((x, y) => tall.get(y) - tall.get(x)).map(knapp).join('')}</div></section>`).join('')}
  ${runde.hviler.length ? `<section class="stabel"><h2>Hviler</h2><div class="tolag">${runde.hviler.map(knapp).join('')}</div></section>` : ''}
  <div class="bunn festet">${valgt ? `<p class="midt"><strong>${esc(navn(valgt))}</strong><br><span class="dempet liten">Trykk på en annen for å bytte plass</span></p>` : ''}<button class="knapp hoved" data-gjor="dynFinale">Start finalerundene</button></div>`;
}

// ---------- Styr treningen ----------
const kl = ms => klokke(new Date(ms).toTimeString().slice(0, 5));
let beholdt = null;   // runden admin sist valgte å beholde alle rundene i

/** Hvor lenge det er til de er ferdige, og et forslag når de ligger etter. */
function tempo(runder, bareSent) {
  const { okt, okt2 } = tilstand, d = dyn(), r = runder.at(-1), naa = Date.now(), slutt = ferdigTid(runder, d, naa);
  if (!slutt || okt.sosial.siste || (r.nr === antallRunder(d) && erFerdig(r))) return '';
  const plan = new Date(`${okt.dato}T${okt.til}:00`).getTime(), kuttet = kuttRunde(d, r.nr), idag = new Date(naa).toDateString() === new Date(plan).toDateString();
  // Er det en del til etterpå, er det ikke denne delen som skal være ferdig til sluttiden.
  const sent = idag && !okt2 && slutt > plan + 3 * 60e3;
  if (bareSent && (!sent || !kuttet || beholdt === `${okt.id}/${r.nr}`)) return '';
  if (!sent || !kuttet || beholdt === `${okt.id}/${r.nr}`) return `<p class="dempet liten">Med dette tempoet er dere ferdige omtrent ${kl(slutt)}.</p>`;
  return `<section class="kort stabel varselkort"><div><h3>Dere ligger etter</h3><p>Med dette tempoet er dere ferdige ${kl(slutt)}, og treningen slutter ${klokke(okt.til)}. Kutter du én runde før finalen, blir det omtrent ${kl(ferdigTid(runder, kuttet, naa))}.</p></div>
    <div class="tolag"><button class="knapp" data-gjor="dynKutt" data-id="${r.nr}">Kutt én runde</button><button class="knapp" data-gjor="dynBehold" data-id="${r.nr}">Behold alle</button></div></section>`;
}
/** Siste ball til admin i de andre Americano-formatene, med banene det gjelder. Ellers tom. */
export function ballvarsel() {
  const r = runderI('sosial').at(-1);
  return r ? sisteBall(r, `${banetekst(r.kamper.filter(k => !res(r, k)).map(k => k.bane))} spiller ferdig ballvekslingen og fører stillingen slik den er. Appen deler resten av poengene likt.`) : '';
}
/** Det admin må ta stilling til nå i Dynamisk Americano, øverst på styringssiden. Ellers tom. */
export function dynamiskVarsel() {
  const runder = runderI('sosial'), r = runder.at(-1), igjen = r.kamper.filter(k => !res(r, k)).map(k => k.bane);
  return `${sisteBall(r, `${banetekst(igjen)} spiller ferdig ballvekslingen og fører stillingen slik den er.`)}${stopp('sosial') === 'finale' ? '<a class="knapp hoved" href="#finalen">Se banene og start finalerundene</a>' : ''}${tempo(runder, true)}`;
}
/** Alt om Dynamisk Americano på siden til aktiviteten når treningen er i gang. */
export function dynamiskStyr() {
  const runder = runderI('sosial'), r = runder.at(-1), snitt = jevnhet(runder), igjen = r.kamper.filter(k => !res(r, k)).map(k => k.bane);
  const ball = sisteBall(r, `${banetekst(igjen)} spiller ferdig ballvekslingen og fører stillingen slik den er. Appen deler resten av poengene likt.`);
  return `${fasestrek(r)}${ball}${stopp('sosial') === 'finale' ? '<a class="knapp hoved" href="#finalen">Se banene og start finalerundene</a>' : ''}${tempo(runder)}
  ${snitt.some(x => x !== null) ? `<div class="jevnhet"><strong>Er kampene jevnere?</strong>${FASER.map((f, i) => (snitt[i] === null ? '' : `<p><span>${f}</span><span>vunnet med ${komma(snitt[i])}${i === r.fase - 1 && !(erFerdig(r) && r.nr === dyn().faser.slice(0, i + 1).reduce((s, x) => s + x, 0)) ? ' så langt' : ''}</span></p>`)).join('')}<p class="dempet liten">Snittet i poeng, regnet om til kamper til 15.</p></div>` : ''}`;
}
/** Teksten når neste runde er den første finalerunden, for spillerne. */
export const FINALE_SNART = 'Finalerundene starter snart. Alle begynner på 0 poeng.';
export const finaleSnart = () => !!dyn() && stopp('sosial') === 'finale';

// ---------- Knapper ----------
const lagreDyn = felter => data.lagreOkt(tilstand.okt.id, { dynamisk: { ...dyn(), ...felter } });
export const dynamiskValg = {
  dynStart: el => {
    const { id } = el.dataset, naa = Math.round(nivatall([], { ...dyn(), juster: [] }, rating, [id]).get(id));
    dialog(`<h2>${esc(navn(id))}</h2><label for="starttall">Startnivå i kveld</label><input id="starttall" name="tall" inputmode="numeric" maxlength="4" autocomplete="off" value="${naa}">
      <p class="dempet liten">Ratingen er ${rating(id)}. 100 poeng opp eller ned er en tydelig forskjell.</p>
      <button class="knapp hoved" type="submit">Lagre</button>${satt(id) ? '<button class="knapp" type="submit" value="fjern">Bruk ratingen</button>' : ''}`, async (f, knapp) => {
      const tall = Number(f.tall.value), fjern = knapp?.value === 'fjern' || tall === rating(id);
      if (!fjern && !(Number.isInteger(tall) && tall >= 100 && tall <= 3000)) throw brukerfeil('Skriv et tall mellom 100 og 3000.');
      await lagreDyn({ start: [...(dyn().start ?? []).filter(x => x.id !== id), ...(fjern ? [] : [{ id, tall }])] });
    });
  },
  dynVelg: el => {
    const { id } = el.dataset, { valgt, runde, tall } = utkast;
    utkast.valgt = null;
    if (!valgt) utkast.valgt = id;
    else if (valgt !== id) {
      const bane = x => runde.kamper.find(k => [...k.a, ...k.b].includes(x))?.bane;
      if (bane(id) === bane(valgt)) toast('De to er på samme bane. Appen setter lagene så jevne som mulig.');
      else {
        // Den som flyttes, tar over nivåtallet til plassen, så han blir der også når neste finalerunde settes opp.
        if (bane(id) && bane(valgt)) { const t = tall.get(id); tall.set(id, tall.get(valgt)); tall.set(valgt, t); }
        const ny = byttSpillere(runde, id, valgt);
        utkast.runde = { ...ny, kamper: ny.kamper.map(k => ([id, valgt].some(x => [...k.a, ...k.b].includes(x)) ? jevnBane(k, runderI('sosial'), tall) : k)) };
      }
    }
    tilstand.tegn();
  },
  dynFinale: async el => {
    const { runde, fra, tall } = utkast, nye = [...tall].filter(([id, t]) => t !== fra.get(id)).map(([id, t]) => ({ id, tall: Math.round((t - fra.get(id)) * 10) / 10, nr: runde.nr })), { okt } = tilstand;
    if (!await lagre(el, async () => {
      await data.nesteRunde(okt.id, runde);
      if (nye.length) await data.lagreOkt(okt.id, { dynamisk: { ...okt.dynamisk, juster: [...(okt.dynamisk.juster ?? []), ...nye] } });
    })) return;
    utkast = null;
    toast('Finalerundene er i gang');
    location.hash = '#styr';
  },
  dynKutt: el => lagre(el, async () => {
    const ny = kuttRunde(dyn(), runderI('sosial').at(-1).nr);
    if (!ny) throw brukerfeil('Det er ingen runder igjen å kutte før finalen.');
    await lagreDyn({ faser: ny.faser });
    toast(`Finalerundene starter etter runde ${forFinalen(ny)}`);
  }),
  dynBehold: el => { beholdt = `${tilstand.okt.id}/${el.dataset.id}`; tilstand.tegn(); },
};
