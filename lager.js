// Det enheten husker for spilleren. Kan mangle (privat nettlesing), så alt er valgfritt.
import { KLUBB } from './konfig.js';
const NOKKEL = `openplay_spiller_${KLUBB.id}`;
const TRENING = `openplay_trening_${KLUBB.id}`;   // admin: forrige trening, som forslag til neste
export function hentMeg() { try { return localStorage.getItem(NOKKEL) || null; } catch { return null; } }
export function settMeg(id) { try { id ? localStorage.setItem(NOKKEL, id) : localStorage.removeItem(NOKKEL); } catch { /* valgfritt */ } }
export function hentForrige() { try { return JSON.parse(localStorage.getItem(TRENING)) ?? {}; } catch { return {}; } }
export function settForrige(t) { try { localStorage.setItem(TRENING, JSON.stringify(t)); } catch { /* valgfritt */ } }
