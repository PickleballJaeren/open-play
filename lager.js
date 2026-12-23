// Det enheten husker for spilleren. Kan mangle (privat nettlesing), så alt er valgfritt.
import { KLUBB } from './konfig.js';
const NOKKEL = `openplay_spiller_${KLUBB.id}`;
export function hentMeg() { try { return localStorage.getItem(NOKKEL) || null; } catch { return null; } }
export function settMeg(id) { try { id ? localStorage.setItem(NOKKEL, id) : localStorage.removeItem(NOKKEL); } catch { /* valgfritt */ } }
