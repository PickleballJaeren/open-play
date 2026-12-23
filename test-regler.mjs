// Kjøres mot Firestore-emulatoren: npm run test:regler
import test, { before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';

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
