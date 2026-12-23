// Admin: starte, styre og avslutte Sosial Americano og Nivåspill.
// #styr viser begge, #styr/sosial og #styr/niva har alle valgene for én aktivitet.
import { esc, topp, toast, dialog, ikon, lagre, brukerfeil } from './ui.js';
import { tilstand } from './tilstand.js';
import { data } from './data.js';
import { banenumre, banetekst } from './pamelding.js';
import { navn, og } from './skjerm-pamelding.js';
import { kampliste } from './skjerm-bane.js';
import { nivabaner } from './skjerm-niva.js';
import { NAVN, runderI, sekunder, nedtelling, trekk, hindring, rating } from './neste-runde.js';
import { erFerdig, avsluttRunde, byttSpillere, lagreBytte, nokkel, res } from './runde.js';
import { banerI, sluttresultat } from './nivaspill.js';
import { teknikkkort, styrTeknikk } from './skjerm-teknikk.js';

const bareAdmin = tittel => `${topp(tittel, 'Bare for admin')}<p>Lås opp admin på forsiden for å se denne siden.</p>`;
const lenke = (href, tekst, under) => `<a class="valg" href="${href}"><span class="vokser"><strong>${tekst}</strong><br><span class="dempet liten">${under}</span></span>${ikon('videre')}</a>`;
const RESULTAT = { sosial: '#stilling', niva: '#nivaresultat' };

/** Hvor langt runden er kommet, i en setning. */
function status(sone, r) {
  const s = tilstand.okt[sone], igjen = [...new Set(r.kamper.filter(k => !res(r, k)).map(k => k.bane))];
  if (igjen.length) {
    const klar = [...new Set(r.kamper.map(k => k.bane))].filter(b => !igjen.includes(b));
    return `${klar.length ? `${banetekst(klar)} er ferdig. ` : ''}${banetekst(igjen)} spiller.${s.siste ? ' Dette er siste runde.' : ' Neste runde starter av seg selv.'}`;
  }
  if (sekunder(sone) !== null) return `Alle er ferdige. Runde ${r.nr + 1} starter om ${nedtelling(sone)} sek.`;
  return s.siste ? 'Siste runde er ferdig. Trykk Avslutt når dere er klare.' : `<span class="varsel">${hindring(sone) ?? ''}</span>`;
}
/** Knappen som bringer runden videre. */
function videre(sone, r) {
  if (!erFerdig(r)) return `<button class="knapp" data-gjor="avsluttRunden" data-id="${sone}">Avslutt runden nå</button>`;
  return tilstand.okt[sone].siste || hindring(sone) ? '' : `<button class="knapp" data-gjor="nesteNaa" data-id="${sone}">Start neste runde nå</button>`;
}

function kort(sone) {
  const { okt, pameldte } = tilstand, runder = runderI(sone), r = runder.at(-1), nei = hindring(sone);
  const inne = () => {
    if (!okt[sone] || !r) {
      const n = pameldte.filter(p => p.sone === sone).length, f = okt.format;
      const format = sone === 'niva' ? (f.niva === 'best3' ? 'best av 3' : `${f.poengNiva} poeng per kamp`) : `${f.poengSosial} poeng per kamp`;
      return `<p>${n} ${n === 1 ? 'spiller' : 'spillere'}${okt.fordeling?.[sone] ? `, ${banetekst(banenumre(okt.fordeling)[sone]).toLowerCase()}` : ''}, ${format}.</p>
        ${nei ? `<p class="varsel">${nei}</p>` : ''}<button class="knapp hoved" data-gjor="startSone" data-id="${sone}" ${nei ? 'disabled' : ''}>Start runde 1</button>`;
    }
    if (okt[sone].status === 'ferdig') {
      return `<p>Avsluttet etter ${runder.length} ${runder.length === 1 ? 'runde' : 'runder'}.</p>
        <a class="knapp hoved" href="${RESULTAT[sone]}">Se resultatet</a><button class="knapp" data-gjor="gjenapne" data-id="${sone}">Åpne igjen for å rette</button>`;
    }
    return `<p>${status(sone, r)}</p>${videre(sone, r)}<a class="knapp" href="#styr/${sone}">Rediger</a>`;
  };
  return `<section class="kort stabel"><div class="rad"><h2 class="vokser ${sone}tekst">${NAVN[sone]}</h2>${okt[sone]?.status === 'spiller' && r ? `<span>Runde ${r.nr}</span>` : ''}</div>${inne()}</section>`;
}

export function styr(sone) {
  const { admin, okt, runder, pameldte, spillere } = tilstand;
  if (!admin) return bareAdmin('Styr treningen');
  if (okt === null) return `${topp('Styr treningen', 'Admin')}<p>Ingen trening er åpnet.</p>`;
  if (!okt || !runder || !pameldte || !spillere) return `${topp('Styr treningen', 'Admin')}<p class="laster">Henter …</p>`;
  if (sone === 'teknikk' && okt.teknikk?.status === 'spiller') return styrTeknikk();
  const r = NAVN[sone] && okt[sone]?.status === 'spiller' ? runderI(sone).at(-1) : null;
  if (!r) {
    const soner = ['niva', 'sosial'].filter(s => okt.soner.includes(s) || okt[s]);
    return `${topp('Styr treningen', 'Admin')}${soner.map(kort).join('')}${okt.soner.includes('teknikk') || okt.teknikk ? teknikkkort() : ''}
    ${okt.soner.some(s => !okt[s]) ? '<p class="dempet liten">Når du starter en aktivitet, stenges påmeldingen for alle. Etterpå kan du fortsatt melde på dem som kommer sent.</p>' : ''}
    ${lenke('#pameldte', 'Påmeldte', 'Meld på, flytt eller meld av')}${lenke('#baner', 'Fordel baner', 'Baner og poeng per kamp')}`;
  }
  return `${topp(NAVN[sone], `Runde ${r.nr}`, '#styr')}
  <p>${status(sone, r)}</p>${sone === 'niva' ? nivabaner(r) : kampliste(r)}
  ${videre(sone, r)}
  <label class="kryss kort"><input type="checkbox" data-gjor="sisteRunde" data-id="${sone}" ${okt[sone].siste ? 'checked' : ''}><span>Dette er siste runde</span></label>
  <div class="stabel">${lenke('#pameldte', 'Spillere', 'Legg til eller ta ut. Gjelder fra neste runde')}
    ${erFerdig(r) ? '' : lenke(`#bytt/${sone}`, 'Bytt om på banene', 'Bytt plass på to spillere i denne runden')}
    ${lenke('#baner', 'Baner og poeng per kamp', 'Gjelder fra neste runde')}
    ${lenke(RESULTAT[sone], sone === 'niva' ? 'Tidligere runder' : 'Stillingen og tidligere runder', 'Trykk på en kamp for å rette den')}</div>
  <div class="bunn"><button class="knapp fare" data-gjor="avsluttSone" data-id="${sone}">Avslutt ${NAVN[sone]}</button>
    <button class="knapp fare" data-gjor="avbrytSone" data-id="${sone}">Avbryt uten å lagre</button></div>`;
}

// ---------- Bytte om ----------
let bytte = null;

export function bytt(sone, ny) {
  const { admin, runder, spillere } = tilstand, tilbake = `#styr/${sone}`;
  if (!admin) return bareAdmin('Bytt om på banene');
  const r = runder && spillere && NAVN[sone] ? runderI(sone).at(-1) : null;
  if (!r) return `${topp('Bytt om på banene', '', '#styr')}<p>Ingen runde pågår.</p>`;
  if (ny || bytte?.fra.id !== r.id) bytte = { sone, fra: r, til: r, valgt: null };
  const { fra, til, valgt } = bytte;
  const knapp = id => `<button class="valg byttvalg" data-gjor="byttVelg" data-id="${esc(id)}" aria-pressed="${id === valgt}">${esc(navn(id))}</button>`;
  const lagene = k => `<div class="tolag">${k.a.map(knapp).join('')}</div><p class="dempet liten midt">mot</p><div class="tolag">${k.b.map(knapp).join('')}</div>`;
  const baner = sone === 'niva' ? banerI(til).map(b => ({ ...b, html: `<div class="tolag">${b.ider.map(knapp).join('')}</div>` }))
    : til.kamper.map(k => ({ bane: k.bane, kamper: [k], html: lagene(k) }));
  return `${topp('Bytt om på banene', `Runde ${r.nr}`, tilbake)}
  <p class="dempet">${valgt ? `Trykk på den som skal bytte plass med ${esc(navn(valgt))}.` : 'Trykk på to spillere for å la dem bytte plass.'}</p>
  ${baner.map(b => {
    const endret = b.kamper.filter(k => { const f = fra.kamper.find(x => nokkel(x) === nokkel(k)); return [...k.a, ...k.b].join() !== [...f.a, ...f.b].join(); });
    return `<section class="stabel"><div class="rad"><h2 class="vokser">Bane ${b.bane}</h2>${endret.length ? `<span class="varsel liten">${endret.some(k => res(r, k)) ? 'Poengene må føres på nytt' : 'Endret'}</span>` : ''}</div>${b.html}</section>`;
  }).join('')}
  ${til.hviler.length ? `<section class="stabel"><h2>${sone === 'niva' ? 'Venter' : 'Hviler'}</h2><div class="tolag">${til.hviler.map(knapp).join('')}</div></section>` : ''}
  <div class="bunn"><button class="knapp hoved" data-gjor="byttLagre" ${til === fra ? 'disabled' : ''}>Lagre</button></div>`;
}

// ---------- Knapper ----------
const endre = (sone, felter) => data.lagreOkt(tilstand.okt.id, { [sone]: { ...tilstand.okt[sone], ...felter } });
function krevRunde(sone) {
  const runde = trekk(sone);
  if (!runde) throw brukerfeil(hindring(sone) ?? 'Parene og gruppene går ikke opp på banene. Flytt en spiller til Miks meg.');
  return runde;
}

export const styrValg = {
  startSone: el => lagre(el, async () => {
    const sone = el.dataset.id;
    await data.startSone(tilstand.okt.id, krevRunde(sone));
    toast(`${NAVN[sone]} er i gang`);
  }),
  nesteNaa: el => lagre(el, () => data.nesteRunde(tilstand.okt.id, krevRunde(el.dataset.id))),
  sisteRunde: async el => { if (!await lagre(el, () => endre(el.dataset.id, { siste: el.checked }))) tilstand.tegn(); },
  gjenapne: el => {
    const sone = el.dataset.id;
    dialog(`<h2>Åpne ${NAVN[sone]} igjen?</h2>
      <p>${sone !== 'sosial' ? 'Ratingen settes tilbake til slik den var før kvelden, og regnes på nytt når du avslutter.' : 'Spillerne kan føre og rette poeng igjen.'}${sone === 'teknikk' ? '' : ' Det starter ingen ny runde før du fjerner krysset for siste runde.'}</p>
      <button class="knapp hoved" type="submit">Åpne igjen</button>`, async () => {
      await data.gjenapneSone(tilstand.okt.id, sone);
      location.hash = `#styr/${sone}`;
    });
  },
  avsluttRunden: el => {
    const r = runderI(el.dataset.id).at(-1), apne = r.kamper.filter(k => !res(r, k)), b3 = r.format === 'best3', niva = r.sone === 'niva';
    const felt = k => `<fieldset class="tolag"><legend>Bane ${k.bane}${k.nr ? `, kamp ${k.nr}` : ''}</legend>${['a', 'b'].map(l => `<div><label for="${l}${nokkel(k)}">${esc(og(k[l].map(navn)))}</label><input id="${l}${nokkel(k)}" class="tallfelt" inputmode="numeric" maxlength="2" autocomplete="off"></div>`).join('')}</fieldset>`;
    dialog(`<h2>Avslutt runde ${r.nr} nå</h2><p>Skriv inn ${b3 ? 'hvor mange game hvert lag har vunnet' : 'stillingen slik den er'}. Lar du begge feltene stå tomme, blir kampen strøket. ${niva ? 'Uavgjort teller som uavgjort i ratingen.' : 'Da får alle fire hvilepoeng.'}</p>
      <div class="rull stabel">${apne.map(felt).join('')}</div>
      <button class="knapp fare" type="submit">Avslutt runden</button>`, async f => {
      const tall = v => (/^\d+$/.test(v.trim()) ? Number(v) : NaN);
      const s = Object.fromEntries(apne.map(k => {
        const [a, b] = ['a', 'b'].map(l => f[`${l}${nokkel(k)}`].value);
        return [nokkel(k), a.trim() || b.trim() ? { a: tall(a), b: tall(b) } : null];
      }));
      await data.endreRunde(tilstand.okt.id, r.id, naa => avsluttRunde(naa, s));
      toast(`Runde ${r.nr} er avsluttet`);
    });
  },
  avsluttSone: el => {
    const sone = el.dataset.id, runder = runderI(sone), r = runder.at(-1), ferdig = erFerdig(r), fort = Object.keys(r.resultat).length, niva = sone === 'niva';
    const siste = runder.findLast(erFerdig);
    if (niva && !sluttresultat(runder, rating).length) { toast('Ingen kamper er ført. Bruk Avbryt uten å lagre.'); return; }
    dialog(`<h2>Avslutte ${NAVN[sone]}?</h2>
      <p>${ferdig ? 'Alle rundene teller i resultatet.' : fort ? `Runde ${r.nr} er ikke ferdig. Kampene som er ført, teller${niva ? ' i ratingen' : ''}. ${niva && siste ? `Plasseringen blir fra runde ${siste.nr}.` : ''}` : `Runde ${r.nr} er ikke ført, og blir slettet.`}</p>
      ${niva ? '<p>Ny rating lagres for alle som har spilt.</p>' : ''}
      <button class="knapp fare" type="submit">Avslutt og vis resultatet</button>`, async () => {
      const naa = runderI(sone);
      await data.avsluttSone(tilstand.okt.id, sone, !ferdig && !fort && r.nr > 1 ? r.id : null, niva ? sluttresultat(naa, rating) : null);
      location.hash = RESULTAT[sone];
    });
  },
  avbrytSone: el => {
    const sone = el.dataset.id;
    dialog(`<h2>Avbryte uten å lagre?</h2>
      <p>${sone === 'teknikk' ? 'Banene i Teknikk' : `Alle rundene og poengene i ${NAVN[sone]}`} slettes${sone !== 'sosial' ? ', og ingen får ny rating' : ''}. Dette kan ikke angres. Påmeldingene beholdes, så du kan starte på nytt.</p>
      <button class="knapp fare" type="submit">Slett og avbryt</button>`, async () => {
      await data.avbrytSone(tilstand.okt.id, sone, runderI(sone).map(r => r.id));
      toast(`${NAVN[sone]} er avbrutt`);
      location.hash = '#styr';
    });
  },
  byttVelg: el => {
    const { id } = el.dataset, { valgt } = bytte;
    if (valgt && valgt !== id) bytte.til = byttSpillere(bytte.til, valgt, id);
    bytte.valgt = valgt ? null : id;
    tilstand.tegn();
  },
  byttLagre: async el => {
    const { sone, fra, til } = bytte;
    if (!await lagre(el, () => data.endreRunde(tilstand.okt.id, fra.id, r => lagreBytte(r, fra, til)))) return;
    toast('Banene er endret');
    location.hash = `#styr/${sone}`;
  },
};
