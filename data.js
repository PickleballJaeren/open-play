// Velger datakilde. Skjermene kjenner bare denne filen, aldri Firebase direkte.
//
// Begge kildene har samme funksjoner:
//   start()                         gjør klar innlogging
//   lyttSpillere(cb, feil)          cb([{id, navn, startrating}]), også ved endringer
//   lyttAdmin(cb)                   cb(true | false)
//   leggTilSpiller(navn)            -> id. Kaster brukerfeil med finnes: id hvis navnet er i bruk
//   endreSpiller(id, felter)        bare admin
//   fjernSpiller(id)                bare admin, historikken beholdes
//   lyttOkt(cb, feil)               cb(trening | null)
//   lyttPameldinger(oktId, cb, feil) cb({ spillerId: påmelding })
//   lagreOkt(id | null, felter)     bare admin. null lager en ny
//   meldPa(oktId, id, valg | null, navn)  null melder av. navn(id) brukes i feilmeldinger
//   lyttRunder(oktId, cb, feil)     cb([runde]), sortert på nr. Se americano.js
//   startSosial(oktId, runde)       bare admin
//   nesteRunde(oktId, runde)        gjør ingenting hvis noen andre alt har laget den
//   endreRunde(oktId, id, endring)  endring(runde) gir feltene som skal skrives
//   avsluttSosial(oktId, tomRunde)  bare admin. tomRunde slettes hvis ingenting er ført
//   avbrytSosial(oktId, ider)       bare admin
//   laasOpp(pin) / laas()
import { FIREBASE } from './konfig.js';
export const PROVEMODUS = !FIREBASE.apiKey;
// Mislykkes innlastingen (første besøk uten nett), sier appen fra i stedet for å henge.
export const data = await import(PROVEMODUS ? './data-lokal.js' : './data-firebase.js')
  .catch(feil => ({ start() { throw Object.assign(feil, { code: 'unavailable' }); } }));
