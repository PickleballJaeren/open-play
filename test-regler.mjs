// Kjøres mot Firestore-emulatoren: npm run test:regler
import test, { before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, deleteField, writeBatch, serverTimestamp } from 'firebase/firestore';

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
test('bare admin kan endre, og ingen kan slette en aktiv spiller', async () => {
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
  await assertFails(updateDoc(doc(admin(), O), { avsluttet: 'nå' }));
  await assertFails(updateDoc(doc(spiller('a'), O), { avsluttet: 1 }));
  await assertSucceeds(updateDoc(doc(admin(), O), { aktiv: false, avsluttet: Date.now() }));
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
  await assertFails(updateDoc(doc(admin(), pam('dd')), { sone: 'sosial', maate: 'miks' }));
  await assertFails(deleteDoc(doc(spiller('a'), pam('dd'))));
  await assertSucceeds(deleteDoc(doc(admin(), pam('dd'))));
});

// ---------- Runder i Sosial Americano ----------
const rst = nr => `${O}/runder/sosial-${nr}`;
const runde = (nr, mer = {}) => ({ sone: 'sosial', nr, poeng: 15, kamper: [{ bane: 4, a: ['aa', 'bb'], b: ['cc', 'dd'] }, { bane: 5, a: ['ee', 'ff'], b: ['gg', 'hh'] }],
  hviler: [], resultat: {}, sist: null, opprettet: serverTimestamp(), ...mer });
const SPILLES = { apen: false, sosial: { status: 'spiller', siste: false } };
const FERDIG = { resultat: { 4: { a: 9, b: 6 }, 5: { a: 8, b: 7 } }, sist: '5' };
const medRunde = (oktMer, rundeMer) => env.withSecurityRulesDisabled(async c => {
  await setDoc(doc(c.firestore(), O), okt(oktMer));
  await setDoc(doc(c.firestore(), rst(1)), runde(1, rundeMer));
});

test('bare admin starter, og start og første runde skrives samlet', async () => {
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), O), okt()));
  const start = db => { const b = writeBatch(db); b.update(doc(db, O), SPILLES); b.set(doc(db, rst(1)), runde(1)); return b.commit(); };
  await assertFails(setDoc(doc(admin(), rst(1)), runde(1)));
  await assertFails(start(spiller('a')));
  await assertSucceeds(start(admin()));
  await assertFails(updateDoc(doc(admin(), O), { sosial: { status: 'noe', siste: false } }));
});
test('spillere fører én kamp om gangen, og summen må stemme', async () => {
  await medRunde(SPILLES);
  const r = doc(spiller('a'), rst(1));
  await assertSucceeds(updateDoc(r, { resultat: { 4: { a: 9, b: 6 } }, sist: '4' }));
  await assertSucceeds(updateDoc(r, { resultat: { 4: { a: 6, b: 9 } }, sist: '4' }));
  await assertSucceeds(updateDoc(r, { resultat: { 4: { a: 6, b: 9 }, 5: { a: 15, b: 0 } }, sist: '5' }));
  await assertFails(updateDoc(r, { resultat: { 4: { a: 6, b: 8 }, 5: { a: 15, b: 0 } }, sist: '4' }));
  await assertFails(updateDoc(r, { resultat: { 4: { a: 9, b: 6 }, 5: { a: 0, b: 15 } }, sist: '4' }));
  await assertFails(updateDoc(r, { resultat: { 4: { strok: true }, 5: { a: 15, b: 0 } }, sist: '4' }));
  await assertFails(updateDoc(r, { hviler: ['aa'] }));
  await assertFails(deleteDoc(r));
});
test('neste runde kan lages av en spiller, men bare når forrige er ferdig', async () => {
  await medRunde(SPILLES, { resultat: { 4: { a: 9, b: 6 } }, sist: '4' });
  await assertFails(setDoc(doc(spiller('a'), rst(2)), runde(2)));
  await medRunde(SPILLES, FERDIG);
  await assertFails(setDoc(doc(spiller('a'), rst(3)), runde(3)));
  await assertFails(setDoc(doc(spiller('a'), rst(2)), runde(2, FERDIG)));
  await assertSucceeds(setDoc(doc(spiller('a'), rst(2)), runde(2)));
});
test('etter at admin har avsluttet, kan bare admin rette', async () => {
  await medRunde({ apen: false, sosial: { status: 'ferdig', siste: false } }, FERDIG);
  const rettet = { resultat: { 4: { a: 6, b: 9 }, 5: { a: 8, b: 7 } }, sist: '4' };
  await assertFails(updateDoc(doc(spiller('a'), rst(1)), rettet));
  await assertFails(setDoc(doc(spiller('a'), rst(2)), runde(2)));
  await assertSucceeds(updateDoc(doc(admin(), rst(1)), rettet));
});
test('admin kan bytte om, stryke og avbryte', async () => {
  await medRunde(SPILLES);
  const r = doc(admin(), rst(1));
  await assertSucceeds(updateDoc(r, { hviler: ['aa'], kamper: [{ bane: 4, a: ['xx', 'bb'], b: ['cc', 'dd'] }, runde(1).kamper[1]], resultat: {} }));
  await assertSucceeds(updateDoc(r, { resultat: { 4: { a: 6, b: 4 }, 5: { strok: true } } }));
  await assertFails(updateDoc(r, { nr: 2 }));
  await assertSucceeds(deleteDoc(r));
  await assertSucceeds(updateDoc(doc(admin(), O), { sosial: null }));
});

// ---------- Nivåspill ----------
const NIVA = { apen: false, niva: { status: 'spiller', siste: false } };
const nrunde = (nr, mer = {}) => ({ ...runde(nr), sone: 'niva', format: 'poeng',
  kamper: [1, 2, 3].map(n => ({ bane: 1, nr: n, a: ['aa', 'bb'], b: ['cc', 'dd'], poeng: 15 })), ...mer });
const nst = nr => `${O}/runder/niva-${nr}`;
const medNiva = (mer, oktMer = NIVA) => env.withSecurityRulesDisabled(async c => {
  const db = c.firestore();
  await setDoc(doc(db, O), okt(oktMer));
  await setDoc(doc(db, nst(1)), nrunde(1, mer));
  await setDoc(doc(db, sti('aa')), ny('a'));
});

test('Nivåspill: start, føring og neste runde', async () => {
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), O), okt()));
  const a = admin(), s = spiller('a'), b = writeBatch(a);
  b.update(doc(a, O), NIVA);
  b.set(doc(a, nst(1)), nrunde(1));
  await assertSucceeds(b.commit());
  await assertFails(setDoc(doc(s, nst(2)), nrunde(2)));
  await assertSucceeds(updateDoc(doc(s, nst(1)), { resultat: { '1-1': { a: 9, b: 6 } }, sist: '1-1' }));
  await assertSucceeds(updateDoc(doc(s, nst(1)), { resultat: { '1-1': { a: 9, b: 6 }, '1-2': { a: 5, b: 4 } }, sist: '1-2' }));
  await assertFails(updateDoc(doc(s, nst(1)), { resultat: { '1-1': { a: 9, b: 6 }, '1-2': { a: 5, b: 5 } }, sist: '1-2' }));
  await assertSucceeds(updateDoc(doc(s, nst(1)), { resultat: { '1-1': { a: 9, b: 6 }, '1-2': { a: 5, b: 4 }, '1-3': { a: 0, b: 15 } }, sist: '1-3' }));
  await assertSucceeds(setDoc(doc(s, nst(2)), nrunde(2)));
  await assertFails(setDoc(doc(s, rst(1)), runde(1)));
});
test('admin endrer poeng og baner midt i runden, og spillerne fører med den nye summen', async () => {
  await medNiva();
  const a = doc(admin(), nst(1)), s = doc(spiller('a'), nst(1)), foer = { resultat: { '1-1': { a: 6, b: 5 } }, sist: '1-1' };
  await assertFails(updateDoc(s, foer));
  await assertFails(updateDoc(s, { poeng: 11, summer: [15, 11, 7] }));
  await assertSucceeds(updateDoc(a, { poeng: 11, summer: [15, 11, 7] }));
  await assertSucceeds(updateDoc(s, foer));
  await assertSucceeds(updateDoc(s, { resultat: { '1-1': { a: 9, b: 6 } }, sist: '1-1' }));
  await assertFails(updateDoc(s, { resultat: { '1-1': { a: 9, b: 7 } }, sist: '1-1' }));
  await assertFails(updateDoc(a, { summer: 'alt' }));
  await assertSucceeds(updateDoc(doc(admin(), O), { banenr: { niva: [1, 3], sosial: [4], teknikk: [], test: [] } }));
  await assertSucceeds(updateDoc(doc(admin(), O), { banenr: null }));
  await assertFails(updateDoc(doc(admin(), O), { banenr: [1] }));
  await assertFails(updateDoc(doc(spiller('a'), O), { banenr: null }));
});
test('Nivåspill: best av 3', async () => {
  await medNiva({ format: 'best3' });
  const r = doc(spiller('a'), nst(1)), g = [{ a: 11, b: 7 }, { a: 11, b: 9 }];
  await assertSucceeds(updateDoc(r, { resultat: { '1-1': { a: 2, b: 0, games: g } }, sist: '1-1' }));
  await assertFails(updateDoc(r, { resultat: { '1-1': { a: 1, b: 1, games: g } }, sist: '1-1' }));
  await assertFails(updateDoc(r, { resultat: { '1-1': { a: 9, b: 6 } }, sist: '1-1' }));
});
test('Nivåspill: bare admin avslutter og setter rating', async () => {
  await medNiva();
  const res = { spiller: 'aa', okt: 'o1', dato: '2027-01-07', sone: 'niva', plass: 1, antall: 4, fra: 1000, til: 1010, kamper: [], tid: serverTimestamp() };
  const slutt = db => {
    const b = writeBatch(db);
    b.update(doc(db, O), { niva: { status: 'ferdig', siste: false, resultat: [{ id: 'aa', plass: 1, fra: 1000, til: 1010, ny: true }] } });
    b.update(doc(db, sti('aa')), { rating: 1010 });
    b.set(doc(db, `klubber/${K}/resultater/o1-niva-aa`), res);
    return b.commit();
  };
  await assertFails(slutt(spiller('a')));
  await assertFails(updateDoc(doc(spiller('a'), sti('aa')), { rating: 3000 }));
  await assertFails(setDoc(doc(spiller('a'), sti('ny-en')), ny('a', { rating: 1500 })));
  await assertFails(setDoc(doc(spiller('a'), `klubber/${K}/resultater/o1-niva-aa`), res));
  await assertSucceeds(slutt(admin()));
  await assertSucceeds(getDoc(doc(spiller('a'), `klubber/${K}/resultater/o1-niva-aa`)));
  await assertFails(deleteDoc(doc(spiller('a'), `klubber/${K}/resultater/o1-niva-aa`)));
  await assertSucceeds(deleteDoc(doc(admin(), `klubber/${K}/resultater/o1-niva-aa`)));
});

// ---------- Teknikk ----------
test('Teknikk: bare admin setter opp baner, avslutter og setter rating', async () => {
  await env.withSecurityRulesDisabled(async c => {
    await setDoc(doc(c.firestore(), O), okt());
    await setDoc(doc(c.firestore(), sti('aa')), ny('a'));
  });
  const teknikk = { status: 'spiller', siste: false, grupper: [{ ovelse: 'dink', baner: [{ bane: '6A', spillere: ['aa', 'bb'] }, { bane: '6B', spillere: ['cc', 'dd'] }] }] };
  await assertFails(updateDoc(doc(spiller('a'), O), { apen: false, teknikk }));
  await assertSucceeds(updateDoc(doc(admin(), O), { apen: false, teknikk }));
  await assertFails(updateDoc(doc(admin(), O), { teknikk: { ...teknikk, noe: 1 } }));
  const id = `klubber/${K}/resultater/o1-teknikk-aa`;
  const slutt = (db, felt = { rating: { soft: 1020 }, antall: { dink: 1 } }) => {
    const b = writeBatch(db);
    b.update(doc(db, O), { teknikk: { ...teknikk, status: 'ferdig', resultat: [{ id: 'aa', fra: 1000, til: 1020, foer: null }] } });
    b.update(doc(db, sti('aa')), { teknikk: felt });
    b.set(doc(db, id), { spiller: 'aa', okt: 'o1', dato: '2027-01-07', sone: 'teknikk', ovelse: 'dink', start: '6B', slutt: '6A', fra: 1000, til: 1020, tid: serverTimestamp() });
    return b.commit();
  };
  await assertFails(slutt(spiller('a')));
  await assertFails(slutt(admin(), { rating: { noe: 1020 }, antall: {} }));
  await assertSucceeds(slutt(admin()));
  await assertFails(updateDoc(doc(spiller('a'), sti('aa')), { teknikk: { rating: { soft: 3000 }, antall: {} } }));
  await assertSucceeds(deleteDoc(doc(admin(), id)));
});

test('øvelsene i Teknikk, og treninger fra før versjon 14', async () => {
  await klargjor({ ovelser: ['reset', 'dink'], tester: ['dink', 'shot'] });
  const db = spiller('a'), t = ovelse => p('a', { sone: 'teknikk', ovelse });
  await assertSucceeds(setDoc(doc(db, pam('aa')), t('volley')));
  await assertFails(setDoc(doc(db, pam('bb')), t('grunnslag')));
  await assertSucceeds(updateDoc(doc(admin(), O), { apen: true, baner: 6 }));
  await assertSucceeds(updateDoc(doc(admin(), O), { ovelser: ['drop', 'dink', 'volley', 'grunnslag', 'singles'], tester: [] }));
  await assertSucceeds(setDoc(doc(db, pam('bb')), t('grunnslag')));
  await assertFails(updateDoc(doc(admin(), O), { ovelser: ['noe'] }));
  await assertSucceeds(updateDoc(doc(admin(), O), { utelatt: ['drop-drive'] }));
  await assertFails(updateDoc(doc(admin(), O), { utelatt: 'drop-drive' }));
  await assertFails(updateDoc(doc(spiller('a'), O), { utelatt: [] }));
  await assertSucceeds(updateDoc(doc(admin(), sti('aa')), { teknikk: { rating: { power: 1010, grunnslag: 1020 }, antall: { reset: 3, volley: 1, grunnslag: 1 } } }));
});

test('Nivå Americano: bare admin deler inn i grupper', async () => {
  await klargjor();
  const g = [{ baner: 1, spillere: ['aa', 'bb', 'cc', 'dd'] }, { baner: 2, spillere: [] }];
  await assertFails(updateDoc(doc(spiller('a'), O), { grupper: g }));
  await assertFails(updateDoc(doc(spiller('a'), O), { delt: true }));
  await assertSucceeds(updateDoc(doc(admin(), O), { delt: true }));
  await assertSucceeds(updateDoc(doc(admin(), O), { grupper: g, fordeling: { niva: 0, sosial: 3, teknikk: 0, test: 0 } }));
  await assertFails(updateDoc(doc(admin(), O), { delt: 'ja' }));
  await assertFails(updateDoc(doc(admin(), O), { grupper: [...g, ...g, ...g] }));
  await assertSucceeds(setDoc(doc(admin(), `klubber/${K}/okter/ny`), okt({ delt: false })));
});
test('i Nivå Americano må runden være trukket per gruppe', async () => {
  await medRunde({ ...SPILLES, delt: true }, { ...FERDIG, delt: true });
  await assertFails(setDoc(doc(spiller('a'), rst(2)), runde(2)));
  await assertSucceeds(updateDoc(doc(spiller('a'), rst(1)), { resultat: { 4: { a: 6, b: 9 }, 5: { a: 8, b: 7 } }, sist: '4' }));
  await assertSucceeds(setDoc(doc(spiller('a'), rst(2)), runde(2, { delt: true })));
  await medRunde(SPILLES, FERDIG);
  await env.withSecurityRulesDisabled(c => deleteDoc(doc(c.firestore(), rst(2))));
  await assertFails(setDoc(doc(spiller('a'), rst(2)), runde(2, { delt: true })));
});

// ---------- Dynamisk Americano ----------
const DYN = { faser: [3, 3, 3], poeng: [11, 13, 15] };
test('Dynamisk Americano: bare admin setter opp formatet, og det må være gyldig', async () => {
  await klargjor();
  await assertFails(updateDoc(doc(spiller('a'), O), { dynamisk: DYN }));
  await assertSucceeds(updateDoc(doc(admin(), O), { dynamisk: DYN }));
  await assertSucceeds(updateDoc(doc(admin(), O), { dynamisk: { ...DYN, start: [{ id: 'aa', tall: 1200 }], juster: [{ id: 'aa', tall: -20, nr: 7 }] } }));
  await assertSucceeds(updateDoc(doc(admin(), O), { dynamisk: null }));
  await assertSucceeds(updateDoc(doc(admin(), O), { delt: true, felles: true }));
  await assertFails(updateDoc(doc(admin(), O), { felles: 'ja' }));
  await assertFails(updateDoc(doc(spiller('a'), O), { felles: false }));
  await assertSucceeds(updateDoc(doc(admin(), O), { delt: false, felles: false }));
  await assertFails(updateDoc(doc(admin(), O), { dynamisk: { ...DYN, poeng: [11, 13] } }));
  await assertFails(updateDoc(doc(admin(), O), { dynamisk: { ...DYN, poeng: [11, 13, 99] } }));
  await assertFails(updateDoc(doc(admin(), O), { dynamisk: { ...DYN, annet: 1 } }));
});
test('i Dynamisk Americano må runden ha en fase, og bare admin starter finalerundene', async () => {
  const rydd2 = () => env.withSecurityRulesDisabled(c => deleteDoc(doc(c.firestore(), rst(2))));
  await medRunde({ ...SPILLES, dynamisk: DYN }, { ...FERDIG, fase: 1 });
  await assertFails(setDoc(doc(spiller('a'), rst(2)), runde(2)));
  await assertFails(setDoc(doc(spiller('a'), rst(2)), runde(2, { fase: 3 })));
  await assertSucceeds(setDoc(doc(spiller('a'), rst(2)), runde(2, { fase: 1 })));
  await rydd2();
  await assertSucceeds(setDoc(doc(admin(), rst(2)), runde(2, { fase: 3 })));
  await rydd2();
  await medRunde({ ...SPILLES, dynamisk: DYN }, { ...FERDIG, fase: 3 });
  await assertSucceeds(setDoc(doc(spiller('a'), rst(2)), runde(2, { fase: 3 })));
  await rydd2();
  await medRunde(SPILLES, FERDIG);
  await assertFails(setDoc(doc(spiller('a'), rst(2)), runde(2, { fase: 1 })));
  await assertSucceeds(setDoc(doc(spiller('a'), rst(2)), runde(2)));
});
test('siste ball: stillingen kan føres slik den er når nok baner er ferdige', async () => {
  const tre = [4, 5, 6].map(bane => ({ bane, a: ['aa', 'bb'], b: ['cc', 'dd'] })), en = { 4: { a: 9, b: 6 } }, to = { ...en, 5: { a: 8, b: 7 } };
  const sett = (resultat, mer = { fase: 1 }, okt_ = { dynamisk: DYN }) => medRunde({ ...SPILLES, ...okt_ }, { kamper: tre, resultat, ...mer });
  const forer = (resultat, sist) => updateDoc(doc(spiller('a'), rst(1)), { resultat, sist });
  await sett(en);
  await assertFails(forer({ ...en, 5: { a: 3, b: 2 } }, '5'));
  await sett(to);
  await assertFails(forer({ ...to, 6: { a: 12, b: 6 } }, '6'));
  await assertSucceeds(forer({ ...to, 6: { a: 3, b: 2 } }, '6'));
  await sett(to, { fase: 3 });
  await assertFails(forer({ ...to, 6: { a: 3, b: 2 } }, '6'));
  await sett(to, {}, {});
  await assertFails(forer({ ...to, 6: { a: 3, b: 2 } }, '6'));
  // De andre Americano-formatene, fra versjon 45.
  await sett(to, { ball: true }, {});
  await assertFails(forer({ ...to, 6: { a: 12, b: 6 } }, '6'));
  await assertSucceeds(forer({ ...to, 6: { a: 3, b: 2 } }, '6'));
  await sett(en, { ball: true }, {});
  await assertFails(forer({ ...en, 5: { a: 3, b: 2 } }, '5'));
  await medRunde(SPILLES, FERDIG);
  await assertFails(setDoc(doc(spiller('a'), rst(2)), runde(2, { ball: 'ja' })));
  await assertSucceeds(setDoc(doc(spiller('a'), rst(2)), runde(2, { ball: true })));
});

// ---------- Slette og nullstille ----------
test('spillere slettes for godt bare av admin, og bare når de er fjernet først', async () => {
  await env.withSecurityRulesDisabled(async c => {
    await setDoc(doc(c.firestore(), sti('aa')), ny('a', { rating: 1010, teknikk: { rating: { soft: 1020 }, antall: { dink: 1 } } }));
    await setDoc(doc(c.firestore(), sti('borte')), ny('a', { aktiv: false }));
  });
  await assertFails(updateDoc(doc(spiller('a'), sti('aa')), { rating: deleteField() }));
  await assertSucceeds(updateDoc(doc(admin(), sti('aa')), { rating: deleteField(), teknikk: deleteField() }));
  await assertFails(deleteDoc(doc(admin(), sti('aa'))));
  await assertFails(deleteDoc(doc(spiller('a'), sti('borte'))));
  await assertFails(updateDoc(doc(spiller('a'), sti('borte')), { aktiv: true }));
  await assertSucceeds(updateDoc(doc(admin(), sti('borte')), { aktiv: true }));
  await assertSucceeds(updateDoc(doc(admin(), sti('borte')), { aktiv: false }));
  await assertSucceeds(deleteDoc(doc(admin(), sti('borte'))));
});
test('arkivet: bare admin sletter og gjør anonym, og bare avsluttede treninger', async () => {
  const id = `klubber/${K}/resultater/o1-niva-bb`;
  await medNiva({}, { ...NIVA, aktiv: false });
  await env.withSecurityRulesDisabled(async c => {
    await setDoc(doc(c.firestore(), pam('aa')), p('a'));
    await setDoc(doc(c.firestore(), id), { spiller: 'bb', okt: 'o1', dato: '2027-01-07', sone: 'niva', plass: 1, antall: 4, fra: 1000, til: 1010, kamper: [{ med: 'aa', mot: ['cc', 'dd'], for: 9, imot: 6 }], tid: serverTimestamp() });
  });
  const anonym = db => {
    const b = writeBatch(db);
    b.update(doc(db, nst(1)), { kamper: [{ bane: 1, nr: 1, a: ['slettet-1', 'bb'], b: ['cc', 'dd'], poeng: 15 }] });
    b.update(doc(db, id), { kamper: [{ med: 'slettet-1', mot: ['cc', 'dd'], for: 9, imot: 6 }] });
    b.update(doc(db, O), { niva: { status: 'ferdig', siste: false, resultat: [{ id: 'slettet-1', plass: 1, fra: 1000, til: 1010, ny: true }] } });
    return b.commit();
  };
  await assertFails(anonym(spiller('a')));
  await assertSucceeds(anonym(admin()));
  const slettAlt = db => {
    const b = writeBatch(db);
    for (const s of [id, nst(1), pam('aa'), O]) b.delete(doc(db, s));
    return b.commit();
  };
  await assertFails(slettAlt(spiller('a')));
  await assertSucceeds(slettAlt(admin()));
  await medNiva();
  await assertFails(deleteDoc(doc(admin(), O)));
});

test('admin melder på ti spillere samtidig, også når påmeldingen er stengt', async () => {
  await klargjor({ apen: false });
  const ider = Array.from({ length: 10 }, (_, i) => `n${i}`);
  await env.withSecurityRulesDisabled(async c => { for (const id of ider) await setDoc(doc(c.firestore(), sti(id)), ny('a')); });
  const alle = (db, uid) => { const b = writeBatch(db); ider.forEach(id => b.set(doc(db, pam(id)), p(uid))); return b.commit(); };
  await assertFails(alle(spiller('a'), 'a'));
  await assertSucceeds(alle(admin(), 'sjef'));
});

// ---------- Todelt trening ----------
const O2 = `klubber/${K}/okter/o2`, pam2 = id => `${O2}/pameldinger/${id}`;
const todelt = (mer = {}, mer2 = {}) => env.withSecurityRulesDisabled(async c => {
  const db = c.firestore();
  await setDoc(doc(db, O), okt({ kveld: 'o1', del: 1, valg: 'fri', ...mer }));
  await setDoc(doc(db, O2), okt({ kveld: 'o1', del: 2, valg: 'admin', soner: [], ovelser: [], ...mer2 }));
  for (const id of ['aa', 'bb', 'cc', 'dd']) await setDoc(doc(db, sti(id)), ny('a'));
});
const kommer = uid => p(uid, { sone: 'kommer' });

test('bare admin åpner en todelt trening, og planen kan være tom når admin bestemmer', async () => {
  const begge = db => { const b = writeBatch(db); b.set(doc(db, O), okt({ kveld: 'o1', del: 1, valg: 'fri' })); b.set(doc(db, O2), okt({ kveld: 'o1', del: 2, valg: 'admin', soner: [], ovelser: [] })); return b.commit(); };
  await assertFails(begge(spiller('a')));
  await assertSucceeds(begge(admin()));
  await assertFails(updateDoc(doc(admin(), O), { soner: [] }));
  await assertFails(updateDoc(doc(admin(), O2), { valg: 'noe' }));
  await assertFails(updateDoc(doc(admin(), O2), { del: 3 }));
  await assertSucceeds(updateDoc(doc(admin(), O2), { valg: 'fri', soner: ['niva'] }));
});
test('bare admin velger at tabellen i del 1 bestemmer nivåene i del 2', async () => {
  await todelt({}, { soner: ['sosial'], delt: true });
  await assertFails(updateDoc(doc(spiller('a'), O2), { etter: 'del1' }));
  await assertSucceeds(updateDoc(doc(admin(), O2), { etter: 'del1' }));
  await assertSucceeds(updateDoc(doc(admin(), O2), { tabell: [{ id: 'aa', poeng: 40, runder: 5 }] }));
  for (const feil of [{ etter: 'noe' }, { etter: true }, { tabell: 'aa' }]) await assertFails(updateDoc(doc(admin(), O2), feil));
});
test('bare admin velger at Nivåspill ikke teller på ratingen', async () => {
  await todelt();
  await assertFails(updateDoc(doc(spiller('a'), O), { utenRating: true }));
  await assertSucceeds(updateDoc(doc(admin(), O), { utenRating: true }));
  await assertFails(updateDoc(doc(admin(), O), { utenRating: 'nei' }));
  await assertSucceeds(updateDoc(doc(admin(), O), { niva: { status: 'ferdig', siste: false, resultat: [], utenRating: true } }));
  await assertFails(updateDoc(doc(admin(), O), { niva: { status: 'ferdig', siste: false, resultat: [], utenRating: 'nei' } }));
});
test('når admin bestemmer, kan spillerne bare si at de kommer', async () => {
  await todelt({}, { soner: ['niva', 'sosial'] });
  await assertFails(setDoc(doc(spiller('a'), pam2('aa')), p('a')));
  await assertSucceeds(setDoc(doc(spiller('a'), pam2('aa')), kommer('a')));
  await assertFails(updateDoc(doc(spiller('a'), pam2('aa')), { sone: 'niva' }));
  await assertSucceeds(updateDoc(doc(admin(), pam2('aa')), { sone: 'niva' }));
  await assertFails(updateDoc(doc(admin(), pam2('aa')), { sone: 'teknikk', ovelse: 'dink' }));
  await assertFails(setDoc(doc(spiller('a'), pam('aa')), kommer('a')));
  await assertSucceeds(setDoc(doc(spiller('a'), pam('aa')), p('a')));
});
test('overtar admin planen, kan et par fortsatt melde seg av', async () => {
  await todelt({ valg: 'admin', soner: ['niva'] });
  await env.withSecurityRulesDisabled(async c => { await setDoc(doc(c.firestore(), pam('aa')), venn('a', 'bb')); await setDoc(doc(c.firestore(), pam('bb')), venn('a', 'aa')); });
  const db = spiller('a');
  await assertFails(updateDoc(doc(db, pam('bb')), { sone: 'niva', maate: null, med: [] }));
  await assertSucceeds(updateDoc(doc(db, pam('bb')), { maate: 'miks', med: [] }));
  await assertSucceeds(deleteDoc(doc(db, pam('aa'))));
});
test('spillerne kan bytte i del 2 mens del 1 pågår, helt til admin starter den', async () => {
  await todelt({ apen: false, niva: { status: 'spiller', siste: false } }, { valg: 'fri', soner: ['niva', 'sosial'] });
  await assertFails(setDoc(doc(spiller('a'), pam('aa')), p('a')));
  await assertSucceeds(setDoc(doc(spiller('a'), pam2('aa')), p('a')));
  await assertSucceeds(updateDoc(doc(spiller('b'), pam2('aa')), { sone: 'sosial', maate: 'miks' }));
  await assertSucceeds(updateDoc(doc(admin(), O2), { apen: false }));
  await assertFails(updateDoc(doc(spiller('a'), pam2('aa')), { sone: 'niva', maate: null }));
  await assertSucceeds(setDoc(doc(admin(), pam2('bb')), kommer('sjef')));
  const start = db => { const b = writeBatch(db); b.update(doc(db, O), { aktiv: false }); b.update(doc(db, O2), { fordeling: { niva: 1, sosial: 1, teknikk: 0 } }); return b.commit(); };
  await assertFails(start(spiller('a')));
  await assertSucceeds(start(admin()));
});
test('del 2 kan fjernes så lenge ingen har spilt i den', async () => {
  await todelt();
  await assertFails(deleteDoc(doc(spiller('a'), O2)));
  await assertFails(deleteDoc(doc(admin(), O)));
  await assertSucceeds(deleteDoc(doc(admin(), O2)));
  await todelt({}, { niva: { status: 'spiller', siste: false }, soner: ['niva'] });
  await assertFails(deleteDoc(doc(admin(), O2)));
});

// ---------- Ferdighetstester ----------
const T = id => `klubber/${K}/tester/${id}`;
const prove = (uid, mer = {}) => ({ spiller: 'dina-hagen', test: 'drop', verdi: 5.4, forsok: [5, 6, 4, 7, 5], fh: null, selv: true, dato: '2027-01-07', tid: serverTimestamp(), uid, ...mer });

test('alle kan registrere en test for seg selv, men bare admin som admin', async () => {
  await finnes();
  await assertSucceeds(setDoc(doc(spiller('a'), T('1')), prove('a')));
  await assertSucceeds(getDoc(doc(spiller('b'), T('1'))));
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), T('1'))));
  await assertFails(setDoc(doc(spiller('a'), T('2')), prove('a', { selv: false })));
  await assertSucceeds(setDoc(doc(admin(), T('2')), prove('sjef', { selv: false, forsok: null })));
  await assertFails(setDoc(doc(spiller('a'), T('3')), prove('b')));
  await assertFails(updateDoc(doc(spiller('a'), T('1')), { verdi: 9 }));
});
test('ugyldige testresultater avvises', async () => {
  await finnes();
  const grunnslag = mer => prove('a', { test: 'grunnslag', forsok: [7, 8, 8], fh: [4, 5, 4], verdi: 7.7, ...mer });
  await assertSucceeds(setDoc(doc(spiller('a'), T('1')), grunnslag()));
  for (const id of ['crosscourt', 'block']) await assertSucceeds(setDoc(doc(spiller('a'), T(id)), prove('a', { test: id })));
  for (const feil of [grunnslag({ fh: null }), grunnslag({ fh: [4, 5] }), prove('a', { fh: [1, 2, 3, 4, 5] }), prove('a', { test: 'dink' }), prove('a', { verdi: 10.1 }), prove('a', { verdi: -1 }), prove('a', { forsok: [5, 6] }), prove('a', { forsok: null }), prove('a', { spiller: 'finnes-ikke' }), prove('a', { ekstra: 1 })]) {
    await assertFails(setDoc(doc(spiller('a'), T('x')), feil));
  }
});
test('en test kan slettes av den som la den inn samme dag, og av admin', async () => {
  await env.withSecurityRulesDisabled(async c => {
    for (const id of ['1', '2']) await setDoc(doc(c.firestore(), T(id)), prove('a'));
    await setDoc(doc(c.firestore(), T('gammel')), prove('a', { tid: new Date(Date.now() - 25 * 3600e3) }));
  });
  await assertFails(deleteDoc(doc(spiller('b'), T('1'))));
  await assertSucceeds(deleteDoc(doc(spiller('a'), T('1'))));
  await assertFails(deleteDoc(doc(spiller('a'), T('gammel'))));
  await assertSucceeds(deleteDoc(doc(admin(), T('gammel'))));
});
test('faste oppsett: alle kan lese, bare admin kan lagre, og høyst tolv', async () => {
  await klargjor();
  const F = `klubber/${K}/innstillinger/oppsett`, o = { navn: 'Vanlig tirsdag', dato: '2027-01-05', fra: '19:30', til: '21:30', baner: 6 };
  await assertFails(setDoc(doc(spiller('a'), F), { liste: [o] }));
  await assertSucceeds(setDoc(doc(admin(), F), { liste: [o] }));
  await assertSucceeds(getDoc(doc(spiller('a'), F)));
  await assertFails(setDoc(doc(admin(), F), { liste: 'nei' }));
  await assertFails(setDoc(doc(admin(), F), { liste: [o], annet: 1 }));
  await assertFails(setDoc(doc(admin(), F), { liste: Array(13).fill(o) }));
});
test('bare admin endrer grensene for kategoriene', async () => {
  const G = `klubber/${K}/innstillinger/testkategorier`, g = { grenser: [20, 28, 34, 37] };
  await assertFails(setDoc(doc(spiller('a'), G), g));
  await assertSucceeds(setDoc(doc(admin(), G), g));
  await assertSucceeds(getDoc(doc(spiller('a'), G)));
  for (const grenser of [[28, 20, 34, 37], [20, 28, 34], [20, 28, 34, 41]]) await assertFails(setDoc(doc(admin(), G), { grenser }));
});

// ---------- Ferdighetstest som aktivitet ----------
test('Ferdighetstest i treningen: bare gyldige tester, baner og oppsett', async () => {
  await klargjor();
  const med = { soner: ['niva', 'sosial', 'teknikk', 'test'], tester: ['drop', 'crosscourt', 'block', 'grunnslag'] };
  await assertFails(updateDoc(doc(spiller('a'), O), med));
  await assertSucceeds(updateDoc(doc(admin(), O), med));
  await assertFails(updateDoc(doc(admin(), O), { tester: ['noe'] }));
  await assertSucceeds(updateDoc(doc(admin(), O), { antallTester: 2 }));
  for (const antallTester of [0, 5, 'to']) await assertFails(updateDoc(doc(admin(), O), { antallTester }));
  await assertSucceeds(updateDoc(doc(admin(), O), { fordeling: { niva: 3, sosial: 2, teknikk: 0, test: 2 } }));
  await assertFails(updateDoc(doc(admin(), O), { fordeling: { niva: 3, sosial: 2, teknikk: 0, test: 3 } }));
  const start = { apen: false, test: { status: 'spiller', siste: false, grupper: [{ bane: '6A', spillere: ['aa', 'bb'] }] } };
  await assertFails(updateDoc(doc(spiller('a'), O), start));
  await assertSucceeds(updateDoc(doc(admin(), O), start));
  await assertFails(updateDoc(doc(admin(), O), { test: { ...start.test, noe: 1 } }));
});
test('påmelding til Ferdighetstest, alene eller med en venn', async () => {
  await klargjor({ soner: ['niva', 'test'], tester: ['drop'] });
  const db = spiller('a'), t = (mer = {}) => p('a', { sone: 'test', maate: 'miks', ...mer });
  await assertSucceeds(setDoc(doc(db, pam('aa')), t()));
  await assertSucceeds(updateDoc(doc(db, pam('aa')), { maate: 'venn', med: ['bb'] }));
  for (const feil of [{ maate: null }, { maate: 'venn' }, { maate: 'fire', med: ['aa', 'cc', 'dd'] }, { med: ['aa'] }, { ovelse: 'dink' }]) await assertFails(setDoc(doc(db, pam('bb')), t(feil)));
});
test('et testresultat kan knyttes til treningen', async () => {
  await finnes();
  await assertSucceeds(setDoc(doc(spiller('a'), T('1')), prove('a', { okt: 'o1' })));
  await assertFails(setDoc(doc(spiller('a'), T('2')), prove('a', { okt: 5 })));
});
