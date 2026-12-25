// Lagrer appen på telefonen og sier fra når en ny versjon er klar.
// Lastes for seg selv fra index.html, så den virker selv om resten av appen skulle feile.
const sw = navigator.serviceWorker;
const SJEKK_MS = 30 * 60 * 1000;

async function start() {
  const linje = document.getElementById('nylinje'), knapp = document.getElementById('nyknapp');
  const haddeKopi = !!sw.controller;   // ved aller første besøk er det ingenting å oppdatere
  let bytter = false, registrert = null;

  const vis = () => { linje.hidden = false; };
  const bytt = () => {
    bytter = true;
    knapp.disabled = true;
    if (!registrert?.waiting) { location.reload(); return; }   // byttet er alt gjort fra en annen fane
    registrert.waiting.postMessage('bytt');
    setTimeout(() => location.reload(), 3000);
  };
  knapp.addEventListener('click', bytt);
  // Uten et trykk lastes siden aldri på nytt, så ingen mister noe de holder på å skrive.
  sw.addEventListener('controllerchange', () => { if (bytter) location.reload(); else if (haddeKopi) vis(); });

  registrert = await sw.register('sw.js');
  // Lå den nye versjonen klar da appen ble åpnet, tas den i bruk av seg selv. Chrome henger
  // hvis byttet skjer idet siden åpner, derfor pausen. Har spilleren begynt å trykke, får han velge selv.
  if (registrert.waiting && haddeKopi) {
    let rort = false;
    const merk = () => { rort = true; };
    addEventListener('pointerdown', merk, { once: true });
    addEventListener('keydown', merk, { once: true });
    await new Promise(f => setTimeout(f, 1000));
    if (rort || document.activeElement?.matches('input')) vis(); else { bytt(); return; }
  }

  const folg = ny => ny?.addEventListener('statechange', () => { if (ny.state === 'installed' && haddeKopi) vis(); });
  folg(registrert.installing);
  registrert.addEventListener('updatefound', () => folg(registrert.installing));

  let sist = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || Date.now() - sist < SJEKK_MS) return;
    sist = Date.now();
    registrert.update().catch(() => {});   // uten nett prøver vi igjen neste gang
  });
}

if (sw) start().catch(e => console.warn('[Open Play] Uten offline-støtte:', e));
