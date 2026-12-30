// Velger datakilde. Skjermene kjenner bare denne filen, aldri Firebase direkte.
//
// Begge kildene har samme funksjoner:
//   start()                         gjør klar innlogging
//   lyttSpillere(cb, feil)          cb([{id, navn, startrating, rating, teknikk, aktiv}]), også ved endringer
//   lyttAdmin(cb)                   cb(true | false)
//   leggTilSpiller(navn)            -> id. Kaster brukerfeil med finnes: id hvis navnet er i bruk
//   endreSpiller(id, felter)        bare admin
//   fjernSpiller(id)                bare admin, historikken beholdes
//   lyttOkter(cb, feil)             cb([trening]) med alle åpne treninger. Se samleKvelder i treninger.js
//   lyttPameldinger(oktId, cb, feil) cb({ spillerId: påmelding })
//   lagreOkt(id | null, felter)     bare admin. null lager en ny
//   lagreDeler(id | null, felter, id2 | null, felter2 | null)  bare admin. Lagrer begge delene samlet. felter2 null fjerner del 2
//   fordelSpillere(oktId, { spillerId: påmelding | null })  bare admin
//   startDel2(id, id2, { spillerId: påmelding | null }, felter2)  bare admin. Avslutter del 1
//   meldPa(oktId, id, valg | null, navn)  null melder av. navn(id) brukes i feilmeldinger
//   meldPaFlere(oktId, ider, valg)  -> antall. Bare admin
//   lyttRunder(oktId, cb, feil)     cb([runde]) for alle aktiviteter, sortert på nr. Se runde.js
//   startSone(oktId, runde, felter)  bare admin. felter lagres på treningen samtidig, se laasBaner i autobaner.js
//   nesteRunde(oktId, runde)        gjør ingenting hvis noen andre alt har laget den
//   endreRunde(oktId, id, endring)  endring(runde) gir feltene som skal skrives
//   avsluttSone(oktId, sone, tomRunde, resultat)  bare admin. resultat gir ny rating i Nivåspill, hvis treningen ikke har utenRating
//   hentHistorikk(spillerId)        -> [resultat], til profilen. Se profil.js
//   avsluttTeknikk(oktId, ider, beregn)  bare admin. beregn(spiller) gir listen fra resultat() i teknikk.js
//   gjenapneSone(oktId, sone)       bare admin. Setter ratingen tilbake
//   avbrytSone(oktId, sone, ider)   bare admin
//   slettSpiller(id)                bare admin. For godt, og anonym i de andres kamper
//   settRating(id, { niva, teknikk })  bare admin. niva er et tall, og teknikk er { kategori: tall }. Bare det som skal endres
//   nullstillRating(id | null, soner, historikk)  bare admin. null = alle
//   hentArkiv() / hentRunder(oktId) / slettTrening(oktId)  avsluttede treninger
//   hentTester(spillerId)           -> [resultat] med id, og min: true når denne telefonen la det inn. Se tester.js
//   hentTesterFor([spillerId])      -> [resultat] for flere spillere. Bare til gruppene i Nivå Americano
//   lyttTester(oktId, ider | null, cb, feil)  testene tatt i Ferdighetstest denne kvelden. ider: bare disse
//   lagreTester([resultat]) / slettTest(id)
//   hentTestgrenser() / lagreTestgrenser([4 tall])  grensene for kategoriene, null når admin ikke har endret dem. Bare admin lagrer
//   laasOpp(pin) / laas()
import { FIREBASE } from './konfig.js';
export const PROVEMODUS = !FIREBASE.apiKey;
// Mislykkes innlastingen (første besøk uten nett), sier appen fra i stedet for å henge.
export const data = await import(PROVEMODUS ? './data-lokal.js' : './data-firebase.js')
  .catch(feil => ({ start() { throw Object.assign(feil, { code: 'unavailable' }); } }));
