// Admin: alt som gjelder én trening, og styringen av Sosial Americano og Nivåspill.
// #styr viser det som skal gjøres nå øverst, og så resten av treningen. #styr/sosial og #styr/niva har alle valgene for én aktivitet.
import { esc, topp, toast, dialog, ikon, lagre, brukerfeil } from './ui.js';
import { tilstand } from './tilstand.js';
import { data } from './data.js';
import { banetekst, datotekst, utenRating, TELLER_IKKE } from './pamelding.js';
import { navn, og } from './skjerm-pamelding.js';
import { kampliste } from './skjerm-bane.js';
import { nivabaner } from './skjerm-niva.js';
import { NAVN, runderI, sekunder, nedtelling, hindring, rating, krevAlene, stopp } from './neste-runde.js';
import { erFerdig, avsluttRunde, nokkel, res, kampnr } from './runde.js';
import { antallRunder } from './dynamisk.js';
import { sluttresultat } from './nivaspill.js';
import { krevRunde } from './skjerm-endre.js';
import { delkort, harPlan } from './skjerm-deler.js';
import { teknikkkort, styrTeknikk } from './skjerm-teknikk.js';
import { laasBaner, numreI } from './autobaner.js';
import { banelinje } from './skjerm-trening.js';
import { livelenke } from './skjerm-live.js';
import { ovelseslenke } from './skjerm-ovelser.js';
import { testaktivitet, styrTest } from './skjerm-testbane.js';
import { gruppevarsel } from './skjerm-grupper.js';
import { dynamiskStyr } from './skjerm-dynamisk.js';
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

function kort(sone) {
  const { okt, pameldte } = tilstand, runder = runderI(sone), r = runder.at(-1), nei = hindring(sone);
  const inne = () => {
    if (!okt[sone] || !r) {
      const n = pameldte.filter(p => p.sone === sone).length, f = okt.format;
      const format = sone === 'niva' ? (f.niva === 'best3' ? 'best av 3' : `${f.poengNiva} poeng per kamp`) : okt.dynamisk ? `${antallRunder(okt.dynamisk)} runder til ${okt.dynamisk.poeng.slice(0, 2).join(', ')} og ${okt.dynamisk.poeng[2]} poeng` : `${f.poengSosial} poeng per kamp`;
      return `<p>${n} ${n === 1 ? 'spiller' : 'spillere'}${okt.fordeling?.[sone] ? `, ${banetekst(numreI(okt)[sone]).toLowerCase()}` : ''}, ${format}.</p>
        ${nei ? `<p class="varsel">${nei}</p>` : ''}${delt(sone) ? `<a class="knapp ${nei ? 'hoved' : ''}" href="#${okt.grupper?.length && okt.fordeling?.sosial ? 'grupper' : 'baner'}">${okt.grupper?.length && okt.fordeling?.sosial ? 'Nivåene' : 'Baner og poeng'}</a>` : ''}<button class="knapp hoved" data-gjor="startSone" data-id="${sone}" ${nei ? 'disabled' : ''}>Start runde 1</button>${nei ? '' : `<a class="knapp" href="#oppsett/${sone}">Se og juster banene først</a>`}${sone === 'sosial' && okt.dynamisk ? '<a class="knapp" href="#startniva">Startnivå</a>' : ''}`;
    }
    if (okt[sone].status === 'ferdig') {
      return `<p>Avsluttet etter ${runder.length} ${runder.length === 1 ? 'runde' : 'runder'}.</p>
        <a class="knapp" href="${RESULTAT[sone]}">Se resultatet</a><button class="knapp" data-gjor="gjenapne" data-id="${sone}">Åpne igjen for å rette</button>`;
    }
    return `${dynamisk(sone) ? dynamiskStyr() : ''}<p>${status(sone, r)}</p>${delt(sone) ? gruppevarsel() : ''}${medKamper().length > 1 ? '' : stopp(sone) === 'finale' ? FOR_POENG.replace(' hoved', '') : FOR_POENG}${videre(sone, r)}<a class="knapp" href="#styr/${sone}">Rediger</a>`;
  };
  return `<section class="kort stabel"><div class="rad"><h2 class="vokser ${sone}tekst">${NAVN[sone]}</h2>${okt[sone]?.status === 'spiller' && r ? `${dynamisk(sone) ? '' : `<span>Runde ${r.nr}</span>`}` : ''}</div>${sone === 'niva' && utenRating(okt) ? `<p class="dempet liten">${TELLER_IKKE}.</p>` : ''}${inne()}</section>`;
}

/** Nivå Americano: gruppene må settes opp før start, og kan endres underveis. */
const delt = sone => sone === 'sosial' && tilstand.okt.delt;
const dynamisk = sone => sone === 'sosial' && !!tilstand.okt.dynamisk;

export function styr(sone) {
  const { admin, okt, runder, pameldte, spillere } = tilstand;
  if (!admin) return bareAdmin('Styr treningen');
  if (okt === null) return `${topp('Styr treningen', 'Admin')}<p>Ingen trening er åpnet.</p>`;
  if (!okt || !runder || !pameldte || !spillere) return `${topp('Styr treningen', 'Admin')}<p class="laster">Henter …</p>`;
  if (sone === 'teknikk' && okt.teknikk?.status === 'spiller') return styrTeknikk();
  if (sone === 'test' && okt.test?.status === 'spiller') return styrTest();
  const r = NAVN[sone] && okt[sone]?.status === 'spiller' ? runderI(sone).at(-1) : null;
  if (!r) {
    const soner = ['niva', 'sosial'].filter(s => okt.soner.includes(s) || okt[s]);
    if (tilstand.okt2 && !tilstand.pameldte2) return `${topp('Styr treningen', 'Admin')}<p class="laster">Henter …</p>`;
    const pause = tilstand.fase === 'pause', { en, to } = harPlan() ? delkort() : { en: '', to: '' };
    // I pausen er det bare det som ble spilt i del 1 som er verdt å vise.
    const kortene = `${en}${soner.filter(s => !pause || okt[s]).map(kort).join('')}${(okt.soner.includes('teknikk') && !pause) || okt.teknikk ? teknikkkort() : ''}${(okt.soner.includes('test') && !pause) || okt.test ? testaktivitet() : ''}`;
    const ovelser2 = tilstand.okt2?.soner.includes('teknikk') ? ovelseslenke(tilstand.okt2, 2) : '';
    // Er flere treninger lagt ut, står dagen alt øverst på siden (dagslinje i skjerm-hjem.js).
    const under = [tilstand.kvelder?.length > 1 ? '' : datotekst(okt.dato), { del1: 'Del 1', pause: 'Pause', klar: 'Del 2', del2: 'Del 2' }[tilstand.fase]].filter(Boolean).join(', ') || 'Admin';
    const alt = erStartet(okt) && !tilstand.okt2 && ['niva', 'sosial', 'teknikk', 'test'].every(s => okt[s]?.status !== 'spiller') && !ikkeStartet(okt, pameldte).length;
    const resten = `<h2>Treningen</h2>${lenke('#pameldte', 'Påmeldte', 'Meld på, flytt eller meld av')}${pause ? '' : lenke('#baner', 'Baner og poeng', banelinje())}${lenke('#trening', 'Dag, tid og aktiviteter', tilstand.okt2 ? 'Endre del 1 og del 2' : 'Endre treningen')}${ovelser2}
    <h2>Annet</h2><button class="knapp" data-gjor="stengApne">${okt.apen ? 'Steng påmeldingen' : 'Åpne påmeldingen igjen'}</button>${lenke('#storskjerm', 'Storskjerm', 'Åpne den på TV-en i hallen')}${alt ? '' : AVSLUTT('fare')}`;
    if (pause) return `${topp('Styr treningen', under)}<h2>Nå</h2>${to}${resten}<h2>Del 1</h2>${kortene}`;
    return `${topp('Styr treningen', under)}<h2>Nå</h2>${alt ? `<p>Alle aktivitetene er ferdige.</p>${AVSLUTT('hoved')}` : ''}${medKamper().length > 1 ? FOR_POENG : ''}${kortene}
    ${okt.soner.some(s => !okt[s]) ? '<p class="dempet liten">Når du starter en aktivitet, stenges påmeldingen for alle. Etterpå kan du fortsatt melde på dem som kommer sent.</p>' : ''}
    ${to}${resten}`;
  }
  return `${topp(NAVN[sone], `Runde ${r.nr}`, '#styr')}
  ${dynamisk(sone) ? dynamiskStyr() : ''}<p>${status(sone, r)}</p>${livelenke(sone)}${delt(sone) ? gruppevarsel() : ''}${sone === 'niva' ? nivabaner(r) : kampliste(r)}
  ${videre(sone, r)}
  <label class="kryss kort"><input type="checkbox" data-gjor="sisteRunde" data-id="${sone}" ${okt[sone].siste ? 'checked' : ''}><span>Dette er siste runde${dynamisk(sone) && r.fase < 3 ? '<br><span class="dempet liten">Da blir det ingen finalerunder, og poengene fra alle rundene avgjør.</span>' : ''}</span></label>
  <div class="stabel">${delt(sone) ? lenke('#grupper', 'Nivåene', 'Flytt spillere, eller plasser dem som kom sent') : ''}${lenke('#pameldte', 'Spillere', sone === 'niva' ? 'Legg til eller ta ut. Gjelder med en gang' : 'Legg til eller ta ut')}
    ${erFerdig(r) ? '' : lenke(`#bytt/${sone}`, 'Endre banene', 'Bytt ut, bytt plass eller flytt spillere i denne runden')}
    ${lenke('#baner', 'Baner og poeng', 'Gjelder med en gang')}
    ${lenke(RESULTAT[sone], sone === 'niva' ? 'Tidligere runder' : 'Stillingen og tidligere runder', 'Trykk på en kamp for å rette den')}</div>
  <div class="bunn"><button class="knapp fare" data-gjor="avsluttSone" data-id="${sone}">Avslutt ${NAVN[sone]}</button>
    <button class="knapp fare" data-gjor="avbrytSone" data-id="${sone}">Avbryt uten å lagre</button></div>`;
}

// ---------- Knapper ----------
const endre = (sone, felter) => data.lagreOkt(tilstand.okt.id, { [sone]: { ...tilstand.okt[sone], ...felter } });

/** Felt for stillingen i kampene som ikke er ført, og avlesning av dem. */
const stillingsfelt = (r, apne) => `<p>Skriv inn ${r.format === 'best3' ? 'hvor mange game hvert lag har vunnet' : 'stillingen slik den er'}. Lar du begge feltene stå tomme, blir kampen strøket. ${r.sone === 'niva' ? 'Uavgjort teller som uavgjort i ratingen.' : 'Da får alle fire hvilepoeng.'}</p>
  <div class="rull stabel">${apne.map(k => `<fieldset class="tolag"><legend>Bane ${k.bane}${k.nr ? `, kamp ${kampnr(r, k)}` : ''}</legend>${['a', 'b'].map(l => `<div><label for="${l}${nokkel(k)}">${esc(og(k[l].map(navn)))}</label><input id="${l}${nokkel(k)}" class="tallfelt" inputmode="numeric" maxlength="2" autocomplete="off"></div>`).join('')}</fieldset>`).join('')}</div>`;
function lesStillinger(f, apne) {
  const tall = v => (/^\d+$/.test(v.trim()) ? Number(v) : NaN);
  return Object.fromEntries(apne.map(k => {
    const [a, b] = ['a', 'b'].map(l => f[`${l}${nokkel(k)}`].value);
    return [nokkel(k), a.trim() || b.trim() ? { a: tall(a), b: tall(b) } : null];
  }));
}

export const styrValg = {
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
