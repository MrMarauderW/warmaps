// The campaign's fixed rules: planet types and colours, orbits, map sizes, who can own what, battle sizes.
import { MAP_SIZES } from './planetgen.js';
import { clamp } from './util.js';

export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
export const DATA_VERSION = 2;

export const PLANET_TYPES = {
  temperate: '#4f8fd6', ocean: '#2f6fb0', jungle: '#4f9a4a', desert: '#d6a45a', ice: '#bfe3f0',
  volcanic: '#d2553a', gas: '#c98a5e', hive: '#9a8c7a', tomb: '#3c5a4e', dead: '#7a7a7a',
};

export const STAR_COLORS = ['#ffd27a', '#ffb36b', '#9ecbff', '#ff8a6b', '#fff1c9'];
export const NEUTRAL = '#8a93a6';
export const orbitR = o => 70 + o * 70;
export const SECTOR_BOUNDS = { x: 0, y: 0, w: 1600, h: 1000 };

// How far from the centre anything may be placed (keeps damaged files from drawing off into nowhere).
export const COORD_MAX = 20000;

// Gas giants have no surface to fight over, so they get no planet map.
export const hasGround = p => p && p.type !== 'gas';

export const planetScope = pid => `planet:${pid}`;

// Each planet's map size is rolled once from its id (35% small, 45% medium, 20% large) and never changes.
// Planets that already had a size chosen earlier keep it, so painted territory still lines up.
function rolledSize(p) {
  if (p.mapSize && MAP_SIZES[p.mapSize]) return p.mapSize;
  let h = 2166136261;
  for (const c of `size|${p.id}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const v = ((h >>> 0) % 1000) / 1000;
  return v < 0.35 ? 'small' : v < 0.8 ? 'medium' : 'large';
}

export const mapSizeOf = p => p.mapSize || rolledSize(p);

// Where a planet sits on its system map.
export function planetXY(p) {
  const R = orbitR(p.orbit || 1), a = (p.angle || 0) * Math.PI / 180;
  return [Math.cos(a) * R, Math.sin(a) * R];
}

export const laneId = l => `${l[0]}|${l[1]}`;

// Gas giants and ocean worlds have no ground to hold, so nobody can claim them.
const UNCLAIMABLE = new Set(['gas', 'ocean']);

export const claimable = p => !UNCLAIMABLE.has(p.type);

// A system belongs to a faction only when it holds every claimable planet in it.
// Systems with no claimable planets keep whatever owner was set by hand.
export function systemOwnerFrom(s) {
  const ps = s.planets.filter(claimable);
  if (!ps.length) return s.controller || '';
  const first = ps[0].controller || '';
  return first && ps.every(p => p.controller === first) ? first : '';
}

// Points played on the table set how much a battle weighs: 1000 points counts once, 500 half, 2000 double (capped at 3x).
const OLD_SIZES = { skirmish: 500, battle: 1000, decisive: 1500 };

export const battlePoints = b => Number(b.points) || OLD_SIZES[b.size] || 1000;
export const battleSize = pts => ({ label: pts < 750 ? 'Skirmish' : pts < 1250 ? 'Battle' : pts < 1750 ? 'Decisive' : 'Invasion', weight: clamp(pts / 1000, 0.25, 3) });

// Who fought: attacker, defender and, in a three-way battle, a third army. `winner` names the slot that won
// ('attacker', 'defender', 'third'), 'draw', or '' while there is no result. Everyone else in the fight lost.
export const SIDES = ['attacker', 'defender', 'third'];
export const threeWay = b => !!b.third;
export const fighters = b => (b.third ? [b.attacker, b.defender, b.third] : [b.attacker, b.defender]);
export const wasWon = b => SIDES.includes(b.winner);
export const winnerOf = b => (wasWon(b) ? b[b.winner] || '' : '');
export const losersOf = b => (wasWon(b) ? SIDES.filter(k => k !== b.winner && (k !== 'third' || b.third)).map(k => b[k]) : []);
// "A", "A and B", "A, B and C"
export const listOf = (names, and = 'and') => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} ${and} ${names[names.length - 1]}`);

// Raiders strike and vanish: their battles default to leaving the map as it was.
export const RAIDERS = new Set(['drukhari']);
