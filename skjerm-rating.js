// Ratinglister: Nivåspill, Allround og kategoriene i Teknikk.
import { esc, topp } from './ui.js';
import { tilstand } from './tilstand.js';
import { hentMeg } from './lager.js';
import { KATEGORIER } from './pamelding.js';
import { allround } from './teknikk.js';

const LISTER = [
  { id: 'niva', navn: 'Nivåspill', verdi: s => s.rating, info: 'Alle starter på 1000 hvis ikke admin har satt et annet startnivå. Du kommer på listen etter første kveld med Nivåspill.' },
  { id: 'allround', navn: 'Allround', verdi: allround, info: 'Snittet av kategoriene i Teknikk, for dem som har spilt minst tre av dem.' },
  ...KATEGORIER.map(k => ({
    ...k, verdi: s => s.teknikk?.rating?.[k.id],
    info: `${{ soft: 'Fra Dink and Volley.', power: 'Fra Volley Reset og Volley Drive.', defense: 'Fra 3rd Shot Drop.', singles: 'Fra Singles.' }[k.id]} Alle starter på 1000.`,
  })),
];

export function rating(id) {
  const { spillere } = tilstand, meg = hentMeg(), valgt = LISTER.find(l => l.id === id) ?? LISTER[0];
  if (!spillere) return `${topp('Ratinglister', '')}<p class="laster">Henter …</p>`;
  const liste = spillere.map(s => ({ s, v: valgt.verdi(s) })).filter(x => x.v != null).sort((a, b) => b.v - a.v);
  return `${topp('Ratinglister', valgt.navn)}
  <nav class="faner" aria-label="Velg liste">${LISTER.map(l => `<a href="#rating/${l.id}" class="${l.id}" ${l === valgt ? 'aria-current="page"' : ''}>${l.navn}</a>`).join('')}</nav>
  ${liste.length ? `<ol class="stilling">${liste.map(({ s, v }) => `<li class="${s.id === meg ? 'meg' : ''}"><span class="tall dempet">${liste.findIndex(x => x.v === v) + 1}</span><a class="vokser navnlenke" href="#${valgt.id === 'niva' ? 'profil' : 'profilteknikk'}/${encodeURIComponent(s.id)}">${esc(s.navn)}</a><span class="tall">${v}</span></li>`).join('')}</ol>` : '<p>Ingen er på denne listen ennå.</p>'}
  <p class="dempet liten">${valgt.info} Trykk på et navn for å åpne profilen.</p>`;
}
