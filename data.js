// Velger datakilde. Skjermene kjenner bare denne filen, aldri Firebase direkte.
//
// Begge kildene har samme funksjoner:
//   start()                         gjør klar innlogging
//   lyttSpillere(cb, feil)          cb([{id, navn, startrating}]), også ved endringer
//   lyttAdmin(cb)                   cb(true | false)
//   leggTilSpiller(navn)            -> id. Kaster brukerfeil med finnes: id hvis navnet er i bruk
//   endreSpiller(id, felter)        bare admin
//   fjernSpiller(id)                bare admin, historikken beholdes
//   laasOpp(pin) / laas()
import { FIREBASE } from './konfig.js';
export const PROVEMODUS = !FIREBASE.apiKey;
// Mislykkes innlastingen (første besøk uten nett), sier appen fra i stedet for å henge.
export const data = await import(PROVEMODUS ? './data-lokal.js' : './data-firebase.js')
  .catch(feil => ({ start() { throw Object.assign(feil, { code: 'unavailable' }); } }));
