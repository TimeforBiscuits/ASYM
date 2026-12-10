import test from 'node:test';
import assert from 'node:assert/strict';
import { plan, groupSize, maxGroup } from '../js/asym.js';

const rows = (p, a, b) => p.moves.map((m) => [m.left[a], m.left[b], m[a], m[b]]);

test('AS:CE p.32 example: Side A 8 units (wins Init), Side B 5', () => {
  // you = Side A (initiative), opfor = Side B
  const p = plan(8, 5, 'you', 'std');
  assert.equal(p.first, 'opfor');
  assert.deepEqual(rows(p, 'opfor', 'you'), [
    [5, 8, 1, 1],
    [4, 7, 1, 1],
    [3, 6, 1, 2],
    [2, 4, 1, 2],
    [1, 2, 1, 2],
  ]);
});

test('Aces p.7 example: Erin 7 movable units (wins Init), Ben 5', () => {
  const p = plan(7, 5, 'you', 'aces');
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
  assert.equal(groupSize(7, 3, 'aces'), 3);
  assert.equal(groupSize(6, 3, 'aces'), 2); // exactly twice: not "more than"
  assert.equal(groupSize(4, 3, 'aces'), 2);
  assert.equal(groupSize(3, 3, 'aces'), 1);
});

test('Standard: twice as many moves 2, three times moves 3', () => {
  assert.equal(groupSize(5, 3, 'std'), 1);
  assert.equal(groupSize(6, 3, 'std'), 2);
  assert.equal(groupSize(9, 3, 'std'), 3);
});

test('initiative loser always moves first; OPFOR initiative flips order', () => {
  const p = plan(3, 9, 'opfor', 'aces');
  assert.equal(p.first, 'you');
  assert.equal(p.second, 'opfor');
  assert.deepEqual(p.moves.map((m) => [m.you, m.opfor]), [[1, 3], [1, 3], [1, 3]]);
});

test('every unit moves exactly once, and sides never invert', () => {
  for (const rule of ['aces', 'std']) {
    for (let y = 0; y <= 40; y++) {
      for (let o = 0; o <= 40; o++) {
        const p = plan(y, o, 'you', rule);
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
