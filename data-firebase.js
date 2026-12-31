// Eneste fil i appen som snakker med Firebase.
import { FIREBASE, KLUBB, REGION, STARTRATING } from './konfig.js';
import { ryddNavn, navnTilId, sorterSpillere } from './navn.js';
import { endringer } from './pamelding.js';
import { erFerdig } from './runde.js';
import { endredeFelter, nyttMerke } from './rydd.js';
import { brukerfeil } from './feil.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
  initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence,
  onIdTokenChanged, signInAnonymously,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, getDocs, getDocsFromServer, onSnapshot, writeBatch, query, where, runTransaction, serverTimestamp, deleteField,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import { getFunctions, httpsCallable } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-functions.js';

const app = initializeApp(FIREBASE);
const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence] });
// Lokal kopi gjør at spillerlisten vises med en gang, også uten nett.
const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
const tjenester = getFunctions(app, REGION);

const spillerne = collection(db, 'klubber', KLUBB.id, 'spillere');
const resultatene = collection(db, 'klubber', KLUBB.id, 'resultater');
const testene = collection(db, 'klubber', KLUBB.id, 'tester');
const innstillinger = collection(db, 'klubber', KLUBB.id, 'innstillinger');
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
  return onSnapshot(spillerne, snap => {
    cb(sorterSpillere(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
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
      throw brukerfeil(aktiv ? 'Navnet er allerede registrert.' : 'Dette navnet er fjernet. Admin kan hente det tilbake under Spillere.', { finnes: aktiv ? id : null });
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

// ---------- Slette og nullstille ----------
// Alt leses fra serveren, ikke fra kopien på enheten, så ingenting blir glemt.

/** Skriver i bunker, siden databasen har et tak per gang. Det som er viktigst å ha igjen ved et avbrudd, står sist. */
async function skrivAlle(jobber) {
  for (let i = 0; i < jobber.length; i += 200) {
    const b = writeBatch(db);
    jobber.slice(i, i + 200).forEach(j => j(b));
    await b.commit();
  }
}
const slett = d => b => b.delete(d.ref);

/** Sletter spilleren med rating og historikk, og gjør ham anonym i de andres kamper og i gamle treninger. */
export async function slettSpiller(id) {
  const merke = nyttMerke(), jobber = [];
  const bytt = d => { const f = endredeFelter(d.data(), id, merke); if (f) jobber.push(b => b.update(d.ref, f)); };
  for (const d of (await getDocsFromServer(resultatene)).docs) if (d.data().spiller === id) jobber.push(slett(d)); else bytt(d);
  await Promise.all((await getDocsFromServer(okter)).docs.map(async o => {
    const [runder, pameldte] = await Promise.all([getDocsFromServer(runderTil(o.id)), getDocsFromServer(pameldteTil(o.id))]);
    runder.docs.forEach(bytt);
    if (!o.data().aktiv) pameldte.docs.filter(p => p.id === id || p.data().med?.includes(id)).forEach(p => jobber.push(slett(p)));
    bytt(o);
  }));
  (await getDocsFromServer(query(testene, where('spiller', '==', id)))).docs.forEach(d => jobber.push(slett(d)));
  await skrivAlle([...jobber, b => b.delete(spillerRef(id))]);
}

/** Admin skriver inn ny rating. Kategoriene som ikke er med, og antall ganger spilt, blir stående. */
export async function settRating(id, { niva, teknikk = {} }) {
  await runTransaction(db, async tx => {
    const s = (await tx.get(spillerRef(id))).data(), felter = {};
    if (!s) throw brukerfeil('Spilleren finnes ikke lenger.');
    if (niva !== undefined) felter.rating = niva;
    if (Object.keys(teknikk).length) felter.teknikk = { rating: { ...s.teknikk?.rating, ...teknikk }, antall: { ...s.teknikk?.antall } };
    if (Object.keys(felter).length) tx.update(spillerRef(id), felter);
  });
}

/** soner: ['niva', 'teknikk'] eller én av dem. id er null for alle spillerne, også de som er fjernet. */
export async function nullstillRating(id, soner, historikk) {
  const alle = (await getDocsFromServer(spillerne)).docs.filter(d => !id || d.id === id), jobber = [];
  if (historikk) {
    const r = (await getDocsFromServer(id ? query(resultatene, where('spiller', '==', id)) : resultatene)).docs;
    r.filter(d => soner.includes(d.data().sone)).forEach(d => jobber.push(slett(d)));
  }
  for (const d of alle) {
    const felter = {};
    if (soner.includes('niva') && d.data().rating !== undefined) felter.rating = deleteField();
    if (soner.includes('teknikk') && d.data().teknikk !== undefined) felter.teknikk = deleteField();
    if (Object.keys(felter).length) jobber.push(b => b.update(d.ref, felter));
  }
  await skrivAlle(jobber);
}

/** Avsluttede treninger. */
export async function hentArkiv() {
  return (await getDocsFromServer(query(okter, where('aktiv', '==', false)))).docs.map(d => ({ ...d.data(), id: d.id }));
}
/** Treningene fra og med en dato, også dem som er avsluttet. */
export async function hentSiden(dato) {
  return (await getDocsFromServer(query(okter, where('dato', '>=', dato)))).docs.map(d => ({ ...d.data(), id: d.id }));
}
export async function hentRunder(oktId) {
  return (await getDocsFromServer(runderTil(oktId))).docs.map(d => ({ ...d.data(), id: d.id })).sort((a, b) => a.nr - b.nr);
}
/** Sletter en avsluttet trening og resultatene fra den. Ratingen til spillerne endres ikke. */
export async function slettTrening(oktId) {
  const [runder, pameldte, res] = await Promise.all([getDocsFromServer(runderTil(oktId)), getDocsFromServer(pameldteTil(oktId)), getDocsFromServer(query(resultatene, where('okt', '==', oktId)))]);
  await skrivAlle([...[...res.docs, ...runder.docs, ...pameldte.docs].map(slett), b => b.delete(doc(okter, oktId))]);
}

/** Alle treningene som er lagt ut, og ikke avsluttet. */
export function lyttOkter(cb, feil) {
  return onSnapshot(query(okter, where('aktiv', '==', true)), snap => cb(snap.docs.map(d => ({ id: d.id, ...d.data() }))), feil);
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

// ---------- Todelt trening. Se deler.js ----------

export async function lagreDeler(id, felter, id2, felter2) {
  const ref = id ? doc(okter, id) : doc(okter), ref2 = id2 ? doc(okter, id2) : doc(okter);
  const borte = id2 && !felter2 ? (await getDocsFromServer(pameldteTil(id2))).docs : [];
  const ny = { apen: true, aktiv: true, opprettet: serverTimestamp() };
  await runTransaction(db, async tx => {
    if (id && !(await tx.get(ref)).data()?.aktiv) throw brukerfeil('Treningen er avsluttet.');
    const kobling = del => ({ kveld: ref.id, del });
    if (id) tx.update(ref, { ...felter, ...(felter2 && !id2 ? kobling(1) : {}) });
    else tx.set(ref, { ...ny, ...felter, ...(felter2 ? kobling(1) : {}) });
    if (felter2) { if (id2) tx.update(ref2, felter2); else tx.set(ref2, { ...ny, ...felter2, ...kobling(2) }); }
    else if (id2) { borte.forEach(d => tx.delete(d.ref)); tx.delete(ref2); }
  });
}

/** Skriver påmeldingene slik de er. null fjerner. Databasereglene slår opp hver ny spiller, så det går i små bunker. */
export async function fordelSpillere(oktId, kart) {
  const alle = Object.entries(kart);
  for (let i = 0; i < alle.length; i += 10) {
    await runTransaction(db, async tx => {
      const bunke = alle.slice(i, i + 10), refs = bunke.map(([id]) => doc(pameldteTil(oktId), id));
      const finnes = (await Promise.all(refs.map(r => tx.get(r)))).map(d => d.exists());
      bunke.forEach(([, p], j) => {
        if (!p) { if (finnes[j]) tx.delete(refs[j]); }
        else if (finnes[j]) tx.update(refs[j], p);
        else tx.set(refs[j], { ...p, tid: serverTimestamp(), av: auth.currentUser.uid });
      });
    });
  }
}

/** Påmeldingene skrives først. Stopper det underveis, er kvelden fortsatt i pausen, og admin kan prøve igjen. */
export async function startDel2(id, id2, kart, felter) {
  await lagreOkt(id2, { apen: false });
  await fordelSpillere(id2, kart);
  await runTransaction(db, async tx => {
    if (!(await tx.get(doc(okter, id))).data()?.aktiv) throw brukerfeil('Del 2 er alt startet.');
    tx.update(doc(okter, id), { aktiv: false, apen: false });
    tx.update(doc(okter, id2), felter);
  });
}

export function lyttRunder(oktId, cb, feil) {
  return onSnapshot(runderTil(oktId), snap => cb(snap.docs.map(d => ({ ...d.data(), id: d.id })).sort((a, b) => a.nr - b.nr)), feil);
}

/** Alle kveldene til én spiller i Nivåspill og Teknikk, til profilen. */
export async function hentHistorikk(spillerId) {
  const snap = await getDocs(query(resultatene, where('spiller', '==', spillerId)));
  // Uten nett gir databasen et tomt svar i stedet for en feil.
  if (snap.empty && snap.metadata.fromCache) throw Object.assign(new Error('uten nett'), { code: 'unavailable' });
  return snap.docs.map(d => ({ ...d.data(), tid: d.data().tid?.toMillis() ?? 0 }));
}

/** Første runde og status på treningen skrives samlet, så treningen aldri blir halvveis startet. */
export async function startSone(oktId, runde, felter = {}) {
  await runTransaction(db, async tx => {
    const okt = (await tx.get(doc(okter, oktId))).data(), ref = doc(runderTil(oktId), rundeId(runde));
    if (!okt?.aktiv) throw brukerfeil('Treningen er avsluttet.');
    if (okt[runde.sone] || (await tx.get(ref)).exists()) throw brukerfeil('Aktiviteten er alt startet.');
    tx.update(doc(okter, oktId), { ...felter, apen: false, [runde.sone]: { status: 'spiller', siste: false } });
    tx.set(ref, { ...runde, opprettet: serverTimestamp() });
  });
}

/** Flere telefoner kan prøve samtidig. Bare den første lager runden, de andre gjør ingenting. */
export async function nesteRunde(oktId, runde) {
  await runTransaction(db, async tx => {
    const ref = doc(runderTil(oktId), rundeId(runde));
    const okt = (await tx.get(doc(okter, oktId))).data();
    const forrige = (await tx.get(doc(runderTil(oktId), rundeId({ ...runde, nr: runde.nr - 1 })))).data();
    if ((await tx.get(ref)).exists() || okt?.[runde.sone]?.status !== 'spiller' || !forrige || !erFerdig(forrige)) return;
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

const resultatRef = (oktId, spillerId, sone) => doc(db, 'klubber', KLUBB.id, 'resultater', `${oktId}-${sone}-${spillerId}`);

/**
 * tomRunde er id-en til en runde ingen har ført noe i, eller null. Har noen rukket å føre, beholdes den.
 * resultat (bare Nivåspill) er listen fra sluttresultat(). Rating, historikk og status skrives samlet.
 * Teller ikke Nivåspill på ratingen (utenRating på treningen), lagres bare plasseringene.
 */
export async function avsluttSone(oktId, sone, tomRunde, resultat = null) {
  await runTransaction(db, async tx => {
    const okt = (await tx.get(doc(okter, oktId))).data();
    if (okt?.[sone]?.status !== 'spiller') throw brukerfeil('Aktiviteten er alt avsluttet.');
    const uten = sone === 'niva' && !!okt.utenRating;
    const ref = tomRunde && doc(runderTil(oktId), tomRunde), runde = ref && (await tx.get(ref)).data();
    const spillere = await Promise.all((resultat ?? []).map(r => tx.get(spillerRef(r.id))));
    const liste = (resultat ?? []).map((r, i) => ({ id: r.id, plass: r.plass, fra: r.fra, til: uten ? r.fra : r.til, ny: spillere[i].data()?.rating === undefined }));
    tx.update(doc(okter, oktId), { [sone]: { status: 'ferdig', siste: false, ...(resultat ? { resultat: liste } : {}), ...(uten ? { utenRating: true } : {}) } });
    if (runde && !Object.keys(runde.resultat).length) tx.delete(ref);
    if (uten) return;
    (resultat ?? []).forEach((r, i) => {
      if (spillere[i].exists()) tx.update(spillerRef(r.id), { rating: r.til });
      tx.set(resultatRef(oktId, r.id, sone), {
        spiller: r.id, okt: oktId, dato: okt.dato, sone, plass: r.plass, antall: resultat.length,
        fra: r.fra, til: r.til, kamper: r.kamper, tid: serverTimestamp(),
      });
    });
  });
}

/**
 * Avslutter Teknikk. beregn(spiller) får en funksjon fra id til spilleren slik han ligger i databasen nå,
 * og gir listen fra resultat() i teknikk.js. Rating, historikk og status skrives samlet.
 */
export async function avsluttTeknikk(oktId, ider, beregn) {
  await runTransaction(db, async tx => {
    const okt = (await tx.get(doc(okter, oktId))).data();
    if (okt?.teknikk?.status !== 'spiller') throw brukerfeil('Teknikk er alt avsluttet.');
    const spillere = new Map();
    await Promise.all(ider.map(async id => spillere.set(id, (await tx.get(spillerRef(id))).data())));
    const liste = beregn(id => spillere.get(id));
    tx.update(doc(okter, oktId), { teknikk: { ...okt.teknikk, status: 'ferdig', resultat: liste.map(({ teknikk, ...r }) => r) } });
    for (const { id, ovelse, start, slutt, fra, til, teknikk } of liste) {
      if (spillere.get(id) && teknikk) tx.update(spillerRef(id), { teknikk });
      tx.set(resultatRef(oktId, id, 'teknikk'), { spiller: id, okt: oktId, dato: okt.dato, sone: 'teknikk', ovelse, start, slutt, fra, til, tid: serverTimestamp() });
    }
  });
}

/** Åpner en avsluttet aktivitet igjen. I Nivåspill og Teknikk settes ratingen tilbake til slik den var før kvelden. */
export async function gjenapneSone(oktId, sone) {
  await runTransaction(db, async tx => {
    const okt = (await tx.get(doc(okter, oktId))).data();
    if (!okt?.aktiv || okt[sone]?.status !== 'ferdig') throw brukerfeil('Aktiviteten er ikke avsluttet.');
    const liste = okt[sone].resultat ?? [], spillere = await Promise.all(liste.map(r => tx.get(spillerRef(r.id))));
    const { resultat: _, utenRating: uten, ...status } = okt[sone];
    tx.update(doc(okter, oktId), { [sone]: { ...status, status: 'spiller', siste: true } });
    if (uten) return;
    liste.forEach((r, i) => {
      if (spillere[i].exists()) {
        tx.update(spillerRef(r.id), sone === 'teknikk' ? { teknikk: r.foer ?? deleteField() } : { rating: r.ny ? deleteField() : r.fra });
      }
      tx.delete(resultatRef(oktId, r.id, sone));
    });
  });
}

/** Sletter rundene og gjør aktiviteten klar til å startes på nytt. */
export async function avbrytSone(oktId, sone, ider) {
  await runTransaction(db, async tx => {
    tx.update(doc(okter, oktId), { [sone]: null });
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
    for (const [hvem, p] of Object.entries(endringer(kart, id, valg, navn, admin))) {
      const ref = doc(pameldteTil(oktId), hvem);
      if (!p) { if (kart[hvem]) tx.delete(ref); continue; }
      const { sone, maate, ovelse, med } = p;
      if (kart[hvem]) tx.update(ref, { sone, maate, ovelse, med });
      else tx.set(ref, { sone, maate, ovelse, med, tid: serverTimestamp(), av: auth.currentUser.uid });
    }
  });
}

/** Melder på mange til samme aktivitet, og gir antallet. De som alt er påmeldt, blir stående som de er. */
export async function meldPaFlere(oktId, ider, { sone, maate, ovelse }) {
  let antall = 0;
  // Databasereglene slår opp hver spiller, og har et tak på 20 oppslag per gang.
  for (let i = 0; i < ider.length; i += 10) {
    antall += await runTransaction(db, async tx => {
      const okt = (await tx.get(doc(okter, oktId))).data();
      if (!okt?.aktiv) throw brukerfeil('Treningen er avsluttet.');
      const refs = ider.slice(i, i + 10).map(id => doc(pameldteTil(oktId), id));
      const nye = (await Promise.all(refs.map(r => tx.get(r)))).map((d, j) => (d.exists() ? null : refs[j])).filter(Boolean);
      nye.forEach(r => tx.set(r, { sone, maate, ovelse, med: [], tid: serverTimestamp(), av: auth.currentUser.uid }));
      return nye.length;
    });
  }
  return antall;
}

// ---------- Ferdighetstester. Se tester.js ----------

export async function hentTester(spillerId) {
  const snap = await getDocs(query(testene, where('spiller', '==', spillerId)));
  if (snap.empty && snap.metadata.fromCache) throw Object.assign(new Error('uten nett'), { code: 'unavailable' });
  return snap.docs.map(testfra);
}
/** Et søk kan gjelde høyst 30 spillere om gangen. */
export async function hentTesterFor(ider) {
  const bunker = Array.from({ length: Math.ceil(ider.length / 30) }, (_, i) => ider.slice(i * 30, i * 30 + 30));
  return (await Promise.all(bunker.map(b => getDocsFromServer(query(testene, where('spiller', 'in', b)))))).flatMap(s => s.docs.map(testfra));
}
const testfra = d => { const { uid, tid, ...r } = d.data(); return { ...r, id: d.id, tid: tid?.toMillis() ?? Date.now(), min: uid === auth.currentUser.uid }; };
/** ider begrenser til gruppen på banen, så hver telefon leser så lite som mulig. */
export function lyttTester(oktId, ider, cb, feil) {
  const q = query(testene, where('okt', '==', oktId), ...(ider ? [where('spiller', 'in', ider.slice(0, 30))] : []));
  return onSnapshot(q, snap => cb(snap.docs.map(testfra)), feil);
}
/** Databasereglene slår opp hver spiller, og har et tak på 20 oppslag per gang. */
export async function lagreTester(liste) {
  for (let i = 0; i < liste.length; i += 10) {
    await runTransaction(db, async tx => {
      liste.slice(i, i + 10).forEach(r => tx.set(doc(testene), { ...r, tid: serverTimestamp(), uid: auth.currentUser.uid }));
    });
  }
}
export async function slettTest(id) { await runTransaction(db, async tx => { tx.delete(doc(testene, id)); }); }
export async function hentTestgrenser() { return (await getDocs(innstillinger)).docs.find(d => d.id === 'testkategorier')?.data().grenser ?? null; }
/** De faste oppsettene admin kan legge ut treninger fra. */
export async function hentOppsett() { return (await getDocs(innstillinger)).docs.find(d => d.id === 'oppsett')?.data().liste ?? []; }
export async function lagreOppsett(liste) { await runTransaction(db, async tx => { tx.set(doc(innstillinger, 'oppsett'), { liste }); }); }
export async function lagreTestgrenser(g) { await runTransaction(db, async tx => { tx.set(doc(innstillinger, 'testkategorier'), { grenser: g }); }); }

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
