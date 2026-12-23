import { esc, topp, toast, dialog, brukerfeil } from './ui.js';
import { tilstand } from './tilstand.js';
import { hentMeg, settMeg } from './lager.js';
import { data } from './data.js';
import { navnefeil, ryddNavn, sokSpillere, lignendeSpillere } from './navn.js';

function velg(id) {
  settMeg(id);
  toast(`Hei, ${tilstand.spillere.find(s => s.id === id)?.navn.split(' ')[0] ?? 'du'}!`);
  location.hash = '#hjem';
}

const rader = (liste, meg) => liste.map(s => `<li><button class="valg" data-gjor="velg" data-id="${esc(s.id)}" aria-pressed="${s.id === meg}">${esc(s.navn)}</button></li>`).join('');

export function hvem(sok = '') {
  return `${topp('Hvem er du?', 'Appen husker valget på denne enheten')}
  <div><label for="sok">Søk etter navnet ditt</label><input id="sok" type="search" autocomplete="off" value="${esc(sok)}"></div>
  <ul class="liste" id="treff">${treff(sok)}</ul>
  <div class="bunn"><button class="knapp" data-gjor="ny">Jeg står ikke i listen</button></div>`;
}

export function treff(sok) {
  const alle = tilstand.spillere;
  if (!alle) return '<li class="dempet">Henter spillere …</li>';
  if (!alle.length) return '<li class="dempet">Ingen er registrert ennå. Du blir den første.</li>';
  return rader(sokSpillere(alle, sok), hentMeg()) || '<li class="dempet">Ingen treff. Legg deg til nederst.</li>';
}

export const hvemValg = {
  velg: el => velg(el.dataset.id),
  ny: () => {
    const start = document.getElementById('sok')?.value ?? '';
    let vist = '';
    const form = dialog(`<h2>Legg til deg selv</h2>
      <div><label for="nyttnavn">Fornavn og etternavn</label><input id="nyttnavn" maxlength="60" autocomplete="name" value="${esc(start)}"></div>
      <div id="lignende" class="stabel" hidden></div>
      <button class="knapp hoved" type="submit">Legg til</button>`, async f => {
      const navn = ryddNavn(f.nyttnavn.value), feil = navnefeil(navn);
      if (feil) throw brukerfeil(feil);
      // Første gang noen med samme fornavn finnes, spør vi før vi lager en ny.
      const like = lignendeSpillere(tilstand.spillere ?? [], navn);
      const boks = f.querySelector('#lignende');
      if (like.length && vist !== navn) {
        vist = navn;
        boks.hidden = false;
        boks.innerHTML = `<p>Er du en av disse?</p><ul class="liste">${rader(like)}</ul>`;
        throw brukerfeil('Trykk på navnet hvis det er deg, eller Legg til en gang til.');
      }
      try {
        settMeg(await data.leggTilSpiller(navn));
      } catch (e) {
        if (e.finnes) { vist = navn; }
        throw e;
      }
      toast(`Velkommen, ${navn.split(' ')[0]}!`);
      location.hash = '#hjem';
    });
    form.addEventListener('click', e => {
      const knapp = e.target.closest('[data-gjor=velg]');
      if (knapp) { e.preventDefault(); document.getElementById('dialog').close(); velg(knapp.dataset.id); }
    });
  },
};
