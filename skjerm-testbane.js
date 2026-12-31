// Ferdighetstest som aktivitet: banen din og testene i dag, og admins oppsett, ombytting og avslutning.
// Selve testene tas på de vanlige sidene i skjerm-tester.js.
import { esc, topp, toast, dialog, ikon, lagre, brukerfeil, feiltekst } from './ui.js';
import { tilstand } from './tilstand.js';
import { hentMeg } from './lager.js';
import { data } from './data.js';
import { banetekst, datotekst } from './pamelding.js';
import { laasBaner, numreI } from './autobaner.js';
import { navn, og } from './skjerm-pamelding.js';
import { rating, krevAlene } from './neste-runde.js';
import { TESTER, vis, pluss, testkrav, testplan, sorterTester, omregnet, nivatekst } from './tester.js';
import { settOppTest, endretTest, oppdaterTest, byttTest, halvdel, banenr, tatt, erFerdigMed, foreslaRekke } from './testbane.js';
import { minOversikt } from './skjerm-tester.js';

const pameldte = () => tilstand.pameldte.filter(p => p.sone === 'test');
const baner = () => numreI(tilstand.okt).test;
const fornavn = id => navn(id).split(' ')[0];
const navneliste = ider => esc(og(ider.map(navn)));
const stor = t => t[0].toUpperCase() + t.slice(1);
const gruppen = id => tilstand.okt?.test?.grupper?.find(g => g.spillere.includes(id));

/** Tar spilleren testene på en bane nå? */
export const paTestbane = id => tilstand.okt?.test?.status === 'spiller' && !!gruppen(id);
/** Feltet som knytter et resultat til kvelden, når testen er en av dem vi tar nå. */
export const testokt = (id, t) => (paTestbane(id) && tilstand.okt.tester.includes(t) ? { okt: tilstand.okt.id } : {});

// ---------- Hvem som er ferdige ----------
// Følges bare mens en av disse sidene er åpen. Spillerne følger gruppen sin, og admin følger alle.
let folger = null, av = null, resultater = null, feil = null;
export function folgTester(skjerm, id) {
  const { okt, admin } = tilstand, g = gruppen(hentMeg());
  const ider = skjerm === 'testbane' ? g && [...g.spillere].sort() : null;
  const vil = okt?.test?.status === 'spiller' && (ider || (skjerm === 'styr' && admin && (!id || id === 'test'))) ? `${okt.id}/${ider ?? ''}` : null;
  if (vil === folger) return;
  av?.();
  folger = vil; av = null; resultater = null; feil = null;
  if (!vil) return;
  let straks = true;
  av = data.lyttTester(okt.id, ider, liste => { if (folger !== vil) return; resultater = liste.map(omregnet); if (!straks) tilstand.tegn(); }, e => { feil = feiltekst(e); tilstand.tegn(); });
  straks = false;
}

// ---------- Når de tok testene sist ----------
// Hentes én gang for dem på banen, og bare når de velger tester selv. Svikter det, foreslår appen i vanlig rekkefølge.
let sist = { nokkel: null, datoer: null };
async function hentSist(nokkel, ider) {
  const denne = sist = { nokkel, datoer: null };
  let liste = [];
  try { liste = await data.hentTesterFor(ider); } catch { /* uten datoer */ }
  denne.datoer = new Map(sorterTester(liste.filter(x => x.okt !== tilstand.okt?.id)).map(x => [`${x.spiller}/${x.test}`, x.dato]));
  if (sist === denne) tilstand.tegn();
}
const kortdato = d => datotekst(d).split(' ').slice(1).join(' ');
/** 'Ny for deg, Ola 10. desember' */
function sistTatt(t, ider, meg, iDag) {
  const dato = id => sist.datoer.get(`${id}/${t}`), andre = ider.filter(id => id !== meg), idag = andre.filter(id => iDag(id, t));
  if (idag.length) return `${og(idag.map(fornavn))} har tatt den i dag`;
  const d = ider.map(dato);
  if (d.every(x => !x)) return 'Ingen av dere har tatt den';
  if (d.every(x => x === d[0])) return `Dere tok den ${kortdato(d[0])}`;
  return [dato(meg) ? `Du ${kortdato(dato(meg))}` : 'Ny for deg', ...andre.map(id => (dato(id) ? `${fornavn(id)} ${kortdato(dato(id))}` : `ny for ${fornavn(id)}`))].join(', ');
}

function venter(tittel) {
  const { okt, pameldte: p, spillere } = tilstand;
  if (okt === undefined || (okt && !(p && spillere))) return `${topp(tittel, '')}<p class="laster">Henter …</p>`;
  return okt?.test ? null : `${topp(tittel, '')}<p>Ferdighetstest har ikke startet.</p><a class="knapp" href="#hjem">Til forsiden</a>`;
}
const linje = g => `Bane ${banenr(g.bane)}, ${halvdel(g.bane)}`;
const baneliste = grupper => `<ul class="liste">${grupper.map(g => `<li class="valg to"><strong>${linje(g)}</strong><span>${navneliste(g.spillere)}</span></li>`).join('')}</ul>`;

// ---------- Spilleren ----------
export function testbane() {
  const nei = venter('Ferdighetstest');
  if (nei) return nei;
  const { okt, admin } = tilstand, meg = hentMeg(), g = gruppen(meg), tester = TESTER.filter(t => okt.tester.includes(t.id));
  const styr = admin ? '<a class="knapp" href="#styr/test">Styr Ferdighetstest</a>' : '';
  if (okt.test.status === 'ferdig') {
    return `${topp('Ferdighetstest', 'Avsluttet')}<p class="kort">Takk for i dag! Resultatene ligger i Min utvikling.</p>
    <div class="bunn">${admin ? '<a class="knapp" href="#styr">Styr treningen</a>' : ''}<a class="knapp hoved" href="#profiltester">Til min utvikling</a></div>`;
  }
  if (!g) {
    return `${topp('Ferdighetstest', testplan(okt))}${pameldte().some(p => p.id === meg) ? '<p class="kort">Du er påmeldt, men har ikke fått bane ennå. Snakk med admin.</p>' : ''}
    ${baneliste(okt.test.grupper)}<div class="bunn">${styr}</div>`;
  }
  const andre = g.spillere.filter(id => id !== meg), hode = topp(`Bane ${banenr(g.bane)}`, `${stor(halvdel(g.bane))}, sammen med ${og(andre.map(navn))}`);
  if (feil) return `${hode}<p class="varsel">${esc(feil)}</p>`;
  if (!resultater) return `${hode}<p class="laster">Henter …</p>`;
  const mine = tatt(resultater, meg, okt.tester), igjen = tester.filter(t => !mine[t.id]);
  const krav = testkrav(okt), velger = krav < tester.length, antall = tester.length - igjen.length;
  if (antall >= krav) return ferdig(tester, mine, andre, styr);
  const nokkel = `${okt.id}/${[...g.spillere].sort()}`;
  if (velger && sist.nokkel !== nokkel) hentSist(nokkel, g.spillere);
  if (velger && !sist.datoer) return `${hode}<p class="laster">Henter …</p>`;
  const side = h => {
    const x = okt.test.grupper.find(y => y.bane === `${banenr(g.bane)}${h}`);
    return `<div class="${x === g ? 'min' : ''}"><strong>${x === g ? `Du og ${esc(og(andre.map(fornavn)))}` : x ? esc(og(x.spillere.map(fornavn))) : 'Ledig'}</strong><span class="liten">${halvdel(h)}</span></div>`;
  };
  const lagret = t => `<div class="kort rad"><div class="vokser"><strong>${t.navn}</strong><br><span class="framgang liten">Lagret</span></div><span class="tall">${vis(mine[t.id].verdi)}</span></div>`;
  const rad = (t, under, foran) => `<a class="kort rad ${foran ? 'neste' : ''}" href="#testregler/${t.id}"><div class="vokser"><strong>${t.navn}</strong><br><span class="dempet liten">${esc(under)}</span></div>${ikon('videre')}</a>`;
  const iDag = (id, t) => !!tatt(resultater, id, okt.tester)[t];
  const rekke = velger ? foreslaRekke(igjen.map(t => t.id), g.spillere, meg, iDag, (id, t) => sist.datoer.get(`${id}/${t}`) ?? null).map(id => tester.find(t => t.id === id)) : igjen, neste = rekke[0];
  const valgene = () => {
    const n = krav - antall, del = (liste, foran) => liste.map(t => rad(t, sistTatt(t.id, g.spillere, meg, iDag), foran)).join('');
    return `<section class="plakat test rad velgtest"><div class="vokser"><strong>${antall ? `Velg ${['', 'én', 'to', 'tre'][n]} til` : `Velg ${['', 'én test', 'to tester', 'tre tester'][n]}`}</strong><br>Bli enige med ${g.spillere.length > 2 ? 'de andre' : 'makkeren din'}</div><b>${antall} av ${krav}</b></section>
    ${antall ? `<div class="testrader">${tester.filter(t => mine[t.id]).map(lagret).join('')}</div>` : ''}
    <div class="testrader"><h3>Foreslått for dere</h3>${del(rekke.slice(0, n), true)}</div>
    ${rekke.length > n ? `<div class="testrader"><h3>Eller velg ${rekke.length - n === 1 ? 'denne' : 'en av disse'}</h3>${del(rekke.slice(n), false)}</div>` : ''}`;
  };
  return `${hode}
  <div class="halvdeler">${side('A')}${side('B')}</div>
  ${g.spillere.length > 2 ? `<p class="kort">Dere er ${g.spillere.length} på denne halvdelen, og bytter på.</p>` : ''}
  ${velger ? valgene() : `<div class="testrader"><h3>Testene i dag</h3>${tester.map(t => (mine[t.id] ? lagret(t) : rad(t, 'Ikke tatt ennå', t === neste))).join('')}</div>`}
  <p class="dempet liten">Dere fører hver deres resultat på hver sin telefon. I Crosscourt Dink teller begge samtidig, i de andre bytter dere på å mate.${velger ? '' : ' Ta testene i den rekkefølgen dere vil.'}</p>
  <div class="bunn">${styr}<a class="knapp hoved" href="#testregler/${neste.id}">Start ${neste.navn}</a></div>`;
}

function ferdig(tester, mine, andre, styr) {
  const { okt } = tilstand, krav = testkrav(okt), tatte = tester.filter(t => mine[t.id]), flere = tester.filter(t => !mine[t.id]);
  const venter_ = andre.map(id => [id, krav - Object.keys(tatt(resultater, id, okt.tester)).length]).filter(([, n]) => n > 0);
  return `${topp('Ferdighetstest', linje(gruppen(hentMeg())))}
  <section class="plakat test"><div class="plakattittel">Du er ferdig</div><strong>${flere.length ? `${tatte.length} ${tatte.length === 1 ? 'test' : 'tester'}` : tester.length === 1 ? 'Testen' : tester.length === 2 ? 'Begge testene' : 'Alle testene'} er lagret</strong></section>
  ${tatte.map(t => {
    const r = mine[t.id], forrige = minOversikt(t.id)?.forrige;
    return `<section class="kort"><div class="rad"><h3 class="testnavn vokser">${t.navn}</h3><strong class="testtall">${vis(r.verdi)}</strong></div>${nivatekst(r) ? `<p class="liten dempet">${nivatekst(r)}</p>` : ''}${forrige ? `<p class="liten ${r.verdi > forrige.verdi ? 'framgang' : 'dempet'}">${pluss(r.verdi - forrige.verdi)} siden sist</p>` : ''}</section>`;
  }).join('')}
  ${venter_.length ? `<section class="kort"><strong>${esc(og(venter_.map(([id, n]) => `${fornavn(id)} har ${n === 1 ? 'én test' : `${n} tester`} igjen`)))}</strong><p>Bli med til alle er ferdige, så dere har noen å slå med.</p></section>` : ''}
  ${flere.length ? `<div class="testrader"><h3>Har dere tid til en til?</h3>${flere.map(t => `<a class="kort rad" href="#testregler/${t.id}"><strong class="vokser">${t.navn}</strong>${ikon('videre')}</a>`).join('')}</div>` : ''}
  <div class="bunn">${styr}<a class="knapp" href="#tatest">Ta en test om igjen</a><a class="knapp hoved" href="#profiltester">Til min utvikling</a></div>`;
}

// ---------- Styring ----------
const antallFerdige = () => tilstand.okt.test.grupper.flatMap(g => g.spillere).filter(id => erFerdigMed(resultater, id, tilstand.okt.tester, testkrav(tilstand.okt))).length;
const spillerne = () => tilstand.okt.test.grupper.flatMap(g => g.spillere);

/** Hvorfor Ferdighetstest ikke kan startes, eller null. */
export const testfeil = () => settOppTest(pameldte(), baner(), rating).feil ?? null;
export const teststatus = () => (feil ? esc(feil) : resultater ? `${antallFerdige()} av ${spillerne().length} er ferdige` : 'Pågår');
export function testaktivitet() {
  const { okt } = tilstand, ramme = inne => `<section class="kort stabel"><h2 class="testtekst">Ferdighetstest</h2>${inne}</section>`;
  if (!okt.test) {
    const p = pameldte(), plan = settOppTest(p, baner(), rating);
    const flest = Math.max(0, ...(plan.grupper ?? []).map(g => g.spillere.length));
    return ramme(`<p>${p.length} ${p.length === 1 ? 'spiller' : 'spillere'}${baner().length ? `, ${banetekst(baner()).toLowerCase()}` : ''}. ${testplan(okt)}.</p>
      ${plan.feil ? `<p class="varsel">${plan.feil}</p>` : flest > 3 ? `<p class="varsel">Det er få baner, så opptil ${flest} må dele en halv bane.</p>` : ''}
      <button class="knapp hoved" data-gjor="startTest" ${plan.feil ? 'disabled' : ''}>Start Ferdighetstest</button>`);
  }
  if (okt.test.status === 'ferdig') return ramme('<p>Avsluttet. Resultatene ligger i profilen til hver spiller.</p><button class="knapp" data-gjor="gjenapne" data-id="test">Åpne igjen</button>');
  return ramme(`<p>${feil ? `<span class="varsel">${esc(feil)}</span>` : resultater ? `${antallFerdige()} av ${spillerne().length} er ferdige.` : 'Pågår.'}</p>
    <a class="knapp" href="#styr/test">Se parene og avslutt</a>`);
}

export function styrTest() {
  const { okt } = tilstand, e = endretTest(okt.test.grupper, pameldte());
  const status = id => {
    if (!resultater) return '';
    const n = Object.keys(tatt(resultater, id, okt.tester)).length;
    return n >= testkrav(okt) ? `<span class="framgang">Ferdig${n > testkrav(okt) ? ` (${n})` : ''}</span>` : `<span class="dempet">${n} av ${testkrav(okt)}</span>`;
  };
  return `${topp('Ferdighetstest', testplan(okt), '#styr')}
  ${feil ? `<p class="varsel">${esc(feil)}</p>` : ''}
  <section class="kort testplan stabel"><div class="rad"><h2 class="vokser testtekst">Parene</h2><span>${resultater ? `${antallFerdige()} av ${spillerne().length} er ferdige` : ''}</span></div>
    ${okt.test.grupper.map(g => `<div class="testpar"><h3>${linje(g)}</h3>${g.spillere.map(id => `<div class="rad"><span class="vokser">${esc(navn(id))}</span>${status(id)}</div>`).join('')}</div>`).join('')}</section>
  ${e.nye.length + e.borte.length ? `<section class="kort stabel"><p class="varsel">${[e.nye.length && `Ikke satt opp på bane: ${navneliste(e.nye)}.`, e.borte.length && `Ikke lenger med: ${navneliste(e.borte)}.`].filter(Boolean).join(' ')}</p>
    <button class="knapp" data-gjor="oppdaterTest">Oppdater banene</button><p class="dempet liten">De som har en makker, blir stående.</p></section>` : ''}
  <div class="stabel"><a class="knapp" href="#testbytt">Bytt par eller bane</a><a class="knapp" href="#testkveld">Før resultat for en spiller</a><a class="knapp" href="#pameldte">Legg til eller ta ut spillere</a></div>
  <div class="bunn"><button class="knapp hoved" data-gjor="avsluttTest">Avslutt Ferdighetstest</button><button class="knapp fare" data-gjor="avbrytSone" data-id="test">Avbryt og sett opp på nytt</button></div>`;
}

let bytte = null;
export function testbytt(_, ny) {
  if (!tilstand.admin) return `${topp('Bytt par eller bane', 'Bare for admin')}<p>Lås opp admin på forsiden for å se denne siden.</p>`;
  const nei = venter('Bytt par eller bane');
  if (nei) return nei;
  if (tilstand.okt.test.status !== 'spiller') return `${topp('Bytt par eller bane', '')}<p>Ferdighetstest er avsluttet.</p><a class="knapp" href="#styr">Styr treningen</a>`;
  const fra = JSON.stringify(tilstand.okt.test.grupper);
  // Har noen andre endret banene i mellomtiden, begynner vi på nytt.
  if (ny || bytte?.fra !== fra) bytte = { fra, til: tilstand.okt.test.grupper, valgt: null };
  const { til, valgt } = bytte;
  return `${topp('Bytt par eller bane', 'Ferdighetstest', '#styr/test')}
  <p class="dempet">${valgt ? `Trykk på den som skal bytte plass med ${esc(navn(valgt))}.` : 'Trykk på to spillere for å la dem bytte plass.'}</p>
  ${til.map(g => `<section class="stabel"><h3>${linje(g)}</h3><div class="tolag">${g.spillere.map(id => `<button class="valg byttvalg" data-gjor="testByttVelg" data-id="${esc(id)}" aria-pressed="${id === valgt}">${esc(navn(id))}</button>`).join('')}</div></section>`).join('')}
  <div class="bunn"><button class="knapp hoved" data-gjor="testByttLagre" ${JSON.stringify(til) === fra ? 'disabled' : ''}>Lagre</button></div>`;
}

// ---------- Knapper ----------
const endre = felter => data.lagreOkt(tilstand.okt.id, { test: { ...tilstand.okt.test, ...felter } });

export async function startTestNaa() {
  const plan = settOppTest(pameldte(), baner(), rating);
  if (plan.feil) throw brukerfeil(plan.feil);
  krevAlene();
  await data.lagreOkt(tilstand.okt.id, { ...laasBaner(tilstand.okt), apen: false, test: { status: 'spiller', siste: false, grupper: plan.grupper } });
}

export const testbaneValg = {
  startTest: el => lagre(el, async () => {
    await startTestNaa();
    toast('Ferdighetstest er i gang');
  }),
  oppdaterTest: el => lagre(el, async () => {
    const grupper = oppdaterTest(tilstand.okt.test.grupper, pameldte(), baner(), rating);
    if (!grupper.length) throw brukerfeil('Det er for få spillere igjen. Avslutt Ferdighetstest i stedet.');
    await endre({ grupper });
    toast('Banene er oppdatert');
  }),
  testByttVelg: el => {
    const { id } = el.dataset, { valgt, til } = bytte;
    if (valgt && valgt !== id) bytte.til = byttTest(til, valgt, id);
    bytte.valgt = valgt ? null : id;
    tilstand.tegn();
  },
  testByttLagre: async el => {
    if (!await lagre(el, () => endre({ grupper: bytte.til }))) return;
    toast('Banene er endret');
    location.hash = '#styr/test';
  },
  avsluttTest: () => {
    const { okt } = tilstand, igjen = resultater ? spillerne().filter(id => !erFerdigMed(resultater, id, okt.tester, testkrav(okt))) : [];
    dialog(`<h2>Avslutte Ferdighetstest?</h2>
      ${igjen.length ? `<p class="varsel">Ikke ferdige: ${navneliste(igjen)}.</p>` : ''}
      <p>Testene som er registrert, er alt lagret i Min utvikling.</p>
      <button class="knapp hoved" type="submit">Avslutt</button>`, async () => {
      await endre({ status: 'ferdig' });
      toast('Ferdighetstest er avsluttet');
      location.hash = '#styr';
    });
  },
};
