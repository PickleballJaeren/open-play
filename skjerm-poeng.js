// Føre eller rette en kamp, i Sosial Americano og Nivåspill. Adressen er #poeng/sone-runde-nøkkel.
// Kampen lagres idet poengene er valgt. I best av 3 er det flere tall å fylle inn, så der er det en egen knapp.
import { topp, toast, lagre, apnetFra } from './ui.js';
import { tilstand } from './tilstand.js';
import { hentMeg } from './lager.js';
import { data } from './data.js';
import { NAVN, runderI } from './neste-runde.js';
import { nokkel, forKamp, kampsum, kampnr, vinnerpoeng, best3, resultattekst, kanStoppes, fylt } from './runde.js';
import { lag } from './skjerm-bane.js';
import { husk } from './skjerm-kamper.js';

let utkast = null;
const annet = l => (l === 'a' ? 'b' : 'a');
const erMin = k => [...k.a, ...k.b, k.hviler].includes(hentMeg());

const apnet = apnetFra(/^#poeng\b/, /^#(hjem|dag|kamper|styr|bane|stilling|nivabane|nivaresultat)\b/, null);
/** Dit spilleren eller admin kom fra. Er siden lastet på nytt, vet vi det ikke, og da er det banen eller listen over kampene. */
function tilbake(sone, k) {
  if (apnet()) return apnet();
  if (erMin(k)) return sone === 'niva' ? '#nivabane' : '#bane';
  return tilstand.admin ? `#styr/${sone}` : sone === 'niva' ? '#nivaresultat' : '#stilling';
}

export function poeng(id, ny) {
  const side = tekst => `${topp('Før poeng', '')}<p>${tekst}</p><a class="knapp" href="#hjem">Til forsiden</a>`;
  const { okt, runder, spillere, admin } = tilstand;
  if (okt === undefined || (okt && !(runder && spillere))) return `${topp('Før poeng', '')}<p class="laster">Henter …</p>`;
  const [sone, nr, ...rest] = (id ?? '').split('-');
  const r = runderI(sone).find(x => x.nr === Number(nr)), k = r?.kamper.find(x => nokkel(x) === rest.join('-'));
  if (!k || !okt?.[sone]) return side('Fant ikke kampen.');
  if (okt[sone].status !== 'spiller' && (sone === 'niva' || !admin)) {
    return side(sone === 'niva' ? 'Nivåspill er avsluttet og ratingen er lagret. Admin må åpne det igjen under Styr treningen for å rette noe.' : `${NAVN.sosial} er avsluttet. Snakk med admin hvis noe må rettes.`);
  }
  if (ny) husk(id);
  if (ny || utkast?.id !== id) {
    const forrige = r.resultat[nokkel(k)], sum = kampsum(r, k);
    // Ditt eget lag står alltid til venstre.
    const venstre = k.b.includes(hentMeg()) ? 'b' : 'a';
    utkast = {
      id, sone, runde: r.id, kamp: k, sum, forrige, venstre, lag: venstre,
      a: forrige && !forrige.strok && forrige.a + forrige.b === sum ? forrige.a : null,
      games: [0, 1, 2].map(i => forrige?.games?.[i] ?? null), game: 0, lagrer: false,
      // Americano: b føres for seg når kampen ble stoppet på siste ball. stoppet er null til spilleren har valgt.
      b: null, stoppet: null,
    };
  }
  // Er nok baner ferdige, stopper resten etter ballvekslingen. Da føres stillingen slik den er.
  const f = utkast.forrige, delvis = !!f && !f.strok && f.a + f.b < utkast.sum;
  const kan = kanStoppes(r) && (delvis || !(okt.sosial?.siste && r === runderI('sosial').at(-1)));
  if (delvis && kan && utkast.a === null && utkast.stoppet === null) Object.assign(utkast, { stoppet: true, a: f.a, b: f.b });
  utkast.kan = kan;
  if (utkast.kan && utkast.stoppet === null && !f && !utkast.lagrer) utkast.stoppet = true;
  const under = `Bane ${k.bane}, runde ${r.nr}${k.nr ? `, kamp ${kampnr(r, k)} av ${r.kamper.filter(x => x.bane === k.bane).length}` : ''}`;
  return `<div class="stabel ${sone}farge">${topp(utkast.forrige ? 'Rett poeng' : r.format === 'best3' ? 'Best av 3' : 'Før poeng', under, tilbake(sone, k))}
    ${r.format === 'best3' ? tre(k) : `${utkast.kan ? stoppvalg() : ''}${utkast.kan && utkast.stoppet ? stoppet(r, k) : enkel(k)}`}</div>`;
}

function enkel(k) {
  const { a, lag: valgt, venstre, sum, lagrer, forrige } = utkast, verdi = l => (a === null ? null : l === 'a' ? a : sum - a);
  const boks = l => `<button class="lagboks" data-gjor="velgLag" data-id="${l}" aria-pressed="${l === valgt}"><span>${lag(k[l])}</span><b>${verdi(l) ?? '–'}</b></button>`;
  return `<div class="tolag">${boks(venstre)}${boks(annet(venstre))}</div>
  <h3>Velg poengene til ${lag(k[valgt])}</h3>
  <div class="tallknapper">${Array.from({ length: sum + 1 }, (_, n) => `<button data-gjor="velgPoeng" data-id="${n}" aria-pressed="${verdi(valgt) === n}" ${lagrer ? 'disabled' : ''}>${n}</button>`).join('')}</div>
  <p class="midt" aria-live="polite">${lagrer ? 'Lagrer …' : forrige ? 'Velg et nytt tall for å rette. Det lagres med en gang.' : 'Kampen lagres når du trykker på et tall.'}</p>
  <p class="dempet liten">Det andre laget fylles ut selv, for summen er alltid ${sum}. Trykk på et lag for å føre for det.</p>`;
}

// ---------- Stoppet på siste ball ----------
const stoppvalg = () => `<div class="velger to undervalgt" role="group" aria-label="Hvordan endte kampen?">${[['1', 'Stoppet på siste ball'], ['0', 'Spilt ferdig']].map(([v, t]) => `<button data-gjor="velgStoppet" data-id="${v}" aria-pressed="${!!utkast.stoppet === (v === '1')}">${t}</button>`).join('')}</div>`;
function stoppet(r, k) {
  const { lag: valgt, venstre, sum, lagrer } = utkast, annen = utkast[annet(valgt)], klar = utkast.a !== null && utkast.b !== null, h = annet(venstre);
  const boks = l => `<button class="lagboks" data-gjor="velgLag" data-id="${l}" aria-pressed="${l === valgt}"><span>${lag(k[l])}</span><b>${utkast[l] ?? '–'}</b></button>`;
  const t = klar && fylt({ ...r, resultat: { [nokkel(k)]: { a: utkast.a, b: utkast.b } } }, k);
  return `<div class="tolag">${boks(venstre)}${boks(h)}</div>
  <h3>Poengene til ${lag(k[valgt])} nå</h3>
  <div class="tallknapper">${Array.from({ length: sum + 1 }, (_, n) => `<button data-gjor="velgStilling" data-id="${n}" aria-pressed="${utkast[valgt] === n}" ${lagrer || n + (annen ?? 0) > sum ? 'disabled' : ''}>${n}</button>`).join('')}</div>
  <button class="knapp hoved" data-gjor="lagrePoeng" ${klar && !lagrer ? '' : 'disabled'}>${klar ? `Lagre ${utkast[venstre]}–${utkast[h]}` : 'Lagre'}</button>
  <p class="midt" aria-live="polite">${klar && (t.a !== utkast.a || t.b !== utkast.b) ? `Teller som ${t[venstre]}–${t[h]}. Poengene som ikke ble spilt, deles likt.` : 'Før stillingen slik den er. Appen deler resten av poengene likt mellom lagene.'}</p>`;
}

// ---------- Best av 3 ----------
const vant = g => (g.a > g.b ? 'a' : 'b');
/** Tredje game spilles bare når det står 1–1. */
const avgjort = g => Boolean(g[0] && g[1] && vant(g[0]) === vant(g[1]));

function tre(k) {
  const { games, game, lag: valgt, venstre } = utkast, naa = games[game], vinner = naa ? vant(naa) : valgt, taper = annet(vinner);
  const antall = l => games.filter(g => g && vant(g) === l).length, h = annet(venstre);
  const boks = l => `<button class="lagboks" data-gjor="velgVinner" data-id="${l}" aria-pressed="${l === vinner}"><span>${lag(k[l])}</span><b>${antall(l)}</b><small>game vunnet</small></button>`;
  const ferdig = best3(games);
  return `<div class="tolag">${boks(venstre)}${boks(h)}</div>
  <div class="velger" role="group" aria-label="Game">${games.map((g, i) => {
    const ute = i === 2 && avgjort(games);
    return `<button data-gjor="velgGame" data-id="${i}" aria-pressed="${i === game}" ${ute || (i && !games[i - 1]) ? 'disabled' : ''}><b>${g ? `${g[venstre]}–${g[h]}` : '–'}</b>${ute ? 'Ikke spilt' : `Game ${i + 1}`}</button>`;
  }).join('')}</div>
  <h3>Game ${game + 1}: ${lag(k[vinner])} vant. Hvor mange poeng fikk ${lag(k[taper])}?</h3>
  <div class="tallknapper">${Array.from({ length: 15 }, (_, n) => `<button data-gjor="velgTaper" data-id="${n}" aria-pressed="${naa?.[taper] === n}">${n}</button>`).join('')}</div>
  <p class="dempet liten">Trykk på laget som vant. Vinnerens poeng fylles ut selv: game til 11, vinn med 2, og ved 14–14 vinner neste poeng.</p>
  <button class="knapp hoved" data-gjor="lagrePoeng" ${ferdig ? '' : 'disabled'}>Lagre</button>
  ${ferdig ? '' : '<p class="dempet liten midt">Kan lagres når ett lag har vunnet to game.</p>'}`;
}
const settGame = (vinner, taperpoeng) => {
  const g = [...utkast.games];
  g[utkast.game] = { [vinner]: vinnerpoeng(taperpoeng), [annet(vinner)]: taperpoeng };
  if (avgjort(g)) g[2] = null;
  utkast.games = g;
};

async function lagreKampen(el) {
  const { id, sone, runde, kamp, forrige, a, sum, games } = utkast, b = utkast.kan && utkast.stoppet ? utkast.b : sum - a;
  if (!await lagre(el, () => data.endreRunde(tilstand.okt.id, runde, r => forKamp(r, kamp, { a, b, games }, forrige)))) return false;
  toast(`${resultattekst(games.some(Boolean) ? best3(games) : { a, b })} er lagret`);
  husk(id, true);
  // Har han alt gått videre til en annen side, skal han ikke flyttes tilbake.
  if (location.hash.startsWith('#poeng')) location.hash = tilbake(sone, kamp);
  return true;
}

export const poengValg = {
  velgLag: el => { utkast.lag = el.dataset.id; tilstand.tegn(); },
  velgStoppet: el => { Object.assign(utkast, { stoppet: el.dataset.id === '1', a: null, b: null, lag: utkast.venstre }); tilstand.tegn(); },
  velgStilling: el => {
    utkast[utkast.lag] = Number(el.dataset.id);
    if (utkast[annet(utkast.lag)] === null) utkast.lag = annet(utkast.lag);
    tilstand.tegn();
  },
  velgPoeng: async el => {
    if (utkast.lagrer) return;
    const u = utkast, n = Number(el.dataset.id), foer = u.a;
    Object.assign(u, { a: u.lag === 'a' ? n : u.sum - n, lagrer: true });
    tilstand.tegn();
    // Gikk det ikke, står det gamle tallet igjen, så ingen tror at det nye er lagret.
    if (!await lagreKampen(el)) u.a = foer;
    u.lagrer = false;
    if (utkast === u && location.hash.startsWith('#poeng')) tilstand.tegn();
  },
  velgGame: el => { utkast.game = Number(el.dataset.id); tilstand.tegn(); },
  velgVinner: el => {
    const l = el.dataset.id, g = utkast.games[utkast.game];
    utkast.lag = l;
    if (g && vant(g) !== l) settGame(l, Math.min(g.a, g.b));
    tilstand.tegn();
  },
  velgTaper: el => {
    const g = utkast.games[utkast.game];
    settGame(g ? vant(g) : utkast.lag, Number(el.dataset.id));
    const neste = utkast.games.findIndex((x, i) => !x && !(i === 2 && avgjort(utkast.games)));
    if (neste >= 0) utkast.game = neste;
    tilstand.tegn();
  },
  lagrePoeng: el => lagreKampen(el),
};
