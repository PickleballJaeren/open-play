// Felles tilstand for skjermene. Settes bare fra app.js.
export const tilstand = {
  spillere: null,      // [{ id, navn, startrating, rating, teknikk }]
  alle: null,          // også spillere admin har fjernet, til navn i historikken
  kvelder: undefined,  // alle åpne treninger: [{ id, okt, okt2, pameldte }]. Se treninger.js
  okt: undefined,      // den av dem skjermene gjelder. undefined = henter, null = ingen trening
  okt2: null,          // del 2 av treningen, så lenge del 1 pågår. Se deler.js
  kart: null,          // rå påmeldinger fra databasen
  pameldte: null,      // ryddet liste, se ryddPameldte i pamelding.js
  kart2: null,         // det samme for del 2
  pameldte2: null,
  fase: null,          // 'del1' | 'pause' | 'klar' | 'del2', eller null når det bare er én del
  runder: null,        // { sosial: [runde], niva: [runde] }, sortert på nr
  admin: false,
  feil: null,
  tegn() {},           // tegner skjermen på nytt
};
