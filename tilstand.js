// Felles tilstand for skjermene. Settes bare fra app.js.
export const tilstand = {
  spillere: null,      // [{ id, navn, startrating, rating, teknikk }]
  alle: null,          // også spillere admin har fjernet, til navn i historikken
  okt: undefined,      // undefined = henter, null = ingen trening
  kart: null,          // rå påmeldinger fra databasen
  pameldte: null,      // ryddet liste, se ryddPameldte i pamelding.js
  runder: null,        // { sosial: [runde], niva: [runde] }, sortert på nr
  admin: false,
  feil: null,
  tegn() {},           // tegner skjermen på nytt
};
