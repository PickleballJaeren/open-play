// Gjør at appen åpner med en gang, også uten nett eller med dårlig nett.
// Appen leses alltid fra kopien på telefonen. Øk derfor VERSJON hver gang en fil endres, ellers får ingen endringen.
const VERSJON = 42;
const CACHE = `openplay-${VERSJON}`;
const FAST = 'openplay-fast';   // Firebase-biblioteket: adressen har versjon og endres aldri
const BIBLIOTEK = ['app', 'auth', 'firestore', 'functions'].map(d => `https://www.gstatic.com/firebasejs/13.4.0/firebase-${d}.js`);   // samme adresser som i data-firebase.js
const SKALL = [
  './', 'styles.css', 'manifest.json', 'ikon-192.png',
  'bebas-neue.woff2', 'dm-mono.woff2', 'dm-sans.woff2',
  'app.js', 'nyversjon.js', 'konfig.js', 'navn.js', 'pamelding.js', 'deler.js', 'treninger.js', 'ovelsesbank.js', 'tester.js', 'testbane.js', 'nivagrupper.js', 'dynamisk.js', 'autobaner.js', 'underveis.js', 'runde.js', 'americano.js', 'nivaspill.js', 'teknikk.js', 'profil.js', 'rydd.js', 'feil.js', 'ui.js', 'lager.js', 'tilstand.js',
  'data.js', 'data-lokal.js', 'data-firebase.js',
  'skjerm-hjem.js', 'skjerm-naa.js', 'skjerm-uke.js', 'skjerm-hvem.js', 'skjerm-spillere.js',
  'skjerm-pamelding.js', 'skjerm-trening.js', 'skjerm-bane.js', 'skjerm-niva.js', 'skjerm-live.js', 'skjerm-underveis.js', 'skjerm-poeng.js', 'skjerm-kamper.js', 'skjerm-teknikk.js', 'skjerm-rating.js', 'skjerm-profil.js', 'skjerm-tv.js', 'skjerm-arkiv.js', 'skjerm-flere.js', 'skjerm-endre.js', 'skjerm-deler.js', 'skjerm-tester.js', 'testtegning.js', 'skjerm-ovelser.js', 'ovelsestegning.js', 'skjerm-grupper.js', 'skjerm-dynamisk.js', 'skjerm-testbane.js', 'qr.svg', 'skjerm-styr.js', 'neste-runde.js', 'storskjerm.js',
];

// Alle filene hentes samlet. Mangler én, blir den gamle versjonen stående.
// Den nye venter til spilleren trykker på knappen eller åpner appen på nytt, se nyversjon.js.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SKALL.map(u => new Request(u, { cache: 'reload' })))));
  for (const u of BIBLIOTEK) e.waitUntil(hentFast(new Request(u)).catch(() => {}));
});
self.addEventListener('message', e => { if (e.data === 'bytt') self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(navn => Promise.all(navn.filter(n => n.startsWith('openplay-') && n !== CACHE && n !== FAST).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

async function hentFast(foresporsel) {
  const c = await caches.open(FAST), lagret = await c.match(foresporsel);
  if (lagret) return lagret;
  const svar = await fetch(foresporsel);
  if (svar.ok || svar.type === 'opaque') await c.put(foresporsel, svar.clone());
  return svar;
}

// Kopien først, så dårlig nett aldri gir blank skjerm.
async function hentEgen(foresporsel, sti) {
  const c = await caches.open(CACHE), valg = { ignoreSearch: true, ignoreVary: true };
  const forside = foresporsel.mode === 'navigate' && /\/(index\.html)?$/.test(sti);
  const lagret = await c.match(forside ? './' : foresporsel, valg);
  return lagret ?? fetch(foresporsel);
}

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin === location.origin) e.respondWith(hentEgen(e.request, url.pathname));
  else if (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebase')) e.respondWith(hentFast(e.request));
});
