// Eneste fil i appen som snakker med Firebase.
import { FIREBASE, KLUBB, REGION, STARTRATING } from './konfig.js';
import { ryddNavn, navnTilId, sorterSpillere } from './navn.js';
import { endringer } from './pamelding.js';
import { erFerdig } from './americano.js';
import { brukerfeil } from './feil.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
  initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence,
  onIdTokenChanged, signInAnonymously,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, onSnapshot, query, where, runTransaction, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import { getFunctions, httpsCallable } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-functions.js';

const app = initializeApp(FIREBASE);
const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence] });
// Lokal kopi gjør at spillerlisten vises med en gang, også uten nett.
const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
const tjenester = getFunctions(app, REGION);

const spillerRef = id => doc(db, 'klubber', KLUBB.id, 'spillere', id);
const okter = collection(db, 'klubber', KLUBB.id, 'okter');
const pameldteTil = oktId => collection(okter, oktId, 'pameldinger');
const runderTil = oktId => collection(okter, oktId, 'runder');
const rundeId = r => `${r.sone}-${r.nr}`;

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

/** Treningen som er åpnet. Finnes det flere, gjelder den første på datoen. */
export function lyttOkt(cb, feil) {
  return onSnapshot(query(okter, where('aktiv', '==', true)), snap => {
    cb(snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.dato + a.fra + a.id < b.dato + b.fra + b.id ? -1 : 1))[0] ?? null);
  }, feil);
}

export function lyttPameldinger(oktId, cb, feil) {
  return onSnapshot(pameldteTil(oktId), snap => cb(Object.fromEntries(snap.docs.map(d => [d.id, d.data()]))), feil);
}

export async function lagreOkt(id, felter) {
  const ref = id ? doc(okter, id) : doc(okter);
  await runTransaction(db, async tx => {
    if (id) tx.update(ref, felter);
    else tx.set(ref, { ...felter, apen: true, aktiv: true, opprettet: serverTimestamp() });
  });
}

export function lyttRunder(oktId, cb, feil) {
  return onSnapshot(runderTil(oktId), snap => cb(snap.docs.map(d => ({ ...d.data(), id: d.id })).sort((a, b) => a.nr - b.nr)), feil);
}

/** Første runde og status på treningen skrives samlet, så treningen aldri blir halvveis startet. */
export async function startSosial(oktId, runde) {
  await runTransaction(db, async tx => {
    const okt = (await tx.get(doc(okter, oktId))).data(), ref = doc(runderTil(oktId), rundeId(runde));
    if (!okt?.aktiv) throw brukerfeil('Treningen er avsluttet.');
    if (okt.sosial || (await tx.get(ref)).exists()) throw brukerfeil('Sosial Americano er alt startet.');
    tx.update(doc(okter, oktId), { apen: false, sosial: { status: 'spiller', siste: false } });
    tx.set(ref, { ...runde, opprettet: serverTimestamp() });
  });
}

/** Flere telefoner kan prøve samtidig. Bare den første lager runden, de andre gjør ingenting. */
export async function nesteRunde(oktId, runde) {
  await runTransaction(db, async tx => {
    const ref = doc(runderTil(oktId), rundeId(runde));
    const okt = (await tx.get(doc(okter, oktId))).data();
    const forrige = (await tx.get(doc(runderTil(oktId), rundeId({ ...runde, nr: runde.nr - 1 })))).data();
    if ((await tx.get(ref)).exists() || okt?.sosial?.status !== 'spiller' || !forrige || !erFerdig(forrige)) return;
    tx.set(ref, { ...runde, opprettet: serverTimestamp() });
  });
}

/** endring(runde) får det som ligger i databasen nå, og gir feltene som skal skrives. */
export async function endreRunde(oktId, id, endring) {
  await runTransaction(db, async tx => {
    const ref = doc(runderTil(oktId), id), runde = (await tx.get(ref)).data();
    if (!runde) throw brukerfeil('Runden finnes ikke lenger.');
    tx.update(ref, endring(runde));
  });
}

/** tomRunde er id-en til en runde ingen har ført noe i, eller null. Har noen rukket å føre, beholdes den. */
export async function avsluttSosial(oktId, tomRunde) {
  await runTransaction(db, async tx => {
    const ref = tomRunde && doc(runderTil(oktId), tomRunde), runde = ref && (await tx.get(ref)).data();
    tx.update(doc(okter, oktId), { sosial: { status: 'ferdig', siste: false } });
    if (runde && !Object.keys(runde.resultat).length) tx.delete(ref);
  });
}

/** Sletter rundene og gjør Sosial Americano klar til å startes på nytt. */
export async function avbrytSosial(oktId, ider) {
  await runTransaction(db, async tx => {
    tx.update(doc(okter, oktId), { sosial: null });
    ider.forEach(id => tx.delete(doc(runderTil(oktId), id)));
  });
}

/** valg er null ved avmelding. Alle som berøres (venn, gruppe) skrives samlet eller ikke i det hele tatt. */
export async function meldPa(oktId, id, valg, navn) {
  const admin = ((await auth.currentUser.getIdTokenResult()).claims.admin?.[KLUBB.id] ?? 0) > Date.now();
  await runTransaction(db, async tx => {
    const okt = (await tx.get(doc(okter, oktId))).data();
    if (!okt?.aktiv) throw brukerfeil('Treningen er avsluttet.');
    if (!okt.apen && !admin) throw brukerfeil('Påmeldingen er stengt. Snakk med admin.');
    const kart = {};
    const hent = async ider => {
      const nye = [...new Set(ider)].filter(x => !(x in kart));
      const svar = await Promise.all(nye.map(x => tx.get(doc(pameldteTil(oktId), x))));
      nye.forEach((x, i) => { kart[x] = svar[i].data(); });
    };
    // Spilleren selv, de han var sammen med, de han vil være med, og de som er sammen med dem.
    await hent([id, ...(valg?.med ?? [])]);
    await hent(Object.values(kart).flatMap(p => p?.med ?? []));
    for (const [hvem, p] of Object.entries(endringer(kart, id, valg, navn))) {
      const ref = doc(pameldteTil(oktId), hvem);
      if (!p) { if (kart[hvem]) tx.delete(ref); continue; }
      const { sone, maate, ovelse, med } = p;
      if (kart[hvem]) tx.update(ref, { sone, maate, ovelse, med });
      else tx.set(ref, { sone, maate, ovelse, med, tid: serverTimestamp(), av: auth.currentUser.uid });
    }
  });
}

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
