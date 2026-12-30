// Admin: det som skjer med en gang mens en runde pågår. En spiller går eller kommer, en bane stoppes, eller poengene endres.
// #gaar/id er valgene når en spiller må gå fra en bane i Nivåspill, og #flytt er forslaget til hvor de andre skal.
import { esc, topp, toast, dialog, lagre, brukerfeil } from './ui.js';
import { tilstand } from './tilstand.js';
import { data } from './data.js';
import { banetekst, utenRating } from './pamelding.js';
import { navn, og } from './skjerm-pamelding.js';
import { lag } from './skjerm-bane.js';
import { pluss } from './skjerm-niva.js';
import { velgInn } from './skjerm-endre.js';
import { NAVN, runderI, rating } from './neste-runde.js';
import { erFerdig, res, sammeOppsett } from './runde.js';
import { numreI } from './autobaner.js';
import { banerI, baneneNaa, gjenstar, settBaner, flytteliste, flyttAlle, settInn, rangering } from './nivaspill.js';
import { noeSpilt, nyPoeng, banerUt, nyeNumre, strykBaner, fyllAmericano } from './underveis.js';

const bareAdmin = tittel => `${topp(tittel, 'Bare for admin')}<p>Lås opp admin på forsiden for å se denne siden.</p>`;
/** Runden som pågår i aktiviteten, eller null når den ikke er i gang eller alt er ferdig. */
export const pagaende = sone => { const r = runderI(sone).at(-1); return tilstand.okt?.[sone]?.status === 'spiller' && r && !erFerdig(r) ? r : null; };
const felter = r => ({ kamper: r.kamper, hviler: r.hviler, resultat: r.resultat });
const ledige = (r, numre) => numre.filter(nr => !r.kamper.some(k => k.bane === nr));
const baneTil = (r, id) => baneneNaa(r).find(b => b.ider.includes(id));

/** De som er med i Nivåspill, men ikke står på en bane nå. */
export function venterNiva(r) {
  const paa = new Set(baneneNaa(r).flatMap(b => b.ider)), med = tilstand.pameldte.filter(p => p.sone === 'niva').map(p => p.id);
  return med.filter(id => !paa.has(id));
}

// ---------- En spiller går ----------
let gaarTil = {};   // { id: påmeldingen spilleren skal ha etterpå }. Tom når han meldes av

/** Åpner valgene for en som er på en bane i Nivåspill. valg er den nye påmeldingen når han bytter aktivitet. */
export function apneGaar(id, valg = null) {
  gaarTil = { [id]: valg };
  location.hash = `#gaar/${encodeURIComponent(id)}`;
}
async function meldUt(id) {
  if (tilstand.kart[id]) await data.meldPa(tilstand.okt.id, id, gaarTil[id] ?? null, navn);
  toast(gaarTil[id] ? `${navn(id)} har byttet aktivitet` : `${navn(id)} er meldt av`);
}

const kort = (tittel, tekst, knapp, best) => `<section class="kort stabel ${best ? 'anbefaltkort' : ''}"><div class="rad"><h3 class="vokser">${tittel}</h3>${best ? '<span class="brikke anbefalt">Anbefalt nå</span>' : ''}</div><p class="dempet liten">${tekst}</p>${knapp}</section>`;

export function gaar(id) {
  const tittel = 'Spiller går';
  if (!tilstand.admin) return bareAdmin(tittel);
  if (!tilstand.runder || !tilstand.spillere || !tilstand.pameldte) return `${topp(tittel, '')}<p class="laster">Henter …</p>`;
  const r = pagaende('niva'), b = r && baneTil(r, id);
  if (!b || !gjenstar(r, b.bane)) return `${topp(tittel, 'Nivåspill', '#styr/niva')}<p>${esc(navn(id))} har ingen kamper igjen i denne runden.</p><a class="knapp" href="#styr/niva">Styr Nivåspill</a>`;
  const n = b.kamper.filter(k => res(r, k)).length, igjen = b.kamper.length - n, resten = b.ider.filter(x => x !== id), venter = venterNiva(r).filter(x => x !== id), fem = b.ider.length === 5;
  const { baner } = flytteliste(r, b.bane, id, rating), nye = fem ? settBaner(r, { [b.bane]: resten }).kamper.filter(k => k.bane === b.bane).length - n : 0;
  const best = venter.length ? 'inn' : fem ? 'fire' : baner.length ? 'flytt' : 'stryk', hoved = x => (best === x ? 'hoved' : '');
  return `${topp(gaarTil[id] ? `${navn(id)} bytter` : `${navn(id)} går`, `Bane ${b.bane}, runde ${r.nr}`, '#pameldte')}
  <p>${n ? `${n} av ${b.kamper.length} kamper er spilt, og ${n === 1 ? 'den' : 'de'} blir stående. Hva skal skje med resten?` : 'Ingen kamper er spilt på banen. Hva skal skje?'}</p>
  ${kort('Sett inn en annen', `Den nye tar plassen på banen. De andre banene merker ingenting.<br><span class="${venter.length ? '' : 'varsel'}">Venter nå: ${venter.length ? lag(venter) : 'ingen'}</span>`, `<button class="knapp ${hoved('inn')}" data-gjor="gaarInn" data-id="${esc(id)}">Velg spiller</button>`, best === 'inn')}
  ${fem ? kort('De fire andre spiller videre', `${lag(resten)} får ${nye === 1 ? 'én ny kamp' : `${nye} nye kamper`} seg imellom.`, `<button class="knapp ${hoved('fire')}" data-gjor="gaarFire" data-id="${esc(id)}">Fortsett med fire</button>`, best === 'fire')
    : `${baner.length ? kort('Flytt de tre andre', `${lag(resten)} går inn på hver sin bane med plass. Bane ${b.bane} blir ledig.${baner.length < 3 ? ` Det er bare plass på ${baner.length === 1 ? 'én bane' : 'to baner'}, så resten venter til neste runde.` : ''}`, `<button class="knapp ${hoved('flytt')}" data-gjor="gaarFlytt" data-id="${esc(id)}">Se forslaget</button>`, best === 'flytt') : ''}
      ${kort('Stryk kampene', `${lag(resten)} venter til neste runde.`, `<button class="knapp ${hoved('stryk')}" data-gjor="gaarStryk" data-id="${esc(id)}">Stryk ${igjen === 1 ? 'kampen' : `${igjen} kamper`}</button>`, best === 'stryk')}`}`;
}

// ---------- Flytte dem som er igjen ----------
// utkast: { fra, bane, ut, spillere, baner, valg, utfor }. utfor(flytt) lagrer, der flytt(runde) gir runden etterpå.
let utkast = null;

export function apneFlytt(bane, ut, utfor) {
  const fra = pagaende('niva');
  utkast = { fra, bane, ut, ...flytteliste(fra, bane, ut, rating), utfor };
  location.hash = '#flytt';
}

export function flytt() {
  if (!tilstand.admin) return bareAdmin('Flytt spillerne');
  const r = utkast && pagaende('niva');
  if (!r || r.id !== utkast.fra.id) return `${topp('Flytt spillerne', '', '#styr')}<p>Det er ingen å flytte nå.</p><a class="knapp" href="#styr">Styr treningen</a>`;
  // Kommer det et resultat eller en annen endring, regnes forslaget ut på nytt.
  if (r !== utkast.fra) {
    const ny = flytteliste(r, utkast.bane, utkast.ut, rating), samme = sammeOppsett(r, utkast.fra) && ny.baner.join() === utkast.baner.join();
    Object.assign(utkast, { fra: r }, samme ? {} : ny);
    if (!samme) toast('Banene er endret, så forslaget er laget på nytt');
  }
  const { bane, spillere, valg, ut } = utkast, etter = flyttAlle(r, bane, valg), rang = Object.fromEntries(rangering(r, banerI(r).find(b => b.bane === bane), rating).map(x => [x.id, x]));
  const om = til => {
    if (!til) return 'Venter til neste runde, og beholder plassen sin.';
    const k = etter.kamper.filter(x => x.bane === til), n = k.filter(x => res(etter, x)).length, nye = k.length - n, sum = k.at(-1).poeng;
    return `${n ? `${n} ${n === 1 ? 'kamp' : 'kamper'} er spilt der.` : 'Ingen kamper er spilt der.'} ${n ? 'Resten' : 'Det'} blir ${nye} ${nye === 1 ? 'ny kamp' : 'nye kamper'}${r.format === 'best3' ? '' : ` til ${sum}`}.`;
  };
  return `${topp(ut ? 'Flytt de tre andre' : `Bane ${bane} stoppes`, `Bane ${bane}, runde ${r.nr}`, ut ? `#gaar/${encodeURIComponent(ut)}` : '#baner')}
  <p>Den beste går til den øverste banen. Trykk på en bane for å endre.</p>
  ${spillere.map(id => `<section class="kort"><div class="rad"><div class="vokser"><strong>${esc(navn(id))}</strong><div class="dempet liten">${rang[id].seire} ${rang[id].seire === 1 ? 'seier' : 'seire'}, ${pluss(rang[id].diff)}</div></div>
    <button class="knapp smal nivatekst" data-gjor="flyttVelg" data-id="${esc(id)}">${valg[id] ? `Bane ${valg[id]}` : 'Venter'} ▾</button></div><p class="dempet liten">${om(valg[id])}</p></section>`).join('')}
  <p class="dempet liten">Alle spilte kamper blir stående${utenRating(tilstand.okt) ? '' : ' og teller i ratingen'}. På den nye banen er det bare kampene der som teller for opprykk.</p>
  <div class="bunn"><button class="knapp hoved" data-gjor="flyttLagre">Flytt spillerne</button></div>`;
}

// ---------- En spiller kommer ----------
const varsle = inn => {
  const per = Object.entries(inn);
  if (per.length) toast(per.map(([id, bane]) => `${navn(id)} er satt inn på bane ${bane}`).join('. '));
};
/** Setter inn nye spillere med en gang der det er plass. ider er dem admin nettopp har meldt på. Feiler det, er de med fra neste runde. */
export async function settInnNye(ider) {
  const { okt, admin } = tilstand;
  if (!admin || !okt) return;
  try {
    const niva = pagaende('niva'), nye = ider.filter(id => niva && !baneTil(niva, id));
    if (nye.length) {
      let inn = {};
      await data.endreRunde(okt.id, niva.id, naa => { const s = settInn(naa, nye, ledige(naa, numreI(okt).niva)); ({ inn } = s); return felter(s.runde); });
      varsle(inn);
    }
  } catch (e) { console.warn('[Open Play] Den nye ble ikke satt inn, og er med fra neste runde:', e); }
}
/** Det samme i Americano: bare når en ledig bane kan fylles med fire som hviler eller er nye. */
export async function settInnAmericano(ider) {
  const { okt, admin, pameldte } = tilstand, r = pagaende('sosial');
  if (!admin || !r) return;
  const med = [...pameldte.filter(p => p.sone === 'sosial'), ...ider.filter(id => !pameldte.some(p => p.id === id && p.sone === 'sosial')).map(id => ({ id, med: [] }))];
  const proev = naa => fyllAmericano(naa, med, runderI('sosial').slice(0, -1), numreI(okt).sosial, okt.dynamisk ? r.poeng : okt.format.poengSosial, okt.delt ? okt.grupper ?? [] : null);
  if (!Object.keys(proev(r).inn).length) return;
  try {
    let inn = {};
    await data.endreRunde(okt.id, r.id, naa => { const s = proev(naa); ({ inn } = s); return felter(s.runde); });
    varsle(inn);
  } catch (e) { console.warn('[Open Play] Den nye ble ikke satt inn, og er med fra neste runde:', e); }
}

// ---------- Baner og poeng ----------
/** Lagrer nye baner og poeng mens noe pågår, og tar dem i bruk med en gang. ny: { f, format, grupper }. etter() kjøres når alt er lagret. */
export async function endreNaa(el, { f, format, grupper }, etter) {
  const { okt } = tilstand, naa = numreI(okt), niva = pagaende('niva'), sosial = pagaende('sosial');
  const ut = Object.fromEntries(Object.keys(naa).map(s => [s, banerUt(s, naa[s], naa[s].length - (f[s] ?? 0), { niva, sosial }[s] ?? null, okt[s]?.grupper)]));
  const banenr = nyeNumre(okt, f, ut);
  const stopp = niva ? ut.niva.filter(nr => baneneNaa(niva).some(b => b.bane === nr) && gjenstar(niva, nr)) : [];
  if (stopp.length > 1) { toast('Ta bort én bane om gangen i Nivåspill, så du kan velge hvor spillerne skal.'); return; }
  const strykes = sosial ? ut.sosial.filter(nr => sosial.kamper.some(k => k.bane === nr && !res(sosial, k))) : [];
  const nyttFormat = format.niva !== okt.format.niva, formatNaa = nyttFormat && niva && !noeSpilt(niva);
  const nivaPoeng = niva && (formatNaa || (!nyttFormat && format.niva === 'poeng' && format.poengNiva !== okt.format.poengNiva));
  const sosialPoeng = sosial && !okt.dynamisk && format.poengSosial !== okt.format.poengSosial, blandet = sosialPoeng && noeSpilt(sosial) && sosial.kamper.some(k => !res(sosial, k) && !strykes.includes(k.bane));

  const lagreAlt = async (poengNaa, flytting) => {
    let inn = {};
    if (niva && (nivaPoeng || flytting || ledige(niva, banenr.niva).length)) {
      await data.endreRunde(okt.id, niva.id, r => {
        let x = flytting ? flytting(r) : r;
        if (nivaPoeng) x = { ...x, ...nyPoeng(x, format.poengNiva), ...(formatNaa ? { format: format.niva } : {}) };
        const s = settInn(x, venterNiva(x), ledige(x, banenr.niva));
        inn = { ...inn, ...s.inn };
        return { ...felter(s.runde), ...(nivaPoeng ? { poeng: x.poeng, summer: x.summer } : {}), ...(formatNaa ? { format: format.niva } : {}) };
      });
    }
    if (sosial && (sosialPoeng || strykes.length || ledige(sosial, banenr.sosial).length)) {
      await data.endreRunde(okt.id, sosial.id, r => {
        let x = strykBaner(r, strykes);
        const med = tilstand.pameldte.filter(p => p.sone === 'sosial'), bytt = sosialPoeng && poengNaa;
        if (bytt) x = { ...x, ...nyPoeng(x, format.poengSosial) };
        const s = fyllAmericano(x, med, runderI('sosial').slice(0, -1), banenr.sosial, bytt ? format.poengSosial : x.poeng, okt.delt ? grupper ?? [] : null);
        inn = { ...inn, ...s.inn };
        return { ...felter(s.runde), ...(bytt ? { poeng: x.poeng, summer: x.summer } : {}) };
      });
    }
    await data.lagreOkt(okt.id, { format, fordeling: f, banenr, ...(grupper ? { grupper } : {}) });
    if (Object.keys(inn).length) varsle(inn);
    else toast(nyttFormat && niva && !formatNaa ? 'Lagret. Det nye kampformatet i Nivåspill gjelder fra neste runde' : 'Lagret');
  };
  // Er det en bane i Nivåspill som stoppes, bekrefter admin først hvor spillerne skal.
  const videre = async poengNaa => {
    if (stopp.length) { apneFlytt(stopp[0], null, async flytting => { await lagreAlt(poengNaa, flytting); etter(); }); return; }
    await lagreAlt(poengNaa);
    etter();
  };
  if (!blandet && !strykes.length) { await lagre(el, () => videre(true)); return; }
  const spilt = sosial.kamper.filter(k => res(sosial, k)).map(k => k.bane), mangler = sosial.kamper.filter(k => !res(sosial, k) && !strykes.includes(k.bane)).map(k => k.bane);
  dialog(`<h2>${blandet ? 'Når skal det gjelde?' : `Stoppe ${banetekst(strykes).toLowerCase()}?`}</h2>
    ${strykes.length ? `<p>${banetekst(strykes)} har ikke fått resultat. Kampen strykes, og alle fire får hvilepoeng.</p>` : ''}
    ${blandet ? `<p>${banetekst(spilt)} har spilt runde ${sosial.nr} til ${sosial.poeng}. ${banetekst(mangler)} har ikke fått resultat.</p>
      <p>Endrer du nå, får de på ${banetekst(mangler).toLowerCase()} ${format.poengSosial < okt.format.poengSosial ? 'færre' : 'flere'} poeng å spille om enn de andre.</p>
      <button class="knapp hoved" type="submit" value="naa">Nå</button><button class="knapp" type="submit" value="neste">Fra neste runde</button>`
    : '<button class="knapp fare" type="submit" value="naa">Stopp og lagre</button>'}`, (_, knapp) => videre(knapp?.value !== 'neste'));
}

/** Beskjeden på banesiden når admin har endret noe på banen. kamper er dem på banen. */
export function endringsvarsel(r, kamper, ider, meg) {
  const apne = kamper.filter(k => !res(r, k)), samle = felt => [...new Set(apne.flatMap(k => k[felt] ?? []))], ny = samle('ny'), gikk = samle('gikk'), poeng = apne.find(k => k.fraPoeng && k.fraPoeng !== k.poeng);
  const boks = (tittel, tekst) => `<section class="kort varselkort"><h3>${tittel}</h3><p class="liten">${tekst}</p></section>`;
  const n = kamper.length - apne.length, sum = apne[0]?.poeng;
  const tittel = ny.includes(meg) ? `Du er ny på bane ${apne[0]?.bane}` : ny.length && gikk.length ? `${lag(ny)} er inne for ${lag(gikk)}` : ny.length ? `${lag(ny)} er ny på banen` : gikk.length ? `${lag(gikk)} har gått` : '';
  return `${tittel ? boks(tittel, `Dere er ${ider.length === 5 ? 'fem' : 'fire'} nå. ${n ? `${n === 1 ? 'Kampen som er spilt, blir' : 'Kampene som er spilt, blir'} stående. Resten er laget på nytt` : 'Kampene er laget på nytt'}${r.format === 'best3' ? '' : `, til ${sum} poeng`}.`) : ''}
    ${poeng && r.format !== 'best3' ? boks('Admin har endret poengene', `Spill til ${poeng.poeng} poeng nå, ikke ${poeng.fraPoeng}.`) : ''}`;
}

// ---------- Knapper ----------
export const underveisValg = {
  gaarInn: el => { const { id } = el.dataset; try { velgInn('niva', id, gaarTil[id] ?? null); } catch (e) { toast(e.message); } },
  gaarFire: async el => {
    const { id } = el.dataset, r = pagaende('niva');
    if (!await lagre(el, async () => {
      await data.endreRunde(tilstand.okt.id, r.id, naa => { const b = baneTil(naa, id); return felter(settBaner(naa, { [b.bane]: b.ider.filter(x => x !== id) })); });
      await meldUt(id);
    })) return;
    location.hash = '#styr/niva';
  },
  gaarStryk: async el => {
    const { id } = el.dataset, r = pagaende('niva');
    if (!await lagre(el, async () => {
      await data.endreRunde(tilstand.okt.id, r.id, naa => { const b = baneTil(naa, id); return felter(settBaner(naa, { [b.bane]: b.ider.filter(x => x !== id) }, { stryk: b.bane })); });
      await meldUt(id);
    })) return;
    location.hash = '#styr/niva';
  },
  gaarFlytt: el => {
    const { id } = el.dataset, r = pagaende('niva');
    apneFlytt(baneTil(r, id).bane, id, async flytting => {
      await data.endreRunde(tilstand.okt.id, r.id, naa => felter(flytting(naa)));
      await meldUt(id);
      location.hash = '#styr/niva';
    });
  },
  flyttVelg: el => {
    const { id } = el.dataset, { baner, valg } = utkast;
    const form = dialog(`<h2>${esc(navn(id))}</h2><p>Hvilken bane skal ${esc(navn(id).split(' ')[0])} til?</p>
      ${[...baner, null].filter(b => b !== valg[id]).map(b => `<button class="knapp" type="button" data-til="${b ?? ''}">${b ? `Bane ${b}` : 'Vent til neste runde'}</button>`).join('')}`, () => {});
    form.querySelectorAll('[data-til]').forEach(k => { k.onclick = () => {
      const til = Number(k.dataset.til) || null, annen = til && Object.keys(valg).find(x => valg[x] === til);
      // Det er bare plass til én på hver bane, så står noen der, bytter de.
      if (annen) valg[annen] = valg[id];
      valg[id] = til;
      document.getElementById('dialog').close();
      tilstand.tegn();
    }; });
  },
  flyttLagre: el => {
    const { fra, bane, valg, utfor } = utkast;
    return lagre(el, () => utfor(naa => {
      if (!sammeOppsett(naa, fra)) throw brukerfeil('Banene er endret av noen andre. Se på forslaget igjen.');
      return flyttAlle(naa, bane, valg);
    }));
  },
};
