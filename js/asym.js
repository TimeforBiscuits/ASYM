// Unequal Number of Units: how many units each side moves in each pair of
// movements. Pure logic, no DOM, so it can be tested under Node.
//
// Two procedures are supported:
//
//  ACES  "Front Loaded" Unequal Numbers of Units (BattleTech: Aces rulebook,
//        p. 7). Before each pair of movements, a side with MORE units left to
//        move than its opponent moves 2; with more than twice as many, 3; and
//        so forth. That is: ceil(larger / smaller).
//
//  STD   Unequal Number of Units (Alpha Strike: Commander's Edition, p. 32).
//        A side with twice as many units left moves 2; three times as many,
//        3; and so forth. That is: floor(larger / smaller).
//
// In both, the side that lost Initiative moves first in every pair. Units
// that cannot move this turn (immobilized, shut down, emplacements,
// transported infantry) are not counted.

export const RULES = {
  aces: { id: 'aces', label: 'ACES', name: 'ACES FRONT-LOADED', ref: 'ACES p.7' },
  std: { id: 'std', label: 'CE', name: 'AS:CE STANDARD', ref: 'AS:CE p.32' },
};
export const RULE_ORDER = ['aces', 'std'];

export const LIMITS = {
  you: { min: 0, max: 40 },
  opfor: { min: 0, max: 40 },
};

export const DEFAULTS = { you: 4, opfor: 4, init: 'you', rule: 'aces' };

// How many units the side with `larger` units left moves this pair, when the
// other side has `smaller` left (larger >= smaller).
export function groupSize(larger, smaller, rule = 'aces') {
  if (larger <= 0) return 0;
  if (smaller <= 0) return larger; // opponent is done: move everything left
  if (larger <= smaller) return 1;
  const k = rule === 'std' ? Math.floor(larger / smaller) : Math.ceil(larger / smaller);
  return Math.min(larger, Math.max(1, k));
}

// Full breakdown of one Movement Phase.
// Returns { first, second, moves: [{ n, left: {you, opfor}, you, opfor }] }
// where first/second are 'you' | 'opfor' (initiative loser moves first).
export function plan(you, opfor, init = 'you', rule = 'aces') {
  you = Math.max(0, Math.floor(you));
  opfor = Math.max(0, Math.floor(opfor));
  const first = init === 'you' ? 'opfor' : 'you';
  const second = init === 'you' ? 'you' : 'opfor';
  const moves = [];
  let y = you;
  let o = opfor;
  while (y > 0 || o > 0) {
    let my;
    let mo;
    if (y >= o) {
      my = groupSize(y, o, rule);
      mo = o > 0 ? 1 : 0;
    } else {
      mo = groupSize(o, y, rule);
      my = y > 0 ? 1 : 0;
    }
    moves.push({ n: moves.length + 1, left: { you: y, opfor: o }, you: my, opfor: mo });
    y -= my;
    o -= mo;
  }
  return { first, second, moves };
}

// The largest group either side moves in a single pair.
export function maxGroup(p) {
  return p.moves.reduce((m, mv) => Math.max(m, mv.you, mv.opfor), 0);
}
