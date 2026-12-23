// Feil med en melding som er skrevet til brukeren og kan vises som den er.
export function brukerfeil(tekst, ekstra = {}) {
  return Object.assign(new Error(tekst), { tilBruker: true }, ekstra);
}
