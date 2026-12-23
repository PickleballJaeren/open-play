// Felles tilstand for skjermene. Settes bare fra app.js.
export const tilstand = {
  spillere: null,      // [{ id, navn, startrating }]
  okt: undefined,      // undefined = henter, null = ingen trening
  kart: null,          // rå påmeldinger fra databasen
  pameldte: null,      // ryddet liste, se ryddPameldte i pamelding.js
  admin: false,
  feil: null,
  tegn() {},           // tegner skjermen på nytt
};
