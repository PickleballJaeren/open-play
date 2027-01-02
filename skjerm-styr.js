// Admin: alt som gjelder én trening, og styringen av Sosial Americano og Nivåspill.
// #styr viser det som skal gjøres nå, med én linje per aktivitet. #styr/sosial, /niva, /teknikk og /test har alt om én av dem, og #innstillinger har resten.
import { esc, topp, toast, dialog, ikon, lagre, brukerfeil, feiltekst } from './ui.js';
import { tilstand } from './tilstand.js';
import { data } from './data.js';
import { banetekst, datotekst, utenRating, TELLER_IKKE } from './pamelding.js';
import { navn, og } from './skjerm-pamelding.js';
import { NAVN, runderI, sekunder, nedtelling, hindring, rating, krevAlene, stopp } from './neste-runde.js';
import { erFerdig, avsluttRunde, nokkel, res, kampnr, deles } from './runde.js';
import { antallRunder, rundetekst } from './dynamisk.js';
import { sluttresultat } from './nivaspill.js';
import { krevRunde } from './skjerm-endre.js';
import { delkort, harPlan } from './skjerm-deler.js';
import { teknikkkort, styrTeknikk, teknikkfeil, teknikkstatus, startTeknikkNaa } from './skjerm-teknikk.js';
import { laasBaner, numreI, passerIkke } from './autobaner.js';
import { banelinje } from './skjerm-trening.js';
import { livelenke } from './skjerm-live.js';
import { ovelseslenke } from './skjerm-ovelser.js';
import { testaktivitet, styrTest, testfeil, teststatus, startTestNaa } from './skjerm-testbane.js';
import { gruppevarsel } from './skjerm-grupper.js';
import { dynamiskStyr, dynamiskVarsel, ballvarsel } from './skjerm-dynamisk.js';
import { medKamper } from './skjerm-kamper.js';
import { erStartet, ikkeStartet } from './deler.js';

const bareAdmin = tittel => `${topp(tittel, 'Bare for admin')}<p>Lås opp admin på forsiden for å se denne siden.</p>`;
const lenke = (href, tekst, under) => `<a class="valg" href="${href}"><span class="vokser"><strong>${tekst}</strong><br><span class="dempet liten">${under}</span></span>${ikon('videre')}</a>`;
const RESULTAT = { sosial: '#stilling', niva: '#nivaresultat' };

const FOR_POENG = '<a class="knapp hoved" href="#kamper">Før poeng</a>';
const AVSLUTT = kl => `<button class="knapp ${kl}" data-gjor="avsluttTrening">Avslutt treningen</button>`;

/** Hvor langt runden er kommet, i en setning. */
function status(sone, r) {
  const siste = stopp(sone, true), igjen = [...new Set(r.kamper.filter(k => !res(r, k)).map(k => k.bane))];
  if (igjen.length) {
    const klar = [...new Set(r.kamper.map(k => k.bane))].filter(b => !igjen.includes(b));
    return `${klar.length ? `${banetekst(klar)} er ferdig. ` : ''}${banetekst(igjen)} mangler resultat.${siste === 'slutt' ? ' Dette er siste runde.' : siste ? ' Etterpå ser du på banene før finalerundene starter.' : ' Neste runde starter av seg selv.'}`;
  }
  if (sekunder(sone) !== null) return `Alle er ferdige. Runde ${r.nr + 1} starter om ${nedtelling(sone)} sek.`;
  return siste === 'finale' ? 'Runden er ferdig. Finalerundene venter på deg.' : siste ? 'Siste runde er ferdig. Trykk Avslutt når dere er klare.' : `<span class="varsel">${hindring(sone) ?? ''}</span>`;
}
/** Knappen som bringer runden videre. */
function videre(sone, r) {
  if (!erFerdig(r)) return `<button class="knapp" data-gjor="avsluttRunden" data-id="${sone}">Avslutt runden nå</button>`;
  return stopp(sone) || hindring(sone) ? '' : `<button class="knapp" data-gjor="nesteNaa" data-id="${sone}">Start neste runde nå</button>`;
}

/** Aktiviteten når den ikke pågår: start, eller resultatet. */
function kort(sone) {
  const { okt, pameldte } = tilstand, nei = hindring(sone);
  if (okt[sone]) {
    const n = runderI(sone).length;
    return `<p class="kort">Avsluttet etter ${n} ${n === 1 ? 'runde' : 'runder'}.</p>
      <a class="knapp hoved" href="${RESULTAT[sone]}">Se resultatet</a><button class="knapp" data-gjor="gjenapne" data-id="${sone}">Åpne igjen for å rette</button>`;
  }
  const n = pameldte.filter(p => p.sone === sone).length, f = okt.format, klar = okt.grupper?.length && okt.fordeling?.sosial;
  const format = sone === 'niva' ? (f.niva === 'best3' ? 'best av 3' : `${f.poengNiva} poeng per kamp`) : okt.dynamisk ? `${antallRunder(okt.dynamisk)} runder til ${okt.dynamisk.poeng.slice(0, 2).join(', ')} og ${okt.dynamisk.poeng[2]} poeng` : `${f.poengSosial} poeng per kamp`;
  return `<section class="kort stabel"><p>${n} ${n === 1 ? 'spiller' : 'spillere'}${okt.fordeling?.[sone] ? `, ${banetekst(numreI(okt)[sone]).toLowerCase()}` : ''}, ${format}.${sone === 'niva' && utenRating(okt) ? ` ${TELLER_IKKE}.` : ''}</p>
    ${nei ? `<p class="varsel">${nei}</p>` : ''}${delt(sone) ? `<a class="knapp ${nei ? 'hoved' : ''}" href="#${klar ? 'grupper' : 'baner'}">${klar ? 'Nivåene' : 'Baner og poeng'}</a>` : ''}
    <button class="knapp hoved" data-gjor="startSone" data-id="${sone}" ${nei ? 'disabled' : ''}>Start runde 1</button>${nei ? '' : `<a class="knapp" href="#oppsett/${sone}">Se og juster banene først</a>`}${dynamisk(sone) ? '<a class="knapp" href="#startniva">Startnivå</a>' : ''}</section>`;
}

/** Hvorfor aktiviteten ikke kan startes, eller null. */
const feilFor = sone => (sone === 'teknikk' ? teknikkfeil() : sone === 'test' ? testfeil() : hindring(sone));
/** Aktivitetene som kan startes nå. */
const kanStartes = () => ikkeStartet(tilstand.okt, tilstand.pameldte).filter(s => !feilFor(s));
const pagar = sone => tilstand.okt[sone]?.status === 'spiller';

/** Én linje per aktivitet: hva som skjer der nå. Resten ligger på siden til aktiviteten. */
function linje(sone) {
  const { okt, pameldte } = tilstand, r = runderI(sone).at(-1), varsel = t => `<span class="varsel">${t}</span>`;
  const [tittel, under] = (() => {
    if (okt[sone]?.status === 'ferdig') return [NAVN[sone], 'Avsluttet. Se resultatet, eller rett noe'];
    if (sone === 'teknikk' && okt.teknikk) return [NAVN[sone], teknikkstatus()];
    if (sone === 'test' && okt.test) return [NAVN[sone], teststatus()];
    if (okt[sone] && r) {
      const igjen = [...new Set(r.kamper.filter(k => !res(r, k)).map(k => k.bane))];
      return [`${NAVN[sone]}, ${r.fase ? rundetekst(okt.dynamisk, r).toLowerCase() : `runde ${r.nr}`}`, igjen.length ? `${banetekst(igjen)} mangler resultat` : status(sone, r)];
    }
    const n = pameldte.filter(p => p.sone === sone).length, nr = numreI(okt)[sone], nei = n ? feilFor(sone) : null;
    return [NAVN[sone], nei ? varsel(nei) : n ? `${n} ${n === 1 ? 'spiller' : 'spillere'}${nr.length ? `, ${banetekst(nr).toLowerCase()}` : ''}` : 'Ingen er påmeldt'];
  })();
  return `<a class="valg aktivitet" href="#styr/${sone}"><i class="${sone}" aria-hidden="true"></i><span class="vokser"><strong>${tittel}</strong><br><span class="dempet liten">${under}</span></span>${ikon('videre')}</a>`;
}

/** Nivå Americano: gruppene må settes opp før start, og kan endres underveis. */
const delt = sone => sone === 'sosial' && tilstand.okt.delt;
const dynamisk = sone => sone === 'sosial' && !!tilstand.okt.dynamisk;

const TALL = ['', '', 'begge', 'alle tre', 'alle fire'];

export function styr(sone) {
  const { admin, okt, okt2, runder, pameldte, spillere } = tilstand;
  if (!admin) return bareAdmin('Styr treningen');
  if (okt === null) return `${topp('Styr treningen', 'Admin')}<p>Ingen trening er åpnet.</p>`;
  if (!okt || !runder || !pameldte || !spillere || (okt2 && !tilstand.pameldte2)) return `${topp('Styr treningen', 'Admin')}<p class="laster">Henter …</p>`;
  if (Object.hasOwn(NAVN, sone ?? '') && (okt[sone] || okt.soner.includes(sone))) return aktiviteten(sone);
  const pause = tilstand.fase === 'pause', { en, to } = harPlan() ? delkort() : { en: '', to: '' };
  // I pausen er det bare det som ble spilt i del 1 som er verdt å vise.
  const soner = ['niva', 'sosial', 'teknikk', 'test'].filter(s => okt[s] || (okt.soner.includes(s) && !pause)), gang = soner.some(pagar);
  // Er flere treninger lagt ut, står dagen alt øverst på siden (dagslinje i skjerm-hjem.js).
  const under = [tilstand.kvelder?.length > 1 ? '' : datotekst(okt.dato), { del1: 'Del 1', pause: 'Pause', klar: 'Del 2', del2: 'Del 2' }[tilstand.fase], erStartet(okt) ? '' : `${pameldte.length} påmeldt`].filter(Boolean).join(' · ') || 'Admin';
  const alt = erStartet(okt) && !okt2 && !gang && !ikkeStartet(okt, pameldte).length, klare = pause ? [] : kanStartes();
  const start = klare.length ? `<button class="knapp ${gang ? '' : 'hoved'}" data-gjor="startAlle">${klare.length === 1 ? `Start ${NAVN[klare[0]]}` : `Start ${TALL[klare.length]}`}</button>` : '';
  const varsler = `${pagar('sosial') && runderI('sosial').length ? (okt.dynamisk ? dynamiskVarsel() : ballvarsel()) : ''}${pagar('sosial') && okt.delt ? gruppevarsel() : ''}${!erStartet(okt) && !okt.auto && passerIkke(okt, pameldte) ? lenke('#baner', 'Baner og poeng', banelinje()) : ''}`;
  return `${topp('Styr treningen', under)}
  ${pause ? to : ''}${en}${alt ? `<p>Alle aktivitetene er ferdige.</p>${AVSLUTT('hoved')}` : ''}${varsler}
  ${medKamper().some(s => !erFerdig(runderI(s).at(-1)) || sekunder(s) !== null) ? FOR_POENG : ''}${gang ? '' : start}
  ${soner.length ? `<div class="stabel">${pause ? '<h3>Del 1</h3>' : ''}${soner.map(linje).join('')}</div>` : ''}${gang ? start : ''}
  ${gang || klare.length ? `<p class="dempet liten">${gang ? 'Trykk på en aktivitet for å avslutte runden, bytte spillere eller avslutte aktiviteten.' : klare.length ? 'Trykk på en aktivitet for å se og justere banene først. Påmeldingen stenges når du starter.' : ''}</p>` : ''}
  ${pause ? '' : to}
  ${lenke('#innstillinger', 'Innstillinger', 'Påmeldte, baner og poeng, dag og tid, storskjerm')}
  ${erStartet(okt) && !alt ? `<button class="valg" data-gjor="avsluttTrening"><span class="vokser"><strong>Avslutt treningen</strong><br><span class="dempet liten">${okt2 ? 'Del 2 blir ikke spilt' : 'Når alle aktivitetene er ferdige'}</span></span>${ikon('videre')}</button>` : ''}`;
}

/** Alt om treningen som sjelden trengs mens dere spiller. */
export function innstillinger() {
  const { admin, okt, okt2, pameldte } = tilstand;
  if (!admin) return bareAdmin('Innstillinger');
  if (!okt || !pameldte) return `${topp('Innstillinger', '', '#styr')}<p>${okt === null ? 'Ingen trening er åpnet.' : 'Henter …'}</p>`;
  return `${topp('Innstillinger', datotekst(okt.dato), '#styr')}
  <div class="stabel">${lenke('#pameldte', 'Påmeldte', 'Meld på, flytt eller meld av')}${lenke('#baner', 'Baner og poeng', okt2 && tilstand.fase !== 'pause' ? 'Del 1 og del 2' : banelinje())}${lenke('#trening', 'Dag, tid og aktiviteter', okt2 ? 'Endre del 1 og del 2' : 'Endre treningen')}
    ${okt.soner.includes('teknikk') && okt.teknikk?.status !== 'ferdig' ? ovelseslenke(okt) : ''}${okt2?.soner.includes('teknikk') ? ovelseslenke(okt2, 2) : ''}${lenke('#storskjerm', 'Storskjerm', 'Åpne den på TV-en i hallen')}</div>
  <div class="bunn"><button class="knapp" data-gjor="stengApne">${okt.apen ? 'Steng påmeldingen' : 'Åpne påmeldingen igjen'}</button>${erStartet(okt) ? '' : AVSLUTT('fare')}</div>`;
}

/** Siden til én aktivitet: før start, mens den pågår og etterpå. */
function aktiviteten(sone) {
  const { okt } = tilstand, r = runderI(sone).at(-1);
  if (!pagar(sone) || (['niva', 'sosial'].includes(sone) && !r)) return `${topp(NAVN[sone], okt[sone] ? 'Avsluttet' : 'Ikke startet', '#styr')}${sone === 'teknikk' ? teknikkkort() : sone === 'test' ? testaktivitet() : kort(sone)}`;
  if (sone === 'teknikk') return styrTeknikk();
  if (sone === 'test') return styrTest();
  const under = r.fase ? rundetekst(okt.dynamisk, r) : `Runde ${r.nr}`;
  return `${topp(NAVN[sone], under, '#styr')}
  ${dynamisk(sone) ? dynamiskStyr() : sone === 'sosial' ? ballvarsel() : ''}${delt(sone) ? gruppevarsel() : ''}
  <section class="kort stabel"><p>${status(sone, r)}</p>${videre(sone, r)}</section>
  <div class="stabel">${erFerdig(r) ? '' : lenke(`#bytt/${sone}`, 'Endre banene', 'Bytt ut, bytt plass eller flytt spillere i denne runden')}
    ${delt(sone) ? lenke('#grupper', 'Nivåene', 'Flytt spillere, eller plasser dem som kom sent') : ''}${lenke('#pameldte', 'Spillere', sone === 'niva' ? 'Legg til eller ta ut. Gjelder med en gang' : 'Legg til eller ta ut')}
    ${lenke(RESULTAT[sone], 'Resultater', 'Rett en kamp, eller se tidligere runder')}${livelenke(sone)}
    ${lenke('#baner', 'Baner og poeng', 'Gjelder med en gang')}
    <label class="kryss kort"><input type="checkbox" data-gjor="sisteRunde" data-id="${sone}" ${okt[sone].siste ? 'checked' : ''}><span>Dette er siste runde${dynamisk(sone) && r.fase < 3 ? '<br><span class="dempet liten">Da blir det ingen finalerunder, og poengene fra alle rundene avgjør.</span>' : ''}</span></label></div>
  <div class="bunn"><button class="knapp fare" data-gjor="avsluttSone" data-id="${sone}">Avslutt ${NAVN[sone]}</button>
    <button class="knapp fare" data-gjor="avbrytSone" data-id="${sone}">Avbryt uten å lagre</button></div>`;
}

// ---------- Knapper ----------
const endre = (sone, felter) => data.lagreOkt(tilstand.okt.id, { [sone]: { ...tilstand.okt[sone], ...felter } });

/** Felt for stillingen i kampene som ikke er ført, og avlesning av dem. */
const stillingsfelt = (r, apne) => `<p>Skriv inn ${r.format === 'best3' ? 'hvor mange game hvert lag har vunnet' : 'stillingen slik den er'}.${deles(r) ? ' Poengene som ikke ble spilt, deles likt mellom lagene.' : ''} Lar du begge feltene stå tomme, blir kampen strøket. ${r.sone === 'niva' ? 'Uavgjort teller som uavgjort i ratingen.' : 'Da får alle fire hvilepoeng.'}</p>
  <div class="rull stabel">${apne.map(k => `<fieldset class="tolag"><legend>Bane ${k.bane}${k.nr ? `, kamp ${kampnr(r, k)}` : ''}</legend>${['a', 'b'].map(l => `<div><label for="${l}${nokkel(k)}">${esc(og(k[l].map(navn)))}</label><input id="${l}${nokkel(k)}" class="tallfelt" inputmode="numeric" maxlength="2" autocomplete="off"></div>`).join('')}</fieldset>`).join('')}</div>`;
function lesStillinger(f, apne) {
  const tall = v => (/^\d+$/.test(v.trim()) ? Number(v) : NaN);
  return Object.fromEntries(apne.map(k => {
    const [a, b] = ['a', 'b'].map(l => f[`${l}${nokkel(k)}`].value);
    return [nokkel(k), a.trim() || b.trim() ? { a: tall(a), b: tall(b) } : null];
  }));
}

export const styrValg = {
  startAlle: () => {
    const { okt, pameldte } = tilstand, klare = kanStartes(), n = s => pameldte.filter(p => p.sone === s).length;
    const uten = okt.soner.filter(s => !okt[s] && !klare.includes(s) && n(s)), nr = numreI(okt);
    dialog(`<h2>Er alle på plass?</h2>
      <ul class="liste">${klare.map(s => `<li class="rad"><strong class="vokser ${s}tekst">${NAVN[s]}</strong><span>${n(s)} spillere${nr[s].length ? `, ${banetekst(nr[s]).toLowerCase()}` : ''}</span></li>`).join('')}</ul>
      ${uten.length ? `<p class="varsel">Startes ikke: ${uten.map(s => `${NAVN[s]}. ${feilFor(s) ?? 'Det er for få spillere.'}`).join(' ')}</p>` : ''}
      <p>Påmeldingen stenges for alle. Du kan fortsatt melde på dem som kommer sent.</p>
      <button class="knapp hoved" type="submit">Start nå</button>`, async () => {
      krevAlene();
      // Rundene trekkes før noe startes, så alle bygger på den samme påmeldingen.
      const runder = Object.fromEntries(klare.filter(s => ['niva', 'sosial'].includes(s)).map(s => [s, krevRunde(s)])), baner = laasBaner(okt), feil = [];
      for (const s of klare) {
        try { await (s === 'teknikk' ? startTeknikkNaa() : s === 'test' ? startTestNaa() : data.startSone(okt.id, runder[s], baner)); } catch (f) { feil.push(`${NAVN[s]}: ${feiltekst(f)}`); }
      }
      toast(feil.length ? feil.join(' ') : klare.length === 1 ? `${NAVN[klare[0]]} er i gang` : 'Alle er i gang');
    });
  },
  startSone: el => lagre(el, async () => {
    const sone = el.dataset.id;
    krevAlene();
    await data.startSone(tilstand.okt.id, krevRunde(sone), laasBaner(tilstand.okt));
    toast(`${NAVN[sone]} er i gang`);
  }),
  nesteNaa: el => lagre(el, () => data.nesteRunde(tilstand.okt.id, krevRunde(el.dataset.id))),
  sisteRunde: async el => { if (!await lagre(el, () => endre(el.dataset.id, { siste: el.checked }))) tilstand.tegn(); },
  gjenapne: el => {
    const sone = el.dataset.id;
    dialog(`<h2>Åpne ${NAVN[sone]} igjen?</h2>
      <p>${sone === 'test' ? 'Banene kommer tilbake, og spillerne kan ta flere tester.' : sone !== 'sosial' ? 'Ratingen settes tilbake til slik den var før kvelden, og regnes på nytt når du avslutter.' : 'Spillerne kan føre og rette poeng igjen.'}${['teknikk', 'test'].includes(sone) ? '' : ' Det starter ingen ny runde før du fjerner krysset for siste runde.'}</p>
      <button class="knapp hoved" type="submit">Åpne igjen</button>`, async () => {
      await data.gjenapneSone(tilstand.okt.id, sone);
      location.hash = `#styr/${sone}`;
    });
  },
  avsluttRunden: el => {
    const r = runderI(el.dataset.id).at(-1), apne = r.kamper.filter(k => !res(r, k));
    dialog(`<h2>Avslutt runde ${r.nr} nå</h2>${stillingsfelt(r, apne)}
      <button class="knapp fare" type="submit">Avslutt runden</button>`, async f => {
      const s = lesStillinger(f, apne);
      await data.endreRunde(tilstand.okt.id, r.id, naa => avsluttRunde(naa, s));
      toast(`Runde ${r.nr} er avsluttet`);
    });
  },
  avsluttSone: el => {
    const sone = el.dataset.id, runder = runderI(sone), r = runder.at(-1), niva = sone === 'niva', apne = r.kamper.filter(k => !res(r, k));
    const ingen = !Object.keys(r.resultat).length;
    dialog(`<h2>Avslutte ${NAVN[sone]}?</h2>
      ${apne.length ? `<p>Runde ${r.nr} er ikke ferdig.${ingen && r.nr > 1 ? ' Lar du alt stå tomt, blir hele runden slettet.' : ''}</p>${stillingsfelt(r, apne)}` : '<p>Alle rundene teller i resultatet.</p>'}
      ${niva ? `<p>${utenRating(tilstand.okt) ? 'Plasseringene lagres, men ingen får ny rating.' : 'Ny rating lagres for alle som har spilt.'}</p>` : ''}
      <button class="knapp fare" type="submit">Avslutt og vis resultatet</button>`, async f => {
      const s = lesStillinger(f, apne), tom = ingen && Object.values(s).every(x => !x);
      let med = runder;
      if (tom && r.nr > 1) med = runder.slice(0, -1);
      else if (apne.length) {
        if (niva && !sluttresultat([...runder.slice(0, -1), { ...r, ...avsluttRunde(r, s) }], rating).length) throw brukerfeil('Ingen kamper er ført. Skriv inn minst én stilling, eller bruk Avbryt uten å lagre.');
        // Resultatet regnes av det som faktisk ble lagret, i tilfelle noen førte en kamp samtidig.
        let lagret;
        await data.endreRunde(tilstand.okt.id, r.id, naa => {
          const felter = avsluttRunde(naa, s);
          lagret = { ...naa, ...felter };
          return felter;
        });
        med = [...runder.slice(0, -1), lagret];
      }
      await data.avsluttSone(tilstand.okt.id, sone, tom && r.nr > 1 ? r.id : null, niva ? sluttresultat(med, rating) : null);
      location.hash = RESULTAT[sone];
    });
  },
  avbrytSone: el => {
    const sone = el.dataset.id;
    dialog(`<h2>Avbryte uten å lagre?</h2>
      <p>${sone === 'test' ? 'Oppsettet av banene slettes. Testene som er registrert, beholdes' : `${sone === 'teknikk' ? 'Banene i Teknikk' : `Alle rundene og poengene i ${NAVN[sone]}`} slettes${sone !== 'sosial' ? ', og ingen får ny rating' : ''}`}. Dette kan ikke angres. Påmeldingene beholdes, så du kan starte på nytt.</p>
      <button class="knapp fare" type="submit">Slett og avbryt</button>`, async () => {
      await data.avbrytSone(tilstand.okt.id, sone, runderI(sone).map(r => r.id));
      toast(`${NAVN[sone]} er avbrutt`);
      location.hash = '#styr';
    });
  },
};
