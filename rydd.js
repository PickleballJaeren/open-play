// Ren logikk for sletting. Ingen DOM og ingen database.

/** Merket en slettet spiller får i de andres kamper, så historikken deres fortsatt stemmer. */
export const SLETTET = 'slettet-';
export const nyttMerke = (tilfeldig = Math.random) => SLETTET + tilfeldig().toString(36).slice(2, 10);

/**
 * Bytter en spiller-id med et anonymt merke overalt i et dokument, også inne i lister og felt.
 * Gir det samme objektet tilbake når spilleren ikke er nevnt, så bare det som er endret trenger å skrives.
 */
export function byttId(verdi, fra, til) {
  if (verdi === fra) return til;
  if (Array.isArray(verdi)) {
    const ny = verdi.map(v => byttId(v, fra, til));
    return ny.some((v, i) => v !== verdi[i]) ? ny : verdi;
  }
  // Tidspunkter og andre spesielle objekter fra databasen skal være i fred.
  if (!verdi || Object.getPrototypeOf(verdi) !== Object.prototype) return verdi;
  let endret = false;
  const ny = Object.fromEntries(Object.entries(verdi).map(([k, v]) => {
    const w = byttId(v, fra, til);
    endret ||= w !== v;
    return [k, w];
  }));
  return endret ? ny : verdi;
}

/** Bare feltene som er annerledes etter byttId, eller null. */
export function endredeFelter(dok, fra, til) {
  const felter = Object.entries(dok).map(([k, v]) => [k, byttId(v, fra, til), v]).filter(([, ny, gml]) => ny !== gml);
  return felter.length ? Object.fromEntries(felter.map(([k, ny]) => [k, ny])) : null;
}
