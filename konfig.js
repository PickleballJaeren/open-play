// Alt som er spesifikt for klubben og Firebase-prosjektet ligger her.
//
// Lim inn verdiene fra Firebase-konsollen: Prosjektinnstillinger, Dine apper, Nettapp.
// Verdiene er ikke hemmelige. Det som beskytter dataene er firestore.rules og
// PIN-sjekken på serveren. Legg ALDRI PIN-koden eller en tjenestekontonøkkel her.
//
// Så lenge apiKey er tom, går appen i prøvemodus og lagrer bare på enheten.
export const FIREBASE = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
};

export const KLUBB = { id: 'pickleball-jaeren', navn: 'Pickleball Jæren' };
export const REGION = 'europe-north1';   // må være lik REGION i server.js
export const STARTRATING = 1000;
export const STARTNIVAER = [
  { verdi: 950, navn: 'Under snittet' },
  { verdi: 1000, navn: 'Vanlig' },
  { verdi: 1050, navn: 'Over snittet' },
];
