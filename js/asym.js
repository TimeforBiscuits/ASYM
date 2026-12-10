// Unequal Number of Units: how many units each side moves in each pair of
// movements. Pure logic, no DOM, so it can be tested under Node.
//
// "Front Loaded" Unequal Numbers of Units (BattleTech: Aces rulebook, p. 7):
// before each pair of movements, a side with MORE units left to move than its
// opponent moves 2; with more than twice as many, 3; and so forth. That is:
// ceil(larger / smaller). The side that lost Initiative moves first in every
// pair. Units that cannot move this turn (immobilized, shut down,
// emplacements, transported infantry) are not counted.

export const LIMITS = {
  you: { min: 0, max: 40 },
  opfor: { min: 0, max: 40 },
};

export const DEFAULTS = { you: 4, opfor: 4, init: 'you' };

// How many units the side with `larger` units left moves this pair, when the
// other side has `smaller` left (larger >= smaller).
export function groupSize(larger, smaller) {
  if (larger <= 0) return 0;
  if (smaller <= 0) return larger; // opponent is done: move everything left
  if (larger <= smaller) return 1;
  return Math.min(larger, Math.ceil(larger / smaller));
}

// Full breakdown of one Movement Phase.
// Returns { first, second, moves: [{ n, left: {you, opfor}, you, opfor }] }
// where first/second are 'you' | 'opfor' (initiative loser moves first).
export function plan(you, opfor, init = 'you') {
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
      my = groupSize(y, o);
      mo = o > 0 ? 1 : 0;
    } else {
      mo = groupSize(o, y);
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
