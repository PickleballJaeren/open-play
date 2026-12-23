import { KLUBB } from './konfig.js';
import { esc, ikon } from './ui.js';
import { tilstand } from './tilstand.js';
import { hentMeg } from './lager.js';

export function hjem() {
  const { spillere, admin } = tilstand;
  const meg = spillere?.find(s => s.id === hentMeg());
  return `
  <header class="rad"><div class="vokser"><h1 class="stor">Open Play</h1><div class="dempet liten">${esc(KLUBB.navn)}</div></div>
    <button class="ikon ring ${admin ? 'apen' : ''}" data-gjor="${admin ? 'laas' : 'pin'}" aria-label="${admin ? 'Lås admin' : 'Lås opp admin'}">${ikon(admin ? 'apen' : 'laas')}</button></header>
  ${meg ? `<div class="kort rad"><div class="vokser"><span class="dempet">Du er</span> <strong>${esc(meg.navn)}</strong></div>
    <a class="knapp smal" href="#hvem">Bytt</a></div>`
    : `<section class="kort stabel"><h2>Hvem er du?</h2><p>Finn navnet ditt i listen, eller legg det inn første gang.</p><a class="knapp hoved" href="#hvem">Velg deg selv</a></section>`}
  <section class="kort stabel"><h2>Ingen trening er åpnet</h2>
    <p class="dempet">Når påmeldingen åpner, velger du her hvordan du vil spille.</p>
    <div class="soner"><span class="sone sosial">Sosial Americano</span><span class="sone niva">Nivåspill</span><span class="sone teknikk">Teknikk</span></div></section>
  ${admin ? '<a class="knapp" href="#spillere">Spillere</a>' : ''}`;
}
