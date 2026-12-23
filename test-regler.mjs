// Kjøres mot Firestore-emulatoren: npm run test:regler
import test, { before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp } from 'firebase/firestore';

const K = 'pickleball-jaeren', sti = (id = 'dina-hagen', k = K) => `klubber/${k}/spillere/${id}`;
let env;
before(async () => { env = await initializeTestEnvironment({ projectId: 'demo-open-play', firestore: { rules: readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8') } }); });
after(() => env.cleanup());
beforeEach(() => env.clearFirestore());

const spiller = uid => env.authenticatedContext(uid).firestore();
const admin = (til = Date.now() + 1e6, k = K) => env.authenticatedContext('sjef', { admin: { [k]: til } }).firestore();
const ny = (uid, mer = {}) => ({ navn: 'Dina Hagen', startrating: 1000, aktiv: true, opprettet: serverTimestamp(), opprettetAv: uid, ...mer });
const finnes = () => env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), sti()), ny('a')));

test('uten innlogging er alt stengt', async () => {
  const db = env.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(db, sti())));
  await assertFails(setDoc(doc(db, sti()), ny('a')));
});
test('en spiller kan legge inn seg selv, men ikke velge nivå', async () => {
  await assertSucceeds(setDoc(doc(spiller('a'), sti()), ny('a')));
  await assertFails(setDoc(doc(spiller('a'), sti('b-b')), ny('a', { startrating: 1500 })));
  await assertFails(setDoc(doc(spiller('a'), sti('b-b')), ny('noen-andre')));
  await assertFails(setDoc(doc(spiller('a'), sti('b-b')), ny('a', { admin: true })));
  await assertFails(setDoc(doc(spiller('a'), sti('b-b', 'annen-klubb')), ny('a')));
});
test('bare admin kan endre, og ingen kan slette', async () => {
  await finnes();
  await assertFails(updateDoc(doc(spiller('a'), sti()), { navn: 'Noe Annet' }));
  await assertFails(setDoc(doc(spiller('b'), sti()), ny('b')));
  await assertSucceeds(updateDoc(doc(admin(), sti()), { navn: 'Dina H', startrating: 1050 }));
  await assertFails(updateDoc(doc(admin(), sti()), { opprettetAv: 'x' }));
  await assertFails(deleteDoc(doc(admin(), sti())));
});
test('utløpt tilgang og tilgang til en annen klubb gjelder ikke', async () => {
  await finnes();
  await assertFails(updateDoc(doc(admin(Date.now() - 1000), sti()), { startrating: 1050 }));
  await assertFails(updateDoc(doc(admin(undefined, 'annen-klubb'), sti()), { startrating: 1050 }));
});
test('PIN-forsøkene er stengt for alle', async () => {
  await assertFails(getDoc(doc(admin(), 'pinForsok/klubb_pickleball-jaeren')));
  await assertFails(setDoc(doc(admin(), 'pinForsok/klubb_pickleball-jaeren'), { antall: 0 }));
});

// ---------- Trening og påmelding ----------
const O = `klubber/${K}/okter/o1`, pam = id => `${O}/pameldinger/${id}`;
const okt = (mer = {}) => ({ dato: '2027-01-07', fra: '18:00', til: '20:00', baner: 7, soner: ['niva', 'sosial', 'teknikk'], ovelser: ['dink'], fordeling: null,
  format: { niva: 'poeng', poengNiva: 15, poengSosial: 15 }, apen: true, aktiv: true, opprettet: serverTimestamp(), ...mer });
const p = (uid, mer = {}) => ({ sone: 'niva', maate: null, ovelse: null, med: [], tid: serverTimestamp(), av: uid, ...mer });
const venn = (uid, med) => p(uid, { sone: 'sosial', maate: 'venn', med: [med] });
const klargjor = (mer = {}) => env.withSecurityRulesDisabled(async c => {
  const db = c.firestore();
  await setDoc(doc(db, O), okt(mer));
  for (const id of ['aa', 'bb', 'cc', 'dd']) await setDoc(doc(db, sti(id)), ny('a'));
  await setDoc(doc(db, sti('borte')), ny('a', { aktiv: false }));
  await setDoc(doc(db, pam('dd')), p('a'));
});

test('bare admin åpner og endrer en trening', async () => {
  await assertFails(setDoc(doc(spiller('a'), O), okt()));
  await assertSucceeds(setDoc(doc(admin(), O), okt()));
  await assertSucceeds(getDoc(doc(spiller('a'), O)));
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), O)));
  await assertFails(updateDoc(doc(spiller('a'), O), { apen: false }));
  await assertSucceeds(updateDoc(doc(admin(), O), { fordeling: { niva: 3, sosial: 2, teknikk: 2 }, apen: false }));
  await assertFails(updateDoc(doc(admin(), O), { fordeling: { niva: 4, sosial: 2, teknikk: 2 } }));
  await assertFails(updateDoc(doc(admin(), O), { format: { niva: 'poeng', poengNiva: 51, poengSosial: 15 } }));
  await assertFails(updateDoc(doc(admin(), O), { soner: ['noe'] }));
  await assertFails(deleteDoc(doc(admin(), O)));
});
test('en spiller kan melde på, bytte og melde av', async () => {
  await klargjor();
  const db = spiller('a');
  await assertSucceeds(setDoc(doc(db, pam('aa')), p('a')));
  await assertSucceeds(updateDoc(doc(db, pam('aa')), { sone: 'teknikk', ovelse: 'dink' }));
  await assertSucceeds(updateDoc(doc(db, pam('aa')), { sone: 'sosial', ovelse: null, maate: 'miks' }));
  await assertFails(updateDoc(doc(db, pam('aa')), { av: 'x' }));
  await assertSucceeds(deleteDoc(doc(db, pam('aa'))));
});
test('venn og gruppe på fire skrives samlet', async () => {
  await klargjor();
  const db = spiller('a');
  let b = writeBatch(db);
  b.set(doc(db, pam('aa')), venn('a', 'bb'));
  b.set(doc(db, pam('bb')), venn('a', 'aa'));
  await assertSucceeds(b.commit());
  const alle = ['aa', 'bb', 'cc', 'dd'];
  b = writeBatch(db);
  for (const id of alle) {
    const felt = { sone: 'sosial', maate: 'fire', ovelse: null, med: alle.filter(x => x !== id) };
    if (id === 'cc') b.set(doc(db, pam(id)), p('a', felt)); else b.update(doc(db, pam(id)), felt);
  }
  await assertSucceeds(b.commit());
});
test('ugyldige påmeldinger avvises', async () => {
  await klargjor({ soner: ['niva', 'sosial'], ovelser: [] });
  const db = spiller('a');
  await assertFails(setDoc(doc(db, pam('ukjent')), p('a')));
  await assertFails(setDoc(doc(db, pam('borte')), p('a')));
  await assertFails(setDoc(doc(db, pam('aa')), p('noen-andre')));
  await assertFails(setDoc(doc(db, pam('aa')), p('a', { sone: 'teknikk', ovelse: 'dink' })));
  await assertFails(setDoc(doc(db, pam('aa')), p('a', { maate: 'miks' })));
  await assertFails(setDoc(doc(db, pam('aa')), venn('a', 'aa')));
  await assertFails(setDoc(doc(db, pam('aa')), p('a', { sone: 'sosial', maate: 'fire', med: ['bb'] })));
  await assertFails(setDoc(doc(db, pam('aa')), p('a', { ekstra: 1 })));
});
test('når påmeldingen er stengt, kan bare admin endre', async () => {
  await klargjor({ apen: false });
  await assertFails(setDoc(doc(spiller('a'), pam('aa')), p('a')));
  await assertFails(deleteDoc(doc(spiller('a'), pam('dd'))));
  await assertSucceeds(setDoc(doc(admin(), pam('aa')), p('sjef')));
  await assertSucceeds(deleteDoc(doc(admin(), pam('dd'))));
  await klargjor({ aktiv: false });
  await assertFails(deleteDoc(doc(admin(), pam('dd'))));
});
