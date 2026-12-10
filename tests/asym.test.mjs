import test from 'node:test';
import assert from 'node:assert/strict';
import { plan, groupSize, maxGroup } from '../js/asym.js';

const rows = (p, a, b) => p.moves.map((m) => [m.left[a], m.left[b], m[a], m[b]]);

test('Aces p.7 example: Erin 7 movable units (wins Init), Ben 5', () => {
  const p = plan(7, 5, 'you');
  assert.equal(p.first, 'opfor');
  assert.deepEqual(rows(p, 'opfor', 'you'), [
    [5, 7, 1, 2],
    [4, 5, 1, 2],
    [3, 3, 1, 1],
    [2, 2, 1, 1],
    [1, 1, 1, 1],
  ]);
});

test('Aces: more than twice as many moves 3', () => {
  assert.equal(groupSize(7, 3), 3);
  assert.equal(groupSize(6, 3), 2); // exactly twice: not "more than"
  assert.equal(groupSize(4, 3), 2);
  assert.equal(groupSize(3, 3), 1);
});

test('initiative loser always moves first; OPFOR initiative flips order', () => {
  const p = plan(3, 9, 'opfor');
  assert.equal(p.first, 'you');
  assert.equal(p.second, 'opfor');
  assert.deepEqual(p.moves.map((m) => [m.you, m.opfor]), [[1, 3], [1, 3], [1, 3]]);
});

test('every unit moves exactly once, and sides never invert', () => {
  {
    for (let y = 0; y <= 40; y++) {
      for (let o = 0; o <= 40; o++) {
        const p = plan(y, o, 'you');
        const sy = p.moves.reduce((s, m) => s + m.you, 0);
        const so = p.moves.reduce((s, m) => s + m.opfor, 0);
        assert.equal(sy, y);
        assert.equal(so, o);
        for (const m of p.moves) {
          assert.ok(m.you >= 0 && m.opfor >= 0 && m.you + m.opfor > 0);
          // the smaller side moves one unit per pair while it has units
          if (m.left.you && m.left.opfor) assert.ok(Math.min(m.you, m.opfor) === 1);
        }
      }
    }
  }
});

test('one side with no movable units: the other moves everything at once', () => {
  const p = plan(0, 6, 'you');
  assert.deepEqual(p.moves.map((m) => [m.you, m.opfor]), [[0, 6]]);
  assert.equal(plan(0, 0).moves.length, 0);
  assert.equal(maxGroup(p), 6);
});
