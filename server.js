// Servertjenester for Open Play: låser opp og låser admin.
//
// PIN-koden ligger som en hemmelighet i Firebase (ADMIN_PIN), aldri i koden.
// Riktig PIN gir enheten en admin-tilgang i innloggingen som varer i 30 dager.
// firestore.rules sjekker den tilgangen, så den kan ikke forfalskes i nettleseren.
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore } = require('firebase-admin/firestore');
const { GRENSER, ADMIN_VARER_MS, hash, gyldigPin, likPin, tellForsok } = require('./server-pin.js');

const REGION = 'europe-north1';              // må være lik REGION i konfig.js
const KLUBBER = ['pickleball-jaeren'];       // og klubbene i firestore.rules
const ADMIN_PIN = defineSecret('ADMIN_PIN');

initializeApp();

function krevKlubb(req) {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Ikke innlogget.');
  if (!KLUBBER.includes(req.data?.klubbId)) throw new HttpsError('invalid-argument', 'Ukjent klubb.');
  return req.data.klubbId;
}

async function settAdmin(uid, klubbId, til) {
  const claims = (await getAuth().getUser(uid)).customClaims ?? {};
  const admin = { ...claims.admin };
  if (til) admin[klubbId] = til; else delete admin[klubbId];
  await getAuth().setCustomUserClaims(uid, { ...claims, admin });
}

exports.laasOppAdmin = onCall({ region: REGION, secrets: [ADMIN_PIN], maxInstances: 5 }, async req => {
  const klubbId = krevKlubb(req);
  if (!gyldigPin(req.data.pin)) throw new HttpsError('invalid-argument', 'PIN-koden har seks siffer.');
  const fasit = ADMIN_PIN.value().trim();
  if (!gyldigPin(fasit)) throw new HttpsError('failed-precondition', 'PIN er ikke satt opp riktig i Firebase. Den må ha seks siffer.');

  const db = getFirestore();
  const nettRef = db.doc(`pinForsok/nett_${hash(req.rawRequest.ip).toString('hex').slice(0, 32)}`);
  const klubbRef = db.doc(`pinForsok/klubb_${klubbId}`);

  // Forsøket telles FØR PIN-koden sjekkes. Da hjelper det ikke å sende mange samtidig.
  const ventMs = await db.runTransaction(async tx => {
    const [nett, klubb] = await tx.getAll(nettRef, klubbRef);
    const naa = Date.now();
    const a = tellForsok(nett.data(), GRENSER.nett, naa), b = tellForsok(klubb.data(), GRENSER.klubb, naa);
    if (a.sperret || b.sperret) return Math.max(a.ventMs ?? 0, b.ventMs ?? 0);
    tx.set(nettRef, a.ny);
    tx.set(klubbRef, b.ny);
    return 0;
  });
  if (ventMs) throw new HttpsError('resource-exhausted', `For mange forsøk. Prøv igjen om ${Math.ceil(ventMs / 60000)} min.`);
  if (!likPin(req.data.pin, fasit)) throw new HttpsError('invalid-argument', 'Feil PIN.');

  // Riktig PIN skal ikke bruke opp forsøkene til de andre trenerne.
  await db.runTransaction(async tx => {
    const klubb = (await tx.get(klubbRef)).data();
    tx.delete(nettRef);
    if (klubb) tx.set(klubbRef, { ...klubb, antall: Math.max(0, klubb.antall - 1) });
  });
  await settAdmin(req.auth.uid, klubbId, Date.now() + ADMIN_VARER_MS);
  return { ok: true };
});

exports.laasAdmin = onCall({ region: REGION, maxInstances: 5 }, async req => {
  const klubbId = krevKlubb(req);
  await settAdmin(req.auth.uid, klubbId, null);
  return { ok: true };
});
