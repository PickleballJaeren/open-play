// Tegningene på regelsidene til ferdighetstestene: hvem som står hvor, og hvor ballen skal lande.
export const svg = (hoyde, forklaring, inne) => `<svg class="testtegning" viewBox="0 0 350 ${hoyde}" role="img" aria-label="${forklaring}">${inne}</svg>`;
export const strek = (d, farge) => `<path d="${d}" fill="none" stroke="${farge}" stroke-width="2" stroke-dasharray="6 5"/>`;
export const HVIT = '#f1f5f9', BLA = '#7fb0ff', GUL = '#eab308', GRA = '#a8b5c8', MORK = '#06121f';
export const tekst = (x, y, farge, t, anker = 'start') => `<text x="${x}" y="${y}" fill="${farge}" text-anchor="${anker}">${t}</text>`;

/**
 * Halve banen sett ovenfra, med mater øverst og spilleren nederst. sone er [øverst, høyde] på målsonen.
 * deg er der spilleren står, og til er der slaget lander. linjer er tekstene ved siden av.
 */
function halvBane({ forklaring, sone, deg, til, hvor, mating, slag, linjer }) {
  const [y, h] = sone, slutt = deg - 12, bunn = y + h, forklar = deg > 300 ? 262 : 292;
  return svg(deg > 300 ? 378 : 366, forklaring, `<rect x="10" y="26" width="146" height="322" fill="#0f4d2c" stroke="#dcfce7" stroke-width="2"/>
    <rect x="83" y="26" width="73" height="322" fill="#050f1f" opacity=".45"/><rect x="11" y="${y}" width="72" height="${h}" fill="${GUL}"/>
    <path d="M10 136H156M10 238H156M83 26V136M83 238V348" stroke="#dcfce7" stroke-width="2" fill="none"/><path d="M4 187H162" stroke="${HVIT}" stroke-width="4"/>
    ${y > 34 ? strek(`M34 34V${y}`, HVIT) : ''}${strek(`M34 ${Math.max(34, y)}V${bunn}`, MORK)}${strek(`M34 ${bunn + 2}V${slutt - 8}`, HVIT)}<path d="M29 ${slutt - 14}l5 10 5-10z" fill="${HVIT}"/>
    <path d="M60 ${slutt - 2}V${til + 6}" stroke="${BLA}" stroke-width="3"/><path d="M54 ${til + 9}l6-12 6 12z" fill="${BLA}"/>
    <circle cx="46" cy="14" r="11" fill="${HVIT}"/>${tekst(46, 19, MORK, 'M', 'middle')}<circle cx="46" cy="${deg}" r="12" fill="${BLA}"/>${tekst(46, deg + 5, MORK, 'D', 'middle')}
    ${tekst(176, 19, HVIT, 'M: mater, ved grunnlinjen')}${linjer}${tekst(176, deg + 5, BLA, `D: deg, ved ${hvor}`)}
    ${strek(`M176 ${forklar}H204`, HVIT)}${tekst(214, forklar + 5, HVIT, mating)}<path d="M176 ${forklar + 26}H204" stroke="${BLA}" stroke-width="3"/>${tekst(214, forklar + 31, BLA, slag)}`);
}
const bakerst = { sone: [27, 53], til: 58, linjer: `${tekst(176, 50, GUL, 'Målsonen, 2,2 m')}${tekst(176, 69, GRA, 'Merkes med teip')}${tekst(176, 192, GRA, 'Nett')}` };

function kryss() {
  const punkt = (x, y, farge) => `<circle cx="${x}" cy="${y}" r="12" fill="${farge}"/>`;
  return svg(284, 'To par på samme bane dinker diagonalt i kryss. Du og makkeren er det ene paret, naboparet det andre.', `<rect x="53" y="54" width="244" height="172" fill="#0f4d2c" stroke="#dcfce7" stroke-width="2"/>
    <path d="M175 54V30M175 226V250" stroke="#dcfce7" stroke-width="2"/><path d="M43 140H307" stroke="${HVIT}" stroke-width="4"/>
    <path d="M114 226L236 54" stroke="${BLA}" stroke-width="4"/><path d="M236 226L114 54" stroke="${GUL}" stroke-width="3" stroke-dasharray="7 6"/>
    ${punkt(114, 238, BLA)}${punkt(236, 42, BLA)}${punkt(236, 238, GUL)}${punkt(114, 42, GUL)}
    ${tekst(114, 272, BLA, 'Du', 'middle')}${tekst(236, 20, BLA, 'Makker', 'middle')}${tekst(236, 272, GUL, 'Naboparet', 'middle')}${tekst(114, 20, GUL, 'Naboparet', 'middle')}
    ${tekst(62, 102, '#dcfce7', 'Kjøkken')}${tekst(288, 190, '#dcfce7', 'Kjøkken', 'end')}`);
}

export const tegninger = {
  drop: () => halvBane({
    forklaring: 'Mater server fra grunnlinjen. Du står ved din grunnlinje, og droppen skal lande i kjøkkenet hos mater.', sone: [137, 50], deg: 363, til: 164, hvor: 'grunnlinjen', mating: 'Serv (= returen)', slag: 'Droppen din',
    linjer: `${tekst(176, 156, GUL, 'Målsonen, kjøkkenet')}${tekst(176, 175, GRA, 'Linjen teller som inne')}${tekst(176, 200, GRA, 'Nett')}`,
  }),
  crosscourt: kryss,
  block: () => halvBane({ ...bakerst, forklaring: 'Mater driver fra grunnlinjen. Du står ved kjøkkenlinjen, og blokken skal lande i de bakerste 2,2 meterne hos mater.', deg: 252, hvor: 'kjøkkenlinjen', mating: 'Drive fra mater', slag: 'Blokken din' }),
  grunnslag: () => halvBane({ ...bakerst, forklaring: 'Mater og du står ved hver deres grunnlinje. Slagene dine skal lande i de bakerste 2,2 meterne hos mater.', deg: 363, hvor: 'grunnlinjen', mating: 'Ballen fra mater', slag: 'Slaget ditt' }),
};
