// Admin: rette navn, sette startnivå, endre og nullstille rating, og fjerne, hente tilbake og slette spillere.
import { STARTNIVAER } from './konfig.js';
import { esc, topp, toast, dialog, dialogSlett, lagre, ikon, brukerfeil } from './ui.js';
import { tilstand } from './tilstand.js';
import { data } from './data.js';
import { ratingTil } from './nivaspill.js';
import { KATEGORIER, datotekst } from './pamelding.js';
import { lesRatinger, MINST_RATING, STORST_RATING } from './teknikk.js';
import { navnefeil, ryddNavn, navnTilId } from './navn.js';

export function spillere() {
  const { spillere: alle, admin } = tilstand;
  if (!admin) return `${topp('Spillere', 'Bare for admin')}<p>Lås opp admin på forsiden for å se denne siden.</p>`;
  return `${topp('Spillere', `${alle?.length ?? 0} registrert`)}
  <a class="valg" href="#testkveld"><span class="vokser"><strong>Registrer tester</strong><br><span class="dempet liten">Før resultater for flere spillere</span></span>${ikon('videre')}</a>
  <p class="dempet liten">Trykk på en spiller for å rette navnet, endre rating eller sette startnivå.</p>
  <ul class="liste">${(alle ?? []).map(s => `<li><button class="valg" data-gjor="rediger" data-id="${esc(s.id)}"><span class="vokser" style="flex:1">${esc(s.navn)}</span><span class="dempet">${ratingTil(s)}</span></button></li>`).join('') || '<li class="dempet">Ingen er registrert ennå.</li>'}</ul>
  <div class="bunn"><button class="knapp hoved" data-gjor="leggtil">Legg til spiller</button>
    <a class="valg" href="#fjernede"><span class="vokser">Fjernede spillere</span>${ikon('videre')}</a>
    <button class="knapp fare" data-gjor="nullstillAlle">Nullstill rating for alle</button></div>`;
}

export function fjernede() {
  const { alle, admin } = tilstand;
  if (!admin) return `${topp('Fjernede spillere', 'Bare for admin')}<p>Lås opp admin på forsiden for å se denne siden.</p>`;
  const liste = (alle ?? []).filter(s => !s.aktiv);
  return `${topp('Fjernede spillere', `${liste.length} fjernet`, '#spillere')}
  <p class="dempet liten">De som er fjernet, vises ikke i lister, men rating og historikk er tatt vare på. Slett for godt når noen vil ha opplysningene sine bort.</p>
  <ul class="liste">${liste.map(s => `<li class="kort stabel"><strong>${esc(s.navn)}</strong><div class="tolag"><button class="knapp" data-gjor="hentTilbake" data-id="${esc(s.id)}">Hent tilbake</button><button class="knapp fare" data-gjor="slettSpiller" data-id="${esc(s.id)}">Slett for godt</button></div></li>`).join('') || '<li class="dempet">Ingen er fjernet.</li>'}</ul>`;
}

/** Rating kan ikke endres eller nullstilles mens en kveld er åpen, for den settes tilbake hvis admin åpner kvelden igjen. */
function krevIngenKveld(soner = ['niva', 'teknikk']) {
  if (tilstand.kvelder?.some(k => soner.some(s => k.okt[s]))) throw brukerfeil('En trening er startet, men ikke avsluttet. Avslutt den under Styr treningen først. Ellers kan de gamle ratingene komme tilbake.');
}
const nullstillvalg = `<fieldset class="kort"><legend>Hva skal nullstilles?</legend>
  <label class="kryss"><input type="checkbox" name="soner" value="niva" checked>Rating i Nivåspill</label>
  <label class="kryss"><input type="checkbox" name="soner" value="teknikk" checked>Ratingene i Teknikk</label></fieldset>
  <label class="kryss kort"><input type="checkbox" name="historikk"><span>Slett også historikken i profilen</span></label>`;
async function nullstill(id, f) {
  krevIngenKveld();
  const soner = [...f.querySelectorAll('[name=soner]:checked')].map(x => x.value);
  if (!soner.length) throw brukerfeil('Velg hva som skal nullstilles.');
  await data.nullstillRating(id, soner, f.historikk.checked);
}

function endreRating(s) {
  const felter = [{ id: 'niva', navn: 'Nivåspill', v: s.rating }, ...KATEGORIER.map(k => ({ ...k, v: s.teknikk?.rating?.[k.id] }))];
  const rad = k => `<div class="testrad"><label for="r-${k.id}">${esc(k.navn)}</label><input id="r-${k.id}" data-rating="${k.id}" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="–" value="${k.v ?? ''}"></div>`;
  dialog(`<h2>Rating for ${esc(s.navn)}</h2>
    ${rad(felter[0])}<h3>Teknikk</h3>${felter.slice(1).map(rad).join('')}
    <p class="dempet liten">Skriv et tall fra ${MINST_RATING} til ${STORST_RATING}. 1000 er vanlig. La feltet stå tomt der spilleren ikke har rating.</p>
    <button class="knapp hoved" type="submit">Lagre</button>`, async f => {
    const { feil, niva, teknikk } = lesRatinger(Object.fromEntries([...f.querySelectorAll('[data-rating]')].map(x => [x.dataset.rating, x.value])), s);
    if (feil) throw brukerfeil(feil);
    const soner = [niva !== undefined && 'niva', Object.keys(teknikk).length && 'teknikk'].filter(Boolean);
    if (!soner.length) return;
    krevIngenKveld(soner);
    await data.settRating(s.id, { niva, teknikk });
    toast('Ratingen er lagret');
  });
}

function sjekkNavn(navn, egenId) {
  const feil = navnefeil(navn);
  if (feil) throw brukerfeil(feil);
  const lik = tilstand.spillere.find(s => s.id !== egenId && navnTilId(s.navn) === navnTilId(navn));
  if (lik) throw brukerfeil(`${lik.navn} er allerede registrert.`);
}

export const spillereValg = {
  nullstillAlle: () => dialogSlett(`<h2>Nullstille rating for alle?</h2>${nullstillvalg}
    <p>Alle begynner på startnivået sitt igjen, også spillere som er fjernet.</p>`, 'Nullstill for alle', async f => {
    await nullstill(null, f);
    toast('Ratingen er nullstilt for alle');
  }),
  hentTilbake: el => lagre(el, async () => {
    const s = tilstand.alle.find(x => x.id === el.dataset.id);
    sjekkNavn(s.navn, s.id);
    await data.endreSpiller(s.id, { aktiv: true });
    toast(`${s.navn} er tilbake`);
  }),
  slettSpiller: el => {
    const s = tilstand.alle.find(x => x.id === el.dataset.id);
    dialogSlett(`<h2>Slette ${esc(s.navn)} for godt?</h2>
      <p>Navn, rating og historikk slettes. I de andres kamper og i gamle treninger står det «Slettet spiller» i stedet.</p>`, 'Slett for godt', async () => {
      // Den åpne treningen skriver spillerne fortløpende, så der må han være ute først.
      const med = tilstand.kvelder?.find(k => k.pameldte?.some(p => p.id === s.id || p.med?.includes(s.id)) || JSON.stringify([k.okt, k.okt2]).includes(`"${s.id}"`));
      if (med || JSON.stringify(tilstand.runder ?? {}).includes(`"${s.id}"`)) throw brukerfeil(`Spilleren er med ${datotekst((med ?? tilstand).okt.dato).toLowerCase()}. Avslutt den treningen først, eller meld spilleren av.`);
      await data.slettSpiller(s.id);
      toast('Spilleren er slettet for godt');
    });
  },
  leggtil: () => dialog(`<h2>Legg til spiller</h2>
    <div><label for="navn">Fornavn og etternavn</label><input id="navn" maxlength="60" autocomplete="off"></div>
    <button class="knapp hoved" type="submit">Legg til</button>`, async f => {
    sjekkNavn(f.navn.value);
    await data.leggTilSpiller(f.navn.value);
    toast('Spilleren er lagt til');
  }),
  rediger: el => {
    const s = tilstand.spillere.find(x => x.id === el.dataset.id);
    if (!s) return;
    let niva = s.startrating;
    const form = dialog(`<h2>${esc(s.navn)}</h2>
      <div><label for="navn">Navn</label><input id="navn" maxlength="60" autocomplete="off" value="${esc(s.navn)}"></div>
      ${s.rating !== undefined ? `<p>Rating i Nivåspill: <strong>${s.rating}</strong></p>` : `<div><label id="nivatekst">Startnivå i Nivåspill</label><div class="velger" role="group" aria-labelledby="nivatekst">
        ${STARTNIVAER.map(n => `<button type="button" data-niva="${n.verdi}" aria-pressed="${n.verdi === niva}"><b>${n.verdi}</b>${esc(n.navn)}</button>`).join('')}</div>
        <p class="dempet liten" style="margin-top:8px">Brukes til å fordele baner til spilleren har fått en egen rating.</p></div>`}
      <button class="knapp hoved" type="submit">Lagre</button>
      <button class="knapp" type="button" data-rediger-rating>Endre rating</button>
      ${s.rating !== undefined || s.teknikk ? '<button class="knapp" type="button" data-nullstill>Nullstill rating</button>' : ''}
      <button class="knapp fare" type="submit" value="fjern">Fjern spilleren</button>`, async (f, knapp) => {
      if (knapp?.value === 'fjern') {
        if (knapp.dataset.sikker) { await data.fjernSpiller(s.id); toast(`${s.navn} er fjernet`); return; }
        knapp.dataset.sikker = '1';
        knapp.textContent = `Ja, fjern ${s.navn}`;
        throw brukerfeil('Spilleren forsvinner fra listene, men kan hentes tilbake under Fjernede spillere. Trykk en gang til for å bekrefte.');
      }
      sjekkNavn(f.navn.value, s.id);
      await data.endreSpiller(s.id, { navn: ryddNavn(f.navn.value), startrating: niva });
      toast('Lagret');
    });
    form.querySelector('[data-rediger-rating]').addEventListener('click', () => endreRating(s));
    form.querySelector('[data-nullstill]')?.addEventListener('click', () => {
      dialog(`<h2>Nullstille ${esc(s.navn)}?</h2>${nullstillvalg}
        <p>Spilleren begynner på startnivået igjen. Dette kan ikke angres.</p>
        <button class="knapp fare" type="submit">Nullstill</button>`, async f => {
        await nullstill(s.id, f);
        toast('Ratingen er nullstilt');
      });
    });
    form.querySelectorAll('[data-niva]').forEach(k => {
      k.onclick = () => {
        niva = Number(k.dataset.niva);
        form.querySelectorAll('[data-niva]').forEach(x => x.setAttribute('aria-pressed', x === k));
      };
    });
  },
};
