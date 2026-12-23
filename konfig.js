// Alt som er spesifikt for klubben og Firebase-prosjektet ligger her.
//
// Verdiene kommer fra Firebase-konsollen: Prosjektinnstillinger, Dine apper, Nettapp.
// Verdiene er ikke hemmelige. Det som beskytter dataene er firestore.rules og
// PIN-sjekken på serveren. Legg ALDRI PIN-koden eller en tjenestekontonøkkel her.
//
// Er apiKey tom, går appen i prøvemodus og lagrer bare på enheten.
export const FIREBASE = {
  apiKey: 'AIzaSyCGj6CZfHlv4J9PMwqOE7TLQfRIZ5kLvWc',
  authDomain: 'open-play-jaeren.firebaseapp.com',
  projectId: 'open-play-jaeren',
  storageBucket: 'open-play-jaeren.firebasestorage.app',
  messagingSenderId: '259300108268',
  appId: '1:259300108268:web:4c7f1b6de526179f3f02c9',
};

export const KLUBB = { id: 'pickleball-jaeren', navn: 'Pickleball Jæren' };
export const REGION = 'europe-north1';   // må være lik REGION i server.js
export const STARTRATING = 1000;
export const STARTNIVAER = [
  { verdi: 950, navn: 'Under snittet' },
  { verdi: 1000, navn: 'Vanlig' },
  { verdi: 1050, navn: 'Over snittet' },
];
