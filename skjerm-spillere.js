// Admin: rette navn, sette startnivå og fjerne spillere.
import { STARTNIVAER } from './konfig.js';
import { esc, topp, toast, dialog, brukerfeil } from './ui.js';
import { tilstand } from './tilstand.js';
import { data } from './data.js';
import { ratingTil } from './nivaspill.js';
import { navnefeil, ryddNavn, navnTilId } from './navn.js';

export function spillere() {
  const { spillere: alle, admin } = tilstand;
  if (!admin) return `${topp('Spillere', 'Bare for admin')}<p>Lås opp admin på forsiden for å se denne siden.</p>`;
  return `${topp('Spillere', `${alle?.length ?? 0} registrert`)}
  <p class="dempet liten">Trykk på en spiller for å rette navnet eller sette startnivå.</p>
  <ul class="liste">${(alle ?? []).map(s => `<li><button class="valg" data-gjor="rediger" data-id="${esc(s.id)}"><span class="vokser" style="flex:1">${esc(s.navn)}</span><span class="dempet">${ratingTil(s)}</span></button></li>`).join('') || '<li class="dempet">Ingen er registrert ennå.</li>'}</ul>
  <div class="bunn"><button class="knapp hoved" data-gjor="leggtil">Legg til spiller</button></div>`;
}

function sjekkNavn(navn, egenId) {
  const feil = navnefeil(navn);
  if (feil) throw brukerfeil(feil);
  const lik = tilstand.spillere.find(s => s.id !== egenId && navnTilId(s.navn) === navnTilId(navn));
  if (lik) throw brukerfeil(`${lik.navn} er allerede registrert.`);
}

export const spillereValg = {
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
      <button class="knapp fare" type="submit" value="fjern">Fjern spilleren</button>`, async (f, knapp) => {
      if (knapp?.value === 'fjern') {
        if (knapp.dataset.sikker) { await data.fjernSpiller(s.id); toast(`${s.navn} er fjernet`); return; }
        knapp.dataset.sikker = '1';
        knapp.textContent = `Ja, fjern ${s.navn}`;
        throw brukerfeil('Spilleren forsvinner fra listene. Trykk en gang til for å bekrefte.');
      }
      sjekkNavn(f.navn.value, s.id);
      await data.endreSpiller(s.id, { navn: ryddNavn(f.navn.value), startrating: niva });
      toast('Lagret');
    });
    form.querySelectorAll('[data-niva]').forEach(k => {
      k.onclick = () => {
        niva = Number(k.dataset.niva);
        form.querySelectorAll('[data-niva]').forEach(x => x.setAttribute('aria-pressed', x === k));
      };
    });
  },
};
