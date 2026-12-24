// Tegningene i øvelsesbanken: halve banen sett ovenfra, med makker øverst og deg nederst.
import { svg, strek, tekst, tegninger, HVIT, BLA, GUL, GRA, MORK } from './testtegning.js';

const LILLA = '#a78bfa';
const KJOKKEN = [137, 49], KJOKKEN_BEGGE = [137, 100], BAKERST = [27, 53];
const NETTLINJE = 187;
const hode = (x, y, ned, farge) => `<path d="${ned ? `M${x - 5} ${y - 9}l5 10 5-10z` : `M${x - 6} ${y + 10}l6-12 6 12z`}" fill="${farge}"/>`;
const punkt = (x, y, farge, t) => `<circle cx="${x}" cy="${y}" r="12" fill="${farge}"/>${tekst(x, y + 5, MORK, t, 'middle')}`;
const rett = (x, fra, til, farge) => `<path d="M${x} ${fra}V${til + 6}" stroke="${farge}" stroke-width="3"/>${hode(x, til, false, farge)}`;

/** Ballen fra makker, stiplet. Den er mørk der den går over en målsone, ellers hvit. */
function fraMakker(fra, til, soner) {
  const kutt = [fra, ...soner.flatMap(([y, h]) => [y, y + h]).filter(y => y > fra && y < til), til].sort((a, b) => a - b);
  const deler = kutt.slice(1).map((slutt, i) => {
    const midt = (kutt[i] + slutt) / 2;
    return strek(`M34 ${kutt[i]}V${slutt}`, soner.some(([y, h]) => midt > y && midt < y + h) ? MORK : HVIT);
  });
  return deler.join('') + hode(34, til, true, soner.some(([y, h]) => til > y && til <= y + h) ? MORK : HVIT);
}

/**
 * m og d er [y, tekst] for makker og deg. soner er målsonene, og sonetekst står ved den første.
 * mating og slag forklarer strekene. ekstra er et slag til, med egen farge: { til, tekst, begge }.
 */
function halv({ forklaring, m, d, soner = [], sonetekst, mating, slag, til, ned, ekstra, inne = '' }) {
  const lang = d[0] > 340, rader = [[strek('M176 0H204', HVIT), HVIT, mating], [`<path d="M176 0H204" stroke="${BLA}" stroke-width="3"/>`, BLA, slag], ...(ekstra ? [[`<path d="M176 0H204" stroke="${LILLA}" stroke-width="3"/>`, LILLA, ekstra.tekst]] : [])];
  const topp = m[0] < 40 ? 282 : 38, bunn = lang ? 378 : 358;
  const sone = soner[0], soneY = sone && (sone[0] < 100 ? sone[0] + 26 : 164);
  return svg(bunn, forklaring, `<rect x="10" y="26" width="146" height="322" fill="#0f4d2c" stroke="#dcfce7" stroke-width="2"/><rect x="83" y="26" width="73" height="322" fill="#050f1f" opacity=".45"/>
    ${soner.map(([y, h]) => `<rect x="11" y="${y}" width="72" height="${h}" fill="${GUL}"/>`).join('')}
    <path d="M10 136H156M10 238H156M83 26V136M83 238V348" stroke="#dcfce7" stroke-width="2" fill="none"/><path d="M4 ${NETTLINJE}H162" stroke="${HVIT}" stroke-width="4"/>
    ${fraMakker(m[0] + 14, ned ?? d[0] - 18, soner)}${rett(60, d[0] - 14, til, BLA)}${ekstra ? rett(74, d[0] - 4, ekstra.til, LILLA) + (ekstra.begge ? hode(74, d[0] - 4, true, LILLA) : '') : ''}${inne}
    ${punkt(46, m[0], HVIT, 'M')}${punkt(46, d[0], BLA, 'D')}
    ${tekst(176, m[0] + 5, HVIT, m[1])}${tekst(176, d[0] + 5, BLA, d[1])}${sone ? tekst(176, soneY, GUL, sonetekst) : ''}${tekst(176, 192, GRA, 'Nett')}
    ${rader.map(([linje, farge, t], i) => `<g transform="translate(0 ${topp + i * 25})">${linje}</g>${tekst(214, topp + 5 + i * 25, farge, t)}`).join('')}`);
}

const VED_NETT = 120, DEG_NETT = 254, DEG_BAK = 362, MAKKER_BAK = 14;
const mater = [VED_NETT, 'M: mater, ved kjøkkenet'], makker = [VED_NETT, 'M: makker, ved kjøkkenet'];
const bak = [DEG_BAK, 'D: deg, ved grunnlinjen'], nett = [DEG_NETT, 'D: deg, ved kjøkkenet'];
const drop = { m: mater, d: bak, soner: [KJOKKEN], sonetekst: 'Målsonen, kjøkkenet', mating: 'Ballen fra mater', slag: 'Droppen din', til: 162 };
const dink = { m: makker, d: nett, soner: [KJOKKEN_BEGGE], sonetekst: 'Dinkene skal lande her', mating: 'Makkers dink', slag: 'Dinken din', til: 162, ned: 214 };

function trapp() {
  const steg = [276, 296, 316, 336].map(y => `<circle cx="46" cy="${y}" r="6" fill="none" stroke="${BLA}" stroke-width="2"/>`).join('');
  return `${steg}<path d="M68 276V336" stroke="${HVIT}" stroke-width="2"/>${hode(68, 274, false, HVIT)}${hode(68, 340, true, HVIT)}${tekst(176, 304, HVIT, 'Ett steg for hver')}${tekst(176, 323, HVIT, 'drop som sitter')}`;
}

function skinny() {
  const bane = (x, kryss) => `<rect x="${x}" y="20" width="120" height="264" fill="#0f4d2c" stroke="#dcfce7" stroke-width="2"/><rect x="${x + 60}" y="20" width="60" height="132" fill="#050f1f" opacity=".6"/><rect x="${kryss ? x : x + 60}" y="152" width="60" height="132" fill="#050f1f" opacity=".6"/>
    <path d="M${x} 110H${x + 120}M${x} 194H${x + 120}M${x + 60} 20V110M${x + 60} 194V284" stroke="#dcfce7" stroke-width="2" fill="none"/><path d="M${x - 6} 152H${x + 126}" stroke="${HVIT}" stroke-width="4"/>
    <path d="M${x + (kryss ? 90 : 30)} 284L${x + 30} 20" stroke="${BLA}" stroke-width="3"/>${punkt(x + 30, 14, HVIT, 'M')}${punkt(x + (kryss ? 90 : 30), 290, BLA, 'D')}`;
  return svg(338, 'To måter å spille Skinny Singles på: rett frem på samme halvdel, eller diagonalt.', `${bane(20, false)}${bane(210, true)}${tekst(80, 328, HVIT, 'Rett frem', 'middle')}${tekst(270, 328, HVIT, 'Crosscourt', 'middle')}`);
}

export const ovelsestegninger = {
  'drop-grunnlinje': () => halv({ ...drop, forklaring: 'Mater står ved kjøkkenlinjen. Du står ved grunnlinjen, og droppen skal lande i kjøkkenet hos mater.' }),
  'drop-trappen': () => halv({ ...drop, d: [DEG_NETT, 'D: du starter her'], ned: 232, inne: trapp(), forklaring: 'Mater står ved kjøkkenlinjen. Du starter ved kjøkkenet og går ett steg bakover for hver drop som sitter, til grunnlinjen og fremover igjen.' }),
  'drop-drive': () => halv({ ...drop, ekstra: { til: 124, tekst: 'Driven din' }, forklaring: 'Mater står ved kjøkkenlinjen. Du står ved grunnlinjen, og slår annenhver gang en drive og en drop i kjøkkenet.' }),
  'drop-duell': () => halv({ ...drop, slag: 'Første slag: drop', forklaring: 'Mater står ved kjøkkenlinjen og du ved grunnlinjen. Det første slaget ditt er en drop i kjøkkenet, og så spiller dere ut poenget.' }),
  'dink-rett': () => halv({ ...dink, forklaring: 'Dere står rett overfor hverandre ved kjøkkenlinjen, og alle dinkene skal lande i kjøkkenet.' }),
  'dink-kryss': tegninger.crosscourt,
  'dink-speedup': () => halv({ ...dink, ekstra: { til: 124, tekst: 'Speed up, begge', begge: true }, forklaring: 'Dere dinker rett frem ved kjøkkenlinjen. Begge kan slå en speed up, og den andre må resette ned i kjøkkenet.' }),
  'dink-fri': () => halv({ ...dink, ekstra: { til: 124, tekst: 'Speed up, begge', begge: true }, forklaring: 'Dere dinker rett frem ved kjøkkenlinjen. Begge kan slå en speed up, og den andre kan slå hardt tilbake.' }),
  'volley-rally': () => halv({ m: makker, d: nett, mating: 'Makkers volley', slag: 'Volleyen din', til: 136, forklaring: 'Dere står rett overfor hverandre ved kjøkkenlinjen og volleyer frem og tilbake.' }),
  'volley-drive': () => halv({ m: [MAKKER_BAK, 'M: makker, grunnlinjen'], d: nett, soner: [BAKERST], sonetekst: 'Målsonen, 2,2 m', mating: 'Drive fra makker', slag: 'Volleyen din', til: 58, forklaring: 'Makker driver fra grunnlinjen. Du står ved kjøkkenlinjen, og volleyen skal lande i de bakerste 2,2 meterne hos makker.' }),
  'volley-reset': () => halv({ m: [VED_NETT, 'M: makker, driver'], d: [296, 'D: deg, midt i banen'], soner: [KJOKKEN], sonetekst: 'Målsonen, kjøkkenet', mating: 'Kontrollert drive', slag: 'Reseten din', til: 162, forklaring: 'Makker driver fra rett bak kjøkkenlinjen. Du står midt i banen, og reseten skal lande i kjøkkenet hos makker.' }),
  'grunnslag-rally': () => halv({ m: [MAKKER_BAK, 'M: makker, grunnlinjen'], d: bak, soner: [[27, 109], [239, 108]], sonetekst: 'Ballen skal sprette her', mating: 'Makkers slag', slag: 'Slaget ditt', til: 58, ned: 322, forklaring: 'Dere står ved hver deres grunnlinje. Ballen skal sprette bak kjøkkenlinjen på begge sider.' }),
  'singles-kamp': skinny,
};
