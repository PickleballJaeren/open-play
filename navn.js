// Ren logikk for spillernavn. Ingen DOM og ingen database, så alt kan testes alene.

export function ryddNavn(navn) {
  return String(navn ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
}

/** null når navnet er i orden, ellers en forklaring til spilleren. */
export function navnefeil(navn) {
  const n = ryddNavn(navn);
  if (n.length < 2) return 'Skriv navnet ditt.';
  if (n.length > 40) return 'Navnet kan ha høyst 40 tegn.';
  if (!/^[\p{L}\p{M}][\p{L}\p{M}\p{N} .'’-]*$/u.test(n)) return 'Bruk bare bokstaver, tall, mellomrom, punktum og bindestrek.';
  return null;
}

/**
 * Dokument-id for spilleren. Samme navn gir alltid samme id, så databasen
 * selv hindrer at en spiller blir registrert to ganger.
 */
export function navnTilId(navn) {
  return ryddNavn(navn).toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
}

/** Fornavnene, til steder med liten plass: Map navn -> kort. Deler noen fornavn, får de med forbokstaven i etternavnet, eller hele navnet. */
export function kortenavn(navnene) {
  const alle = [...new Set(navnene)], maater = [n => n.split(' ')[0], n => { const d = n.split(' '); return d.length > 1 ? `${d[0]} ${d.at(-1)[0]}.` : n; }];
  return new Map(alle.map(n => [n, maater.map(f => f(n)).find((k, i) => alle.filter(x => maater[i](x) === k).length === 1) ?? n]));
}

export function sorterSpillere(spillere) {
  return [...spillere].sort((a, b) => a.navn.localeCompare(b.navn, 'nb'));
}

/** Treff på starten av et av navnene: "ha" finner Dina Hagen, men ikke Johan. */
export function sokSpillere(spillere, sok) {
  const ord = ryddNavn(sok).toLowerCase().split(' ').filter(Boolean);
  return spillere.filter(s => {
    const deler = s.navn.toLowerCase().split(/[ -]/);
    return ord.every(o => deler.some(d => d.startsWith(o)));
  });
}

/** Spillere med samme fornavn, så "Kari" ser "Kari Moen" før hun lager en ny. */
export function lignendeSpillere(spillere, navn) {
  const fornavn = ryddNavn(navn).toLowerCase().split(' ')[0];
  return fornavn ? spillere.filter(s => s.navn.toLowerCase().split(' ')[0] === fornavn) : [];
}
