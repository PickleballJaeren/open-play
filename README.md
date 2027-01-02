# Open Play

App for Open Play-treningene i Pickleball Jæren. Ferdig til nå: **trinn 1** (spillerregistrering og adminlås), **trinn 2** (påmelding og fordeling av baner), **trinn 3** (Sosial Americano), **trinn 4** (Nivåspill med rating), **trinn 5** (Teknikk med rating), **trinn 6** (spillerprofil), **trinn 7** (storskjerm), todelte treninger, ferdighetstester og arkiv for alle, og sletting og nullstilling for admin.

**Storskjerm i hallen:** åpne `https://open-play-jaeren.web.app/#storskjerm` på TV-en og trykk Fullskjerm. Den trenger ingen innlogging. Mens noen spiller Nivåspill eller Americano, veksler den mellom banene og livetabellene hvert 20. sekund (`VEKSLE` i `storskjerm.js`). I nedtellingen og de første 30 sekundene av en ny runde vises bare banene (`NY` i samme fil). I Nivåspill står resultatet fra forrige runde til den første kampen i den nye er ført. På ferdige baner i Americano er vinnerne gule. Etter treningen vises resultatene til alle, og de tre beste i Americano er fremhevet. Knappen **Tabeller** slår vekslingen av på den skjermen. QR-koden i `qr.svg` peker på `https://open-play-jaeren.web.app`, og må lages på nytt hvis adressen endres.

Så lenge `konfig.js` er tom, går appen i prøvemodus og lagrer bare på enheten.

## Sett opp første gang

Knappene i Firebase kan ha litt andre navn enn her.

### 1. Lag Firebase-prosjektet
1. Gå til https://console.firebase.google.com og opprett et **nytt** prosjekt, for eksempel `open-play-jaeren`. Ikke bruk prosjektet til de gamle appene.
2. Oppgrader prosjektet til **Blaze**, og sett et budsjettvarsel, for eksempel 50 kr i måneden. Et varsel gir beskjed, men stopper ikke bruken.
3. **Authentication**: trykk Kom i gang, og slå på **Anonym** (Anonymous) under påloggingsmetoder.
4. **Firestore Database**: opprett databasen i produksjonsmodus med plassering **europe-north1 (Finland)**. Plasseringen kan ikke endres senere.
5. **Prosjektinnstillinger**: legg til en **nettapp** og kopier verdiene i `firebaseConfig`.

### 2. Legg koden på GitHub
1. Opprett repoet `open-play` og last opp alle filene rett i repoet, uten mapper. Behold filnavnene.
2. Åpne `konfig.js` på GitHub, og lim inn verdiene fra forrige punkt mellom anførselstegnene.

PIN-koden skal **aldri** inn i repoet.

### 3. Legg ut appen
Åpne **Cloud Shell** fra Firebase-konsollen. Det er en terminal i nettleseren der du alt er logget inn. Bytt ut `PROSJEKT-ID` med id-en til prosjektet, og kjør én linje om gangen:

```
git clone https://github.com/PickleballJaeren/open-play.git
cd open-play
firebase use PROSJEKT-ID
npm install
firebase functions:secrets:set ADMIN_PIN
firebase deploy
```

`secrets:set` spør etter PIN-koden. Velg **seks siffer**, og ikke en PIN dere bruker i de gamle appene. Første `deploy` kan feile mens Google klargjør tjenestene. Vent et par minutter og kjør den igjen.

Til slutt vises adressen til appen, vanligvis `https://PROSJEKT-ID.web.app`.

### 4. Kontroller databasereglene
Reglene har egne tester som må kjøres mot Firebase sin testdatabase. Kjør dette i Cloud Shell, i mappen `open-play`:

```
npm run test:regler
```

Alle 44 testene skal bestå (`pass 44`, `fail 0`). Testene krever Java.

### 5. Prøv appen
- Linjen «Prøvemodus» skal være borte.
- Legg inn deg selv på mobilen, og sjekk at navnet dukker opp på en annen enhet.
- Trykk «Mer» og «Admin», skriv feil PIN og så riktig PIN.
- Åpne **Spillere**, og sett startnivå på en spiller.

## Når koden endres
1. Last opp filene på GitHub. Testene kjører av seg selv, og GitHub sender e-post hvis noe feiler.
2. Åpne **Actions**, velg **Test og legg ut**, trykk **Run workflow** og så den grønne knappen.
3. Når begge delene er grønne, er appen lagt ut. Er noe rødt, blir den gamle versjonen liggende.

Oppskriften ligger i `.github/workflows/legg-ut.yml`. GitHub logger inn hos Google uten nøkkel, og bare fra `main` i dette repoet. Kontoen `github-utlegging` kan legge ut appen og databasereglene, men ikke lese spillerdataene eller endre PIN-tjenesten.

Reserveløsning i Cloud Shell, og for `server.js` og `server-pin.js`:
```
cd open-play
git pull
npm install
npm run test:regler
firebase deploy --only hosting,firestore
```
Er `server.js` eller `server-pin.js` endret, brukes `firebase deploy` uten resten.

Telefonene leser appen fra sin egen kopi. **`VERSJON` i `sw.js` må derfor økes hver gang en fil endres**, ellers får ingen endringen. GitHub legger også til et merke for utgaven selv. Nye filer som nettleseren trenger, må inn i listen i `sw.js`. Spillerne får linjen «Ny versjon er klar», og ellers byttes det neste gang appen åpnes. Nye filer som *ikke* skal ligge åpent på nettet, må inn under `hosting.ignore` i `firebase.json`.

## Bytte PIN
```
firebase functions:secrets:set ADMIN_PIN
firebase deploy --only functions
```
Enheter som alt er låst opp, beholder tilgangen til den går ut. Den varer i 30 dager.

## Slik henger det sammen
| Del | Fil |
|---|---|
| Oppstart og navigasjon | `app.js` |
| Kopien på telefonen, så appen åpner uten nett (testet) | `sw.js` |
| Sier fra når en ny versjon er klar | `nyversjon.js` |
| Test og utlegging på GitHub | `.github/workflows/legg-ut.yml` |
| Skjermer | `skjerm-*.js` |
| Regler for navn (testet) | `navn.js` |
| Regler for påmelding og baner (testet) | `pamelding.js` |
| Føre, rette, avslutte, bytte om og bytte ut, felles (testet) | `runde.js` |
| Endre banene: bytte ut, bytte plass, flytte, og justere runde 1 før start | `skjerm-endre.js` |
| Flere treninger samtidig, og kopier av tidligere treninger (testet) | `treninger.js` |
| Legge ut én eller flere treninger, og de faste oppsettene | `skjerm-uke.js` |
| Forsiden, og Mer | `skjerm-hjem.js` |
| Banen din og resultatet ditt på forsiden, og Alle banene | `skjerm-naa.js` |
| Styr treningen: én linje per aktivitet, siden til hver av dem, og Innstillinger | `skjerm-styr.js` |
| Før poeng: alle kampene samlet for admin | `skjerm-kamper.js` |
| Regler for todelte treninger (testet) | `deler.js` |
| Todelt trening: påmelding, pausen, fordeling og start av del 2 | `skjerm-deler.js` |
| Ferdighetstester: regler, poeng, scorekort og fokus (testet) | `tester.js` |
| Ferdighetstester: ta test, scorekort, «Fokus nå» og admins registrering | `skjerm-tester.js` |
| Tegningene på regelsidene til testene | `testtegning.js` |
| Kategoriene i Teknikk | `OVELSER` i `pamelding.js` |
| Øvelsesbanken: øvelsene med regler og tips (testet) | `ovelsesbank.js` |
| Øvelsesbanken: øvelseskort og admins valg for kvelden | `skjerm-ovelser.js` |
| Tegningene på øvelseskortene | `ovelsestegning.js` |
| Ferdighetstest som aktivitet: par og halve baner (testet) | `testbane.js` |
| Ferdighetstest som aktivitet: banen din og admins styring | `skjerm-testbane.js` |
| Trekking og stilling i Sosial Americano (testet) | `americano.js` |
| Nivå Americano: nivåer etter Allround eller testene, trekking og stilling per gruppe (testet) | `nivagrupper.js` |
| Nivå Americano: admins side med nivåene | `skjerm-grupper.js` |
| Dynamisk Americano: faser, nivåtall, kampoppsett, finaletabell og tempo (testet) | `dynamisk.js` |
| Dynamisk Americano: fasestreken, startnivå, klar for finalerundene og tidsvarselet | `skjerm-dynamisk.js` |
| Automatisk banefordeling (testet) | `autobaner.js` |
| Endre poeng og antall baner midt i en runde (testet) | `underveis.js` |
| Når en spiller går eller kommer, og når en bane stoppes | `skjerm-underveis.js` |
| Livetabellen i Nivåspill og Americano | `skjerm-live.js` |
| Baner, opprykk og rating i Nivåspill (testet) | `nivaspill.js` |
| Baner, sluttrekkefølge og rating i Teknikk (testet) | `teknikk.js` |
| Tallene i spillerprofilen (testet) | `profil.js` |
| Gjøre slettede spillere anonyme (testet) | `rydd.js` |
| Nedtellingen som starter neste runde | `neste-runde.js` |
| Storskjermen | `skjerm-tv.js` |
| Storskjermen: vekslingen, skriftstørrelse, fordeling av tabellene og resultatene, og de fem beste i Americano (testet) | `storskjerm.js` |
| Eneste fil som snakker med Firebase | `data-firebase.js` |
| Prøvemodus uten Firebase | `data-lokal.js` |
| PIN-sjekk på serveren | `server.js` og `server-pin.js` |
| Hva som legges ut hvor | `firebase.json` |
| Automatiske tester | `test-*.mjs` |
| Hvem som får lese og skrive | `firestore.rules` |

Alle data ligger under `klubber/pickleball-jaeren/`. En ny klubb må legges til i `firestore.rules` og `server.js`, og appen må få klubbvalg.

## Sikkerhet
- Spillere logger ikke inn, så hvem som helst med adressen kan se navnene og legge inn et navn. Bare admin kan endre og fjerne spillere.
- Mens påmeldingen er åpen, kan alle også melde på og av andre. Det trengs for at en venn eller gruppe skal bli med samtidig. Når den er stengt, kan bare admin.
- Den som velger en venn eller en fast gruppe, melder på alle samtidig. Alle i paret kan gå over til Miks meg med én knapp, og da gjør de andre det også. Har noen alt valgt Miks meg, kan bare admin sette dem i et par.
- Flere treninger kan ligge ute samtidig. Skjermene gjelder den som er åpnet med `#dag/id`, ellers den som er i gang, ellers den neste. Bare én kan være startet om gangen, for ratingene bygger på hverandre. Når admin legger ut, hentes de tre siste treningene som kopier med ny dato (`ANTALL_KOPIER` i `skjerm-uke.js`). Listen ligger bare på enheten til admin, til dagene legges ut.
- I en todelt trening er hver del en egen trening i databasen, koblet med feltet `kveld`. For del 2 lagres bare det spillerne velger selv. Resten regnes ut fra del 1, og skrives når admin starter del 2.
- Admin kan sette opp del 2 før den starter (`#baner/2` og `#grupper/2`). Banene, poengene og kampformatet ligger på del 2 og blir stående når den starter. Er ingenting satt opp, er `fordeling` null, og banene fordeles automatisk. Bestemmer tabellen i del 1 nivåene, lagres bare antall nivåer og baner på forhånd.
- Ferdighetstestene gir 0–10 poeng hver, 40 til sammen, og påvirker ikke ratingen. I databasen ligger det som ble ført. Appen regner om til poeng når resultatet vises (`TRINN` i `tester.js`), så 4, 6, 7 og 8 poeng er omtrent nivå 3.0, 3.5, 4.0 og 4.5 i alle testene. Endres trinnene, følger gamle resultater med. Nivået er et anslag, ikke en offisiell rating. De styrer bare hvilke kategorier i Teknikk som anbefales. Alle kan registrere, og det vises om spilleren gjorde det selv. Den som la inn testen, kan slette den samme dag, og admin når som helst.
- Testresultater fra før versjon 14 ligger fortsatt i databasen, men vises ikke, for de kan ikke sammenlignes med de nye. Gamle treninger med Volley Reset og Volley Drive vises med de gamle navnene.
- Er del 1 Sosial Americano og del 2 Nivå Americano, kan admin la tabellen i del 1 bestemme nivåene (`etter: 'del1'`). Tabellen lagres på del 2 når den starter (`tabell`). Da kan ingen melde seg på fast med fire i del 1. Alle begynner på 0 poeng i del 2.
- Dynamisk Americano er Sosial Americano med feltet `dynamisk` på treningen (`faser`, `poeng`, `start`, `juster`, forklart øverst i `dynamisk.js`). Hver runde har en `fase`: 1 Blanding, 2 Tilpasning og 3 Finalerunder. Nivåtallet bestemmer banene, og poengene bestemmer vinneren. Nivåtallet starter på ratingen fra Nivåspill, regnes ut på nytt fra rundene hver gang, vises bare for admin og endrer aldri ratingen. Bare finalerundene teller, og ved likhet avgjør poengene fra alle rundene. Den første finalerunden må admin starte (`#finalen`).
- Siste ball gjelder alle Americano-formatene, men ikke finalerundene i Dynamisk Americano, og ikke når admin har krysset av for siste runde: Når 2 av 3, 3 av 4, 3 av 5, 4 av 6 eller 5 av 7 baner er ferdige, kan resten føre stillingen slik den er. Poengene som ikke ble spilt, deles likt og rundes opp (`kanStoppes` og `fylt` i `runde.js`). Det samme gjelder når admin avslutter runden selv. Runder utenom Dynamisk Americano har `ball: true` når regelen gjelder, så eldre treninger telles som før. Grensen står også i `firestore.rules`, så endres den ene, må den andre endres.
- Nivå Americano er Sosial Americano med `delt: true` på treningen. Spillerne deles inn etter Allround uten Skinny Singles. Mangler den, brukes ferdighetstestene som anslag, og mangler begge, plasserer admin. Lagene trekkes så jevne som mulig etter nivåtallene (`styrke`) som ble lagret sammen med gruppene. Gruppene, som spillerne ser som Nivå 1, 2 og 3, ligger i `grupper` på treningen, den sterkeste først, og bare admin kan endre dem. Alle gruppene er med i samme runde, og neste runde starter når alle banene er ferdige.
- Åpen Americano er Nivå Americano med `felles: true`. Rundene trekkes likt, men alle er med i samme tabell, og det er én vinner. Da vises nivåene bare på sidene til admin (`visNiva` i `nivagrupper.js`). Ordet nivå skal ikke stå på spillernes skjermer eller storskjermen.
- Banene i Teknikk vises som `4A (1)`: først banen spilleren skal gå til, så plassen i kategorien, der 1 er øverst. Plassen regnes ut fra rekkefølgen i `grupper` og lagres ikke. Derfor står bare banen under Siste økter i Min utvikling.
- Øvelsene i Teknikk ligger i koden, så de koster ingen lesing. På treningen lagres bare øvelsene admin har krysset bort (`utelatt`). Hver ny trening starter med alle.
- Banene fordeles automatisk så lenge `fordeling` er tom på treningen. Hver telefon regner da ut det samme fra påmeldingen, uten å lese eller lagre noe. Fordelingen lagres når admin endrer den selv, eller når den første aktiviteten starter. Spillerne ser banenumrene når påmeldingen er stengt.
- Endringer midt i en runde gjelder med en gang. En kamp er enten spilt og har resultat, eller ikke spilt. Spilte kamper blir alltid stående, og resten på banen lages på nytt (`settBaner` i `nivaspill.js`). Er en bane stoppet, ligger de spilte kampene der fortsatt i runden og teller i ratingen.
- Endrer admin antall baner etter start, lagres banenumrene i `banenr` på treningen, så ingen bane i bruk bytter nummer.
- I Ferdighetstest velger admin hvilke tester som er med, og hvor mange hver spiller skal ta (`antallTester`). Paret velger selv hvilke, og appen foreslår dem færrest på banen har tatt.
- Mens en aktivitet pågår, kan alle føre og rette poeng. Kampen lagres når poengene er valgt, og rettes ved å velge på nytt. I best av 3 må du trykke Lagre. Når den er avsluttet, kan bare admin.
- Byttes en spiller ut midt i en kamp, går poengene til den som avslutter den. Kamper som alt er ført, blir stående på den som gikk. På en bane i Nivåspill står de som har gått, i feltet `ute`.
- Nivåspill kan spilles uten rating (`utenRating: true` på treningen). Da lagres plasseringene, men verken rating eller historikk i profilene. Valget låses når Nivåspill avsluttes, og følger ikke med når treningen kopieres.
- Ratingen skrives bare når admin avslutter Nivåspill eller Teknikk, nullstiller den eller skriver inn en ny under **Spillere**. Det siste er sperret mens aktiviteten er startet i en åpen trening. Åpnes det igjen, settes ratingen tilbake først.
- PIN-koden sjekkes på serveren. Etter 8 forsøk på et kvarter fra samme nett, eller 30 i timen for hele klubben, stopper den.

## Rettigheter
© 2026 Bjarne H Braut. Alle rettigheter forbeholdt. Koden, tekstene og tegningene kan ikke kopieres, endres, distribueres eller brukes uten skriftlig tillatelse.

Unntaket er skriftene. Skriftene Bebas Neue, DM Sans og DM Mono følger med under SIL Open Font License 1.1.
