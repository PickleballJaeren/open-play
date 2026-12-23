// Eneste fil i appen som snakker med Firebase.
import { FIREBASE, KLUBB, REGION, STARTRATING } from './konfig.js';
import { ryddNavn, navnTilId, sorterSpillere } from './navn.js';
import { brukerfeil } from './ui.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
  initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence,
  onIdTokenChanged, signInAnonymously,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, onSnapshot, runTransaction, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import { getFunctions, httpsCallable } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-functions.js';

const app = initializeApp(FIREBASE);
const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence] });
// Lokal kopi gjør at spillerlisten vises med en gang, også uten nett.
const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
const tjenester = getFunctions(app, REGION);

const spillerRef = id => doc(db, 'klubber', KLUBB.id, 'spillere', id);

/** Alle får en anonym bruker, så reglene kan skille enheter og admin fra hverandre. */
export async function start() {
  await auth.authStateReady();
  if (!auth.currentUser) await signInAnonymously(auth);
}

export function lyttSpillere(cb, feil) {
  return onSnapshot(collection(db, 'klubber', KLUBB.id, 'spillere'), snap => {
    cb(sorterSpillere(snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(s => s.aktiv)));
  }, feil);
}

/** Admin-tilgangen ligger i innloggingen, satt av serveren, og går ut på dato. */
export function lyttAdmin(cb) {
  let klokke;
  const av = onIdTokenChanged(auth, async bruker => {
    const til = bruker ? (await bruker.getIdTokenResult()).claims.admin?.[KLUBB.id] ?? 0 : 0;
    const igjen = til - Date.now();
    clearTimeout(klokke);
    if (igjen > 0) klokke = setTimeout(() => cb(false), Math.min(igjen, 2 ** 31 - 1));
    cb(igjen > 0);
  });
  return () => { clearTimeout(klokke); av(); };
}

// Transaksjoner krever nett og feiler med en gang uten. Vanlige skrivinger ville
// ventet i det stille, og spilleren kunne trodd at alt var lagret.
export async function leggTilSpiller(navn) {
  const id = navnTilId(navn);
  await runTransaction(db, async tx => {
    const snap = await tx.get(spillerRef(id));
    if (snap.exists()) {
      const aktiv = snap.data().aktiv;
      throw brukerfeil(aktiv ? 'Navnet er allerede registrert.' : 'Dette navnet er fjernet. Snakk med admin.', { finnes: aktiv ? id : null });
    }
    tx.set(spillerRef(id), {
      navn: ryddNavn(navn), startrating: STARTRATING, aktiv: true,
      opprettet: serverTimestamp(), opprettetAv: auth.currentUser.uid,
    });
  });
  return id;
}

export async function endreSpiller(id, felter) {
  await runTransaction(db, async tx => { tx.update(spillerRef(id), felter); });
}

export async function fjernSpiller(id) { await endreSpiller(id, { aktiv: false }); }

export async function laasOpp(pin) {
  try {
    await httpsCallable(tjenester, 'laasOppAdmin')({ klubbId: KLUBB.id, pin });
  } catch (e) {
    // Disse meldingene er skrevet av oss i server.js.
    if (/invalid-argument|resource-exhausted|failed-precondition/.test(e.code)) throw brukerfeil(e.message);
    if (/internal|not-found/.test(e.code) && navigator.onLine) throw brukerfeil('PIN-tjenesten svarer ikke. Er funksjonene lagt ut i Firebase?');
    throw e;
  }
  await auth.currentUser.getIdToken(true);
}

export async function laas() {
  await httpsCallable(tjenester, 'laasAdmin')({ klubbId: KLUBB.id });
  await auth.currentUser.getIdToken(true);
}
