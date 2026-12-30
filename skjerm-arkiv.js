// Tidligere treninger med resultater, for alle. Bare admin kan slette, én om gangen eller alle.
import { esc, topp, toast, dialogSlett, ikon, feiltekst } from './ui.js';
import { tilstand } from './tilstand.js';
import { data } from './data.js';
import { hentMeg } from './lager.js';
import { OVELSER, finn, sonenavn, datotekst, klokke, utenRating } from './pamelding.js';
import { navn } from './skjerm-pamelding.js';
import { testnavn } from './tester.js';
import { pluss } from './skjerm-niva.js';
import { flestPoeng } from './skjerm-dynamisk.js';
import { stillinger } from './nivagrupper.js';
import { medPlass } from './teknikk.js';

const VARER = 10 * 60 * 1000;   // spillerne får listen fra minnet så lenge, så databasen leses sjeldnere
let liste = null, runder = {}, feil = null, hentet = {};
const underveis = new Set();   // det som hentes nå, så det ikke hentes flere ganger når skjermen tegnes på nytt

async function hent(hva, jobb) {
  if (underveis.has(hva)) return;
  underveis.add(hva);
  feil = null;
  try { await jobb(); } catch (e) { feil = feiltekst(e); }
  underveis.delete(hva);
  tilstand.tegn();
}
const ute = () => tilstand.kvelder?.map(k => k.okt.id).join();
const hentListe = () => hent('liste', async () => {
  liste = (await data.hentArkiv()).sort((a, b) => (a.dato + a.fra < b.dato + b.fra ? 1 : -1));
  hentet = { tid: Date.now(), okt: ute() };
});

const dag = o => `${datotekst(o.dato)} ${o.dato.slice(0, 4)}`;
/** Begge delene av samme kveld står samlet. id er del 1, også når den andre delen ikke er avsluttet ennå. */
function kvelder() {
  const k = new Map();
  for (const o of liste) { const id = o.kveld ?? o.id; k.set(id, [...(k.get(id) ?? []), o]); }
  return [...k].map(([id, deler]) => ({ ...deler[0], id, deler: deler.sort((a, b) => (a.del ?? 1) - (b.del ?? 1)) }));
}
/** Det som kan slettes. En kveld der del 2 ikke er avsluttet, blir stående. */
const pagar = id => !!tilstand.kvelder?.some(k => k.id === id);
const ferdige = () => kvelder().filter(k => !pagar(k.id));
const antall = n => `${n} ${n === 1 ? 'trening' : 'treninger'}`;
const spilt = o => ['niva', 'sosial', 'teknikk', 'test'].filter(s => o[s]);
const rad = (plass, id, tall, mer) => `<li class="${id === hentMeg() ? 'meg' : ''}">${plass === null ? '' : `<span class="tall dempet">${plass}</span>`}<span class="vokser">${esc(navn(id))}</span><span class="tall">${tall}</span>${mer === undefined ? '' : `<span class="tall endring ${mer > 0 ? 'opp' : mer < 0 ? 'ned' : 'dempet'}">${pluss(mer)}</span>`}</li>`;
const del = (sone, tittel, rader) => `<section class="stabel"><h2 class="${sone}tekst">${tittel}</h2>${rader.length ? `<ol class="stilling">${rader.join('')}</ol>` : '<p class="dempet">Ingen resultater.</p>'}</section>`;

export function arkiv(id, ny) {
  const tilbake = id ? '#arkiv' : '#hjem';
  if (ny) feil = null;
  // Er en trening avsluttet siden sist, hentes listen på nytt med en gang. Admin får alltid en fersk liste.
  if (ny && !id && (tilstand.admin || Date.now() - hentet.tid > VARER || hentet.okt !== ute())) liste = null;
  // Spillerlisten kommer først når telefonen er logget inn. Før det gir databasen ikke tilgang.
  if (tilstand.alle && !liste && !feil) hentListe();
  if (feil) return `${topp('Tidligere treninger', '', tilbake)}<p class="varsel">${esc(feil)}</p><button class="knapp" data-gjor="arkivIgjen">Prøv igjen</button>`;
  if (!liste || !tilstand.alle) return `${topp('Tidligere treninger', '', tilbake)}<p class="laster">Henter …</p>`;
  if (id) return detaljer(id);
  const alle = kvelder(), kan = tilstand.admin && tilstand.kvelder ? ferdige().length : 0;
  return `${topp('Tidligere treninger', antall(alle.length))}
  <ul class="liste">${alle.map(o => `<li><a class="valg" href="#arkiv/${encodeURIComponent(o.id)}"><span class="vokser"><strong>${dag(o)}</strong><br><span class="dempet liten">${[...new Set(o.deler.flatMap(d => spilt(d).map(s => sonenavn(s, d))))].join(', ') || 'Ingen aktivitet ble startet'}</span></span>${ikon('videre')}</a></li>`).join('') || '<li class="dempet">Ingen treninger er avsluttet ennå.</li>'}</ul>
  ${kan > 1 ? '<div class="bunn"><button class="knapp fare" data-gjor="slettAlle">Slett alle</button></div>' : ''}`;
}

function detaljer(id) {
  const kveld = kvelder().find(x => x.id === id);
  if (!kveld) return `${topp('Tidligere treninger', '', '#arkiv')}<p>Fant ikke treningen. Den kan være slettet.</p>`;
  const spilte = kveld.deler.filter(o => spilt(o).length), naa = pagar(id);
  return `${topp(dag(kveld), `${klokke(kveld.fra)}–${klokke(kveld.til)}`, '#arkiv')}
  ${spilte.map(o => `${kveld.deler.length > 1 || naa ? `<h2 class="deltittel">Del ${o.del ?? 1}</h2>` : ''}${resultater(o)}`).join('') || '<p>Ingen aktivitet ble startet.</p>'}
  ${naa ? '<p class="dempet">Del 2 pågår. Resultatene kommer her når kvelden er ferdig.</p>' : ''}
  ${tilstand.admin && !naa ? `<div class="bunn"><button class="knapp fare" data-gjor="slettTrening" data-id="${esc(id)}">Slett treningen</button></div>` : ''}`;
}
/** Dynamisk Americano: hvem som fikk flest poeng i alle rundene til sammen. */
function heleKvelden(o, r) {
  const mest = o.dynamisk && flestPoeng(r);
  return mest ? `<p class="dempet">Tabellen gjelder finalerundene. Flest poeng hele kvelden: ${esc(mest.ider.map(navn).join(' og '))}, ${mest.poeng}</p>` : '';
}
function resultater(o) {
  const { id } = o;
  if (o.sosial && !runder[id]) hent(id, async () => { runder[id] = await data.hentRunder(id); });
  const sosiale = runder[id]?.filter(r => r.sone === 'sosial');
  return `${o.niva ? del('niva', utenRating(o) ? 'Nivåspill, uten rating' : 'Nivåspill', (o.niva.resultat ?? []).map(r => (utenRating(o) ? rad(r.plass, r.id, '') : rad(r.plass, r.id, r.til, r.til - r.fra)))) : ''}
  ${o.sosial ? (sosiale ? stillinger(sosiale, o).map(({ navn: gruppe, liste: l }) => del('sosial', gruppe ? `${sonenavn('sosial', o)}, ${gruppe.toLowerCase()}` : sonenavn('sosial', o), l.map(x => rad(x.plass, x.id, x.poeng)))).join('') + heleKvelden(o, sosiale) : '<p class="laster">Henter …</p>') : ''}
  ${o.teknikk ? [...new Set((o.teknikk.resultat ?? []).map(r => r.ovelse))].map(ov => del('teknikk', `Teknikk: ${finn(OVELSER, ov).navn}`, o.teknikk.resultat.filter(r => r.ovelse === ov).map(r => rad(null, r.id, medPlass(o.teknikk.grupper?.find(g => g.ovelse === ov), r.slutt), r.til - r.fra)))).join('') || del('teknikk', 'Teknikk', []) : ''}
  ${o.test ? `<section class="stabel"><h2 class="testtekst">Ferdighetstest</h2><p class="dempet">${testnavn(o.tester)}. Resultatene ligger i profilen til hver spiller.</p>
    <ul class="stilling">${(o.test.grupper ?? []).flatMap(g => g.spillere).sort((a, b) => navn(a).localeCompare(navn(b), 'nb')).map(x => `<li>${tilstand.spillere.some(s => s.id === x) ? `<a class="lenketekst" href="#profiltester/${encodeURIComponent(x)}">${esc(navn(x))}</a>` : esc(navn(x))}</li>`).join('')}</ul></section>` : ''}`;
}

/** Sletter begge delene av en kveld, og tar dem ut av listen. */
async function slettKveld(o) {
  for (const d of o.deler) {
    await data.slettTrening(d.id);
    liste = liste.filter(x => x.id !== d.id);
  }
}

export const arkivValg = {
  arkivIgjen: () => { runder = {}; hentListe(); },
  slettTrening: el => {
    const o = kvelder().find(x => x.id === el.dataset.id);
    dialogSlett(`<h2>Slette ${esc(datotekst(o.dato).toLowerCase())}?</h2>
      <p>Treningen forsvinner fra arkivet og fra profilene til spillerne. Ratingen deres endres ikke.${o.deler.some(d => d.test) ? ' Ferdighetstestene beholdes i Min utvikling.' : ''}</p>`, 'Slett treningen', async () => {
      await slettKveld(o);
      toast('Treningen er slettet');
      location.hash = '#arkiv';
    });
  },
  slettAlle: () => {
    const n = ferdige().length;
    dialogSlett(`<h2>Slette ${antall(n)}?</h2>
      <p>Alle de tidligere treningene forsvinner fra arkivet, og historikken fra Nivåspill og Teknikk forsvinner fra profilene til spillerne. Kopiene under Legg ut flere blir også borte.</p>
      <p>Ratingen og ferdighetstestene beholdes. Treninger som er lagt ut eller pågår, blir stående.</p>
      <p class="dempet" id="sletter" role="status"></p>`, `Slett alle ${n}`, async form => {
      const igjen = ferdige(), status = form.querySelector('#sletter');
      // Én om gangen. Ryker nettet, er resten urørt, og et nytt trykk fortsetter der det stoppet.
      try {
        for (const [i, o] of igjen.entries()) { status.textContent = `Sletter ${i + 1} av ${igjen.length} …`; await slettKveld(o); }
      } catch (e) {
        status.textContent = `${antall(ferdige().length)} står igjen.`;
        throw e;
      } finally { tilstand.tegn(); }
      toast(`${antall(igjen.length)} er slettet`);
    });
  },
};
