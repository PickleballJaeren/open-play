// Øvelsesbanken i Teknikk: øvelsene i hver kategori, med regler, hvordan de avgjøres og tips. Tegningene ligger i ovelsestegning.js.
// Id-ene lagres på treningen når admin krysser bort en øvelse, så de skal ikke endres.
import { OVELSER } from './pamelding.js';

const LIKT = 'Står det likt, avgjør neste poeng.';
const FIRE = 'Start rolig. Ryker ballen før dere har slått fire dinker, spiller dere om igjen.';
const SPEED = 'Vent på en dink som kommer litt høyt. Sikt mot hofte eller skulder, aldri mot hodet.';
const SAMMEN = 'Vinner dere én omgang hver, legger dere sammen poengene. Er det fortsatt likt, spiller dere ett poeng i hver rolle til det er avgjort.';

/** kategori er id-en i OVELSER. kort er det som står i listen, vinn er hele regelen. */
export const BANK = [
  { id: 'drop-grunnlinje', kategori: 'drop', navn: 'Drop fra grunnlinjen', kort: '10 slag hver, flest treff',
    steg: ['Mater står ved kjøkkenlinjen og slår dypt til deg.', 'La ballen sprette, og slå en drop fra grunnlinjen ned i kjøkkenet.', 'Mater lar droppen sprette, så dere ser om den satt.', 'Etter 10 slag bytter dere roller.'],
    vinn: 'Flest treff på 10 slag. Står det likt, tar dere ett slag hver til det er avgjort.', tips: 'Tenk løft, ikke slag. Ballen skal være på vei ned når den passerer nettet.' },
  { id: 'drop-trappen', kategori: 'drop', navn: 'Trappen', kort: 'Flest drops på rad, tre forsøk hver',
    steg: ['Start ved kjøkkenet. Ta ett steg bakover for hver drop som lander i kjøkkenet.', 'Ved grunnlinjen snur du, og går ett steg fremover for hver drop.', 'Når du bommer, er det makkers tur.', 'Hvert forsøk starter ved kjøkkenet.'],
    vinn: 'Tell drops på rad. Tre forsøk hver, og det beste teller. Står det likt, tar dere ett til.', tips: 'Løft ballen rolig over nettet. Jo lenger bak du står, jo høyere bue.' },
  { id: 'drop-drive', kategori: 'drop', navn: 'Drive og drop', kort: '10 slag hver, flest treff',
    steg: ['Mater står ved kjøkkenlinjen og slår dypt til deg.', 'Slå annenhver gang en kontrollert drive og en drop. Start med drive.', 'Driven skal være inne på banen, og droppen skal lande i kjøkkenet.', 'Etter 10 slag bytter dere roller.'],
    vinn: 'Flest treff på 10 slag. Står det likt, tar dere én drive og én drop hver til det er avgjort.', tips: 'Driv lavt over nettet med kontrollert fart, aldri mot hodet.' },
  { id: 'drop-duell', kategori: 'drop', navn: 'Duell', kort: 'Til 5 poeng i hver rolle',
    steg: ['Mater står ved kjøkkenlinjen og slår dypt til deg.', 'Det første slaget ditt må være en drop.', 'Spill ut poenget på halv bane. Begge kan få poeng.', 'Når en av dere har 5 poeng, bytter dere roller og spiller en ny omgang til 5.'],
    vinn: `Du vinner når du tar begge omgangene. ${SAMMEN}`, tips: 'Følg etter en god drop mot nettet. Bli bak hvis droppen er høy.' },

  { id: 'dink-rett', kategori: 'dink', navn: 'Dink rett frem', kort: 'Flest poeng når admin roper stopp',
    steg: ['Stå rett overfor hverandre ved kjøkkenlinjen.', 'Bare dinker er lov, og ballen skal lande i kjøkkenet.', FIRE, 'Går ballen i nettet, ut eller forbi kjøkkenet, får den andre poenget.'],
    vinn: `Flest poeng når admin roper stopp. ${LIKT}`, tips: 'Flytt makkeren litt til sidene. Tålmodighet vinner flere poeng enn harde dinker.' },
  { id: 'dink-kryss', kategori: 'dink', navn: 'Dink crosscourt', kort: 'Flest poeng når admin roper stopp',
    steg: ['Stå diagonalt overfor hverandre ved kjøkkenlinjen. To par dinker i kryss på samme bane.', 'Bare dinker er lov. Går ballen i nettet eller lander utenfor kjøkkenet, får den andre poenget.', FIRE, 'Treffer ballene hverandre, spiller dere om igjen.'],
    vinn: `Flest poeng når admin roper stopp. ${LIKT}`, tips: 'Slå over midten av nettet. Der er det lavest, og du har mest plass diagonalt.' },
  { id: 'dink-speedup', kategori: 'dink', navn: 'Dink med speed up', kort: 'Flest poeng når admin roper stopp',
    steg: ['Stå rett overfor hverandre ved kjøkkenlinjen, og dink rett frem.', FIRE, 'Etterpå kan hvem som helst slå en speed up. Den andre må resette ballen ned i kjøkkenet.', 'Sitter reseten, dinker dere videre til en av dere vinner poenget, på en dink eller en speed up.', 'Går en dink eller reset i nettet eller lander utenfor kjøkkenet, får den andre poenget.'],
    vinn: `Flest poeng når admin roper stopp. ${LIKT}`, tips: SPEED },
  { id: 'dink-fri', kategori: 'dink', navn: 'Fri speed up', kort: 'Flest poeng når admin roper stopp',
    steg: ['Stå rett overfor hverandre ved kjøkkenlinjen, og dink rett frem.', FIRE, 'Etterpå kan hvem som helst slå en speed up. Den andre velger selv: resette eller slå hardt tilbake.', 'Spill til en av dere vinner poenget.', 'Går en dink i nettet eller lander utenfor kjøkkenet, får den andre poenget.'],
    vinn: `Flest poeng når admin roper stopp. ${LIKT}`, tips: SPEED },

  { id: 'volley-rally', kategori: 'volley', navn: 'Volleyrally rett frem', kort: 'Flest poeng når admin roper stopp',
    steg: ['Stå rett overfor hverandre ved kjøkkenlinjen.', 'Start med to rolige volleyer hver.', 'Etterpå spiller dere ut poenget. Ballen skal ikke sprette.', 'Ryker ballen i de rolige volleyene, spiller dere om igjen.'],
    vinn: `Flest poeng når admin roper stopp. ${LIKT}`, tips: 'Hold racketen foran kroppen, og slå korte slag. Aldri mot hodet.' },
  { id: 'volley-drive', kategori: 'volley', navn: 'Drive mot volley', kort: 'Til 5 poeng i hver rolle',
    steg: ['Makker driver fra grunnlinjen. Du står ved kjøkkenlinjen og volleyer.', 'Volleyen skal lande i de bakerste 2,2&nbsp;m. Merk gjerne med teip.', 'Treffer du sonen, eller driver makker i nettet eller ut, får du poeng. Ellers får makker poeng.', 'Når en av dere har 5 poeng, bytter dere roller og spiller en ny omgang til 5.'],
    vinn: `Du vinner når du tar begge omgangene. ${SAMMEN}`, tips: 'Bruk farten som alt er i ballen. Et kort slag holder for å nå bakerst.' },
  { id: 'volley-reset', kategori: 'volley', navn: 'Reset', kort: 'Førstemann til 10',
    steg: ['Makker driver kontrollert fra rett bak kjøkkenlinjen. Du står midt i banen.', 'Ta farten av ballen, og legg den ned i kjøkkenet.', 'Når du bommer, bytter dere roller. Bommer makker på driven, tar dere den om igjen.', 'Neste gang teller du videre fra der du slapp.'],
    vinn: '1 poeng per reset i kjøkkenet. Førstemann til 10. Når den som startet, har 10, får den andre en siste tur. Har begge 10, tar dere én tur til hver.', tips: 'Avstanden er kort. Driv lavt og kontrollert, aldri mot hodet.' },

  { id: 'grunnslag-rally', kategori: 'grunnslag', navn: 'Dypt rally', kort: 'Flest poeng når admin roper stopp',
    steg: ['Stå ved hver deres grunnlinje, rett overfor hverandre.', 'Sett ballen rolig i gang, og hold den i spill.', 'Ballen må sprette bak kjøkkenlinjen. Spretter den i kjøkkenet, får den andre poenget.', 'Går ballen i nettet eller ut, får også den andre poenget.'],
    vinn: `Flest poeng når admin roper stopp. ${LIKT}`, tips: 'Sikt høyt over nettet. Da lander ballen dypere, og du får bedre tid.' },

  { id: 'singles-kamp', kategori: 'singles', navn: 'Skinny Singles', kort: 'Flest poeng når admin roper stopp',
    steg: ['Bli enige om rett frem eller crosscourt. Bare de lyse halvdelene er i spill.', 'Serve, retur og tredjeball. Serven og returen må sprette.', 'Spill ut poenget. Vanlige regler gjelder.'],
    vinn: 'Du får bare poeng på egen serve. Flest poeng når admin roper stopp. Står det likt, avgjør neste poeng, uansett hvem som server.' },
];

export const drill = id => BANK.find(x => x.id === id);
export const iKategori = kategori => BANK.filter(x => x.kategori === kategori);

/** Øvelsene som er med i treningen. utelatt er dem admin har krysset bort, så nye øvelser er med av seg selv. */
export const medIKveld = (okt, kategori) => iKategori(kategori).filter(x => !(okt?.utelatt ?? []).includes(x.id));
/** Kategoriene i treningen der det er noe å velge mellom. */
export const valgbare = okt => OVELSER.filter(k => okt.ovelser.includes(k.id) && iKategori(k.id).length > 1);

/** Fra det admin har krysset av, til det som lagres. Kategorier som ikke er med, røres ikke. */
export function lagUtelatt(okt, valgte) {
  const kategorier = valgbare(okt), tom = kategorier.find(k => !iKategori(k.id).some(x => valgte.includes(x.id)));
  if (tom) return { feil: `Velg minst én øvelse i ${tom.navn}.` };
  const her = kategorier.flatMap(k => iKategori(k.id)).map(x => x.id);
  return { utelatt: [...(okt.utelatt ?? []).filter(id => !her.includes(id)), ...her.filter(id => !valgte.includes(id))] };
}

/** Hvor øvelsen står i rekken, og hvilken som kommer etter. Er den ikke med i kveld, telles hele kategorien. */
export function plass(id, okt) {
  const x = drill(id), kveld = okt?.ovelser?.includes(x.kategori) ? medIKveld(okt, x.kategori) : [];
  const liste = kveld.includes(x) ? kveld : iKategori(x.kategori), i = liste.indexOf(x);
  return { nr: i + 1, antall: liste.length, neste: liste[i + 1] ?? null };
}
