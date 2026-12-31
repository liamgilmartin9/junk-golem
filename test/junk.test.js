import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGame, makeSave, LAYOUT } from './helpers/load-game.js';

const JUNK = {
  can: { scoop: 0, value: 1, space: 1 },
  box: { scoop: 1, value: 3, space: 1 },
  tire: { scoop: 2, value: 8, space: 2 },
  bike: { scoop: 2, value: 8, space: 2 },
  car: { scoop: 3, value: 25, space: 4 },
  chunk: { scoop: 4, value: 80, space: 8 },
};
const first = type => LAYOUT.findIndex(j => j.type === type);

/** Only one piece of junk is left, and the golem is standing on it. */
function standOn(type, changes) {
  const i = first(type);
  const game = loadGame({ save: makeSave({ left: [i], px: LAYOUT[i].x, py: LAYOUT[i].y, ...changes }) });
  game.run(0.05);
  return game.save();
}

for (const [type, { scoop, value, space }] of Object.entries(JUNK)) {
  test(`${type}: needs Scoop level ${scoop}, worth ${value}, takes ${space} Belly space`, () => {
    for (let level = 0; level <= 4; level++) {
      const s = standOn(type, { scoop: level, belly: 5 });
      const picked = level >= scoop;
      assert.equal(s.alive.includes('1'), !picked, `${type} on the ground at Scoop level ${level}`);
      assert.equal(s.cargo, picked ? value : 0);
      assert.equal(s.slots, picked ? space : 0);
    }
  });
}

test('each Scoop level opens the next zone: everything in it can then be cleaned', () => {
  for (let level = 0; level <= 4; level++) {
    const fullyCleanable = [0, 1, 2, 3, 4].filter(zone => {
      const types = new Set(LAYOUT.filter(j => j.zone === zone).map(j => j.type));
      return [...types].every(type => !standOn(type, { scoop: level, belly: 5 }).alive.includes('1'));
    });
    assert.deepEqual(fullyCleanable, [0, 1, 2, 3, 4].slice(0, level + 1), `Scoop level ${level}`);
  }
});

test('Belly holds 5, 10, 20, 40, 80, 160', () => {
  [5, 10, 20, 40, 80, 160].forEach((capacity, belly) => {
    assert.equal(loadGame({ save: makeSave({ belly }) }).text('belly'), `0/${capacity}`);
    // A can takes 1 space: it fits in the last space, and not in a full Belly.
    assert.equal(standOn('can', { belly, cargo: 1, slots: capacity - 1 }).slots, capacity);
    const full = standOn('can', { belly, cargo: 1, slots: capacity });
    assert.equal(full.slots, capacity);
    assert.ok(full.alive.includes('1'), 'the can stays on the ground');
  });
});

test('big junk needs enough free space, not just any space', () => {
  assert.equal(standOn('car', { scoop: 3, belly: 1, slots: 6 }).slots, 10);
  assert.equal(standOn('car', { scoop: 3, belly: 1, slots: 7 }).slots, 7);
});

test('SQUISH pays cargo × multiplier, rounded, and at least 1 cube', () => {
  const EXPECTED = { // cubes for Squisher levels 0 to 4 (×1, ×1.5, ×2.25, ×3.4, ×5)
    0.4: [1, 1, 1, 1, 2], // smaller than any real load; checks the minimum of 1
    1: [1, 2, 2, 3, 5],
    10: [10, 15, 23, 34, 50],
    33: [33, 50, 74, 112, 165],
  };
  for (const [cargo, cubes] of Object.entries(EXPECTED)) {
    cubes.forEach((expected, squish) => {
      const game = loadGame({ save: makeSave({ cubes: 7, cargo: +cargo, slots: 3, squish, px: 110, py: 450 }) });
      game.run(0.05);
      const s = game.save();
      assert.equal(s.cubes, 7 + expected, `cargo ${cargo}, Squisher level ${squish}`);
      assert.equal(s.cargo, 0);
      assert.equal(s.slots, 0);
    });
  }
});

test('SQUISH works only on the pad, and pays nothing for an empty Belly', () => {
  const cubes = changes => {
    const game = loadGame({ save: makeSave({ py: 450, ...changes }) });
    game.run(0.05);
    return game.save().cubes;
  };
  assert.equal(cubes({ px: 110 + 77, cargo: 5, slots: 5 }), 5);
  assert.equal(cubes({ px: 110 + 79, cargo: 5, slots: 5 }), 0);
  assert.equal(cubes({ px: 110 }), 0);
});
