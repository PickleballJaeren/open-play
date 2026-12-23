// Admin: starte, styre og avslutte Sosial Americano.
import { esc, topp, toast, dialog, ikon, lagre, brukerfeil } from './ui.js';
import { tilstand } from './tilstand.js';
import { data } from './data.js';
import { banenumre, banetekst } from './pamelding.js';
import { navn, og } from './skjerm-pamelding.js';
import { kampliste } from './skjerm-bane.js';
import { sekunder, trekk, hindring } from './neste-runde.js';
import { erFerdig, avsluttRunde, byttSpillere, lagreBytte } from './americano.js';

const bareAdmin = tittel => `${topp(tittel, 'Bare for admin')}<p>Lås opp admin på forsiden for å se denne siden.</p>`;
const lenke = (href, tekst, under) => `<a class="valg" href="${href}"><span class="vokser"><strong>${tekst}</strong><br><span class="dempet liten">${under}</span></span>${ikon('videre')}</a>`;

export function styr() {
  const { admin, okt, runder, pameldte } = tilstand;
  if (!admin) return bareAdmin('Styr treningen');
  if (okt === null) return `${topp('Styr treningen', 'Admin')}<p>Ingen trening er åpnet.</p>`;
  if (!okt || !runder || !pameldte) return `${topp('Styr treningen', 'Admin')}<p class="laster">Henter …</p>`;
  const antall = pameldte.filter(p => p.sone === 'sosial').length, r = runder.at(-1), nei = hindring();
  if (!okt.sosial || !r) {
    return `${topp('Styr treningen', 'Admin')}
    <section class="kort stabel"><h2 class="sosialtekst">Sosial Americano</h2>
      <p>${antall} ${antall === 1 ? 'spiller' : 'spillere'}${okt.fordeling?.sosial ? `, ${banetekst(banenumre(okt.fordeling).sosial).toLowerCase()}` : ''}, ${okt.format.poengSosial} poeng per kamp.</p>
      ${nei ? `<p class="varsel">${nei}</p>` : '<p class="dempet">Når du starter, trekkes kampene og påmeldingen stenges for alle aktivitetene. Etterpå kan du fortsatt melde på dem som kommer sent.</p>'}
      <button class="knapp hoved" data-gjor="startSosial" ${nei ? 'disabled' : ''}>Start runde 1</button></section>
    ${lenke('#pameldte', 'Påmeldte', 'Meld på, flytt eller meld av')}${lenke('#baner', 'Fordel baner', 'Baner og poeng per kamp')}`;
  }
  if (okt.sosial.status === 'ferdig') {
    return `${topp('Styr treningen', 'Admin')}<section class="kort stabel"><h2 class="sosialtekst">Sosial Americano</h2><p>Avsluttet etter ${runder.length} ${runder.length === 1 ? 'runde' : 'runder'}.</p>
      <a class="knapp hoved" href="#stilling">Se resultatet</a><button class="knapp" data-gjor="gjenapne">Spill videre</button></section>
      <p class="dempet liten">Resultatet er synlig til du avslutter treningen under Endre treningen.</p>`;
  }
  const ferdig = erFerdig(r), igjen = r.kamper.filter(k => !r.resultat[k.bane]).map(k => k.bane), klar = r.kamper.filter(k => r.resultat[k.bane]).map(k => k.bane);
  const status = ferdig ? (sekunder() !== null ? `Alle er ferdige. Runde ${r.nr + 1} starter om <span id="nedtelling">${sekunder()}</span> sek.`
    : okt.sosial.siste ? 'Siste runde er ferdig. Trykk Avslutt når dere er klare.' : `<span class="varsel">${nei ?? ''}</span>`)
    : `${klar.length ? `${banetekst(klar)} er ferdig. ` : ''}${banetekst(igjen)} spiller.${okt.sosial.siste ? ' Dette er siste runde.' : ' Neste runde starter av seg selv.'}`;
  return `${topp('Styr treningen', `Sosial Americano, runde ${r.nr}`)}
  <p>${status}</p>${kampliste(r)}
  ${ferdig ? (nei || okt.sosial.siste ? '' : '<button class="knapp" data-gjor="nesteNaa">Start neste runde nå</button>') : '<button class="knapp" data-gjor="avsluttRunden">Avslutt runden nå</button>'}
  <label class="kryss kort"><input type="checkbox" data-gjor="sisteRunde" ${okt.sosial.siste ? 'checked' : ''}><span>Dette er siste runde</span></label>
  <div class="stabel">${lenke('#pameldte', 'Spillere', 'Legg til eller ta ut. Gjelder fra neste runde')}
    ${ferdig ? '' : lenke('#bytt', 'Bytt om på banene', 'Bytt plass på to spillere i denne runden')}
    ${lenke('#baner', 'Baner og poeng per kamp', 'Gjelder fra neste runde')}
    ${lenke('#stilling', 'Stillingen og tidligere runder', 'Trykk på en kamp for å rette den')}</div>
  <div class="bunn"><button class="knapp fare" data-gjor="avsluttSosial">Avslutt Sosial Americano</button>
    <button class="knapp fare" data-gjor="avbrytSosial">Avbryt uten å lagre</button></div>`;
}

// ---------- Bytte om ----------
let bytte = null;

export function bytt(_, ny) {
  const { admin, runder } = tilstand;
  if (!admin) return bareAdmin('Bytt om på banene');
  const r = runder?.at(-1);
  if (!r) return `${topp('Bytt om på banene', '', '#styr')}<p>Ingen runde pågår.</p>`;
  if (ny || bytte?.fra.id !== r.id) bytte = { fra: r, til: r, valgt: null };
  const { fra, til, valgt } = bytte;
  const knapp = id => `<button class="valg byttvalg" data-gjor="byttVelg" data-id="${esc(id)}" aria-pressed="${id === valgt}">${esc(navn(id))}</button>`;
  return `${topp('Bytt om på banene', `Runde ${r.nr}`, '#styr')}
  <p class="dempet">${valgt ? `Trykk på den som skal bytte plass med ${esc(navn(valgt))}.` : 'Trykk på to spillere for å la dem bytte plass.'}</p>
  ${til.kamper.map((k, i) => {
    const endret = [...k.a, ...k.b].join() !== [...fra.kamper[i].a, ...fra.kamper[i].b].join();
    return `<section class="stabel"><div class="rad"><h2 class="vokser">Bane ${k.bane}</h2>${endret ? `<span class="varsel liten">${r.resultat[k.bane] ? 'Poengene må føres på nytt' : 'Endret'}</span>` : ''}</div>
      <div class="tolag">${k.a.map(knapp).join('')}</div><p class="dempet liten midt">mot</p><div class="tolag">${k.b.map(knapp).join('')}</div></section>`;
  }).join('')}
  ${til.hviler.length ? `<section class="stabel"><h2>Hviler</h2><div class="tolag">${til.hviler.map(knapp).join('')}</div></section>` : ''}
  <div class="bunn"><button class="knapp hoved" data-gjor="byttLagre" ${til === fra ? 'disabled' : ''}>Lagre</button></div>`;
}

// ---------- Knapper ----------
const sosial = felter => data.lagreOkt(tilstand.okt.id, { sosial: { ...tilstand.okt.sosial, ...felter } });

export const styrValg = {
  startSosial: el => lagre(el, async () => {
    const runde = trekk();
    if (!runde) throw brukerfeil(hindring() ?? 'Parene og gruppene går ikke opp på banene. Flytt en spiller til Miks meg.');
    await data.startSosial(tilstand.okt.id, runde);
    toast('Runde 1 er i gang');
  }),
  nesteNaa: el => lagre(el, async () => {
    const runde = trekk();
    if (!runde) throw brukerfeil(hindring() ?? 'Parene og gruppene går ikke opp på banene. Flytt en spiller til Miks meg.');
    await data.nesteRunde(tilstand.okt.id, runde);
  }),
  sisteRunde: async el => { if (!await lagre(el, () => sosial({ siste: el.checked }))) tilstand.tegn(); },
  gjenapne: el => lagre(el, () => sosial({ status: 'spiller', siste: false })),
  avsluttRunden: () => {
    const r = tilstand.runder.at(-1), apne = r.kamper.filter(k => !r.resultat[k.bane]);
    dialog(`<h2>Avslutt runde ${r.nr} nå</h2><p>Skriv inn stillingen slik den er. Lar du begge feltene stå tomme, blir kampen strøket, og alle fire får hvilepoeng.</p>
      <div class="rull stabel">${apne.map(k => `<fieldset class="tolag"><legend>Bane ${k.bane}</legend>${['a', 'b'].map(l => `<div><label for="${l}${k.bane}">${esc(og(k[l].map(navn)))}</label><input id="${l}${k.bane}" class="tallfelt" inputmode="numeric" maxlength="2" autocomplete="off"></div>`).join('')}</fieldset>`).join('')}</div>
      <button class="knapp fare" type="submit">Avslutt runden</button>`, async f => {
      const tall = v => (/^\d+$/.test(v.trim()) ? Number(v) : NaN);
      const s = Object.fromEntries(apne.map(k => {
        const [a, b] = [f[`a${k.bane}`].value, f[`b${k.bane}`].value];
        return [k.bane, a.trim() || b.trim() ? { a: tall(a), b: tall(b) } : null];
      }));
      await data.endreRunde(tilstand.okt.id, r.id, naa => avsluttRunde(naa, s));
      toast(`Runde ${r.nr} er avsluttet`);
    });
  },
  avsluttSosial: () => {
    const r = tilstand.runder.at(-1), ferdig = erFerdig(r), fort = Object.keys(r.resultat).length;
    dialog(`<h2>Avslutte Sosial Americano?</h2>
      <p>${ferdig ? 'Alle rundene teller i resultatet.' : fort ? `Runde ${r.nr} er ikke ferdig. Bare kampene som er ført, teller.` : `Runde ${r.nr} er ikke ført, og blir slettet.`}</p>
      <button class="knapp fare" type="submit">Avslutt og vis resultatet</button>`, async () => {
      await data.avsluttSosial(tilstand.okt.id, !ferdig && !fort && r.nr > 1 ? r.id : null);
      location.hash = '#stilling';
    });
  },
  avbrytSosial: () => dialog(`<h2>Avbryte uten å lagre?</h2>
    <p>Alle rundene og poengene i Sosial Americano slettes. Dette kan ikke angres. Påmeldingene beholdes, så du kan starte på nytt.</p>
    <button class="knapp fare" type="submit">Slett og avbryt</button>`, async () => {
    await data.avbrytSosial(tilstand.okt.id, tilstand.runder.map(r => r.id));
    toast('Sosial Americano er avbrutt');
  }),
  byttVelg: el => {
    const { id } = el.dataset, { valgt } = bytte;
    if (valgt && valgt !== id) bytte.til = byttSpillere(bytte.til, valgt, id);
    bytte.valgt = valgt ? null : id;
    tilstand.tegn();
  },
  byttLagre: async el => {
    const { fra, til } = bytte;
    if (!await lagre(el, () => data.endreRunde(tilstand.okt.id, fra.id, r => lagreBytte(r, fra, til)))) return;
    toast('Banene er endret');
    location.hash = '#styr';
  },
};
