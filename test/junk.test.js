import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE_FRAME, placeFrom } from '../src/logic/planet.js';
import { loadGame, makeSave, on, LAYOUT } from './helpers/load-game.js';
import { BASE, CLEANING, DATA, JUNK, RUSTY, UPGRADES, levels, top } from './helpers/data.js';

const first = type => LAYOUT.findIndex(j => j.type === type);

/** Only one piece of junk is left, and the player is standing on it. */
function standOn(type, changes) {
  const i = first(type);
  const game = loadGame({ save: makeSave({ left: [i], ...on(LAYOUT[i].at), ...changes }) });
  game.run(0.05);
  return game.save();
}

for (const [type, { tier: scoop, value, space }] of Object.entries(JUNK.types)) {
  test(`${type}: needs Scoop level ${scoop}, worth ${value}, takes ${space} Belly space`, () => {
    for (const level of levels('scoop')) {
      const s = standOn(type, { scoop: level, belly: top('belly') });
      const picked = level >= scoop;
      assert.equal(s.alive.includes('1'), !picked, `${type} on the ground at Scoop level ${level}`);
      assert.equal(s.cargo, picked ? value : 0);
      assert.equal(s.slots, picked ? space : 0);
    }
  });
}

test('each Scoop level opens the next region: everything in it can then be cleaned', () => {
  const regions = RUSTY.regions.map((_, z) => z);
  for (const level of levels('scoop')) {
    const fullyCleanable = regions.filter(region => {
      const types = new Set(LAYOUT.filter(j => j.region === region).map(j => j.type));
      return [...types].every(type => !standOn(type, { scoop: level, belly: top('belly') }).alive.includes('1'));
    });
    assert.deepEqual(fullyCleanable, regions.slice(0, level + 1), `Scoop level ${level}`);
  }
});

test(`Belly holds ${UPGRADES.belly.capacity.join(', ')}`, () => {
  UPGRADES.belly.capacity.forEach((capacity, belly) => {
    assert.equal(loadGame({ save: makeSave({ belly }) }).text('belly'), `0/${capacity}`);
    // A can fits in the last of the space, and not in a full Belly.
    const crunched = Array(CLEANING.pack.cubes).fill(5);
    assert.equal(standOn('can', { belly, cargo: 1, crunched, slots: capacity - JUNK.types.can.space }).slots, capacity);
    const full = standOn('can', { belly, cargo: 1, crunched, slots: capacity });
    assert.equal(full.slots, capacity);
    assert.ok(full.alive.includes('1'), 'the can stays on the ground');
  });
});

test('big junk needs enough free space, not just any space', () => {
  const { tier: scoop, space } = JUNK.types.car;
  const belly = 6, crunched = Array(CLEANING.pack.cubes).fill(5), capacity = UPGRADES.belly.capacity[belly];
  assert.equal(standOn('car', { scoop, belly, crunched, cargo: 1, slots: capacity - space }).slots, capacity);
  const tooFull = capacity - space + 1;
  assert.equal(standOn('car', { scoop, belly, crunched, cargo: 1, slots: tooFull }).slots, tooFull);
});

test('SQUISH pays cargo × multiplier, rounded, and at least 1 cube', () => {
  // 0.4 is smaller than any real load; it checks the minimum of 1.
  for (const cargo of [0.4, 1, 10, 33]) {
    UPGRADES.squish.multiplier.forEach((multiplier, squish) => {
      const expected = Math.max(1, Math.round(cargo * multiplier));
      const game = loadGame({ save: makeSave({ cubes: 7, cargo, slots: 3, squish, ...on(BASE_FRAME.at) }) });
      game.run(0.05);
      const s = game.save();
      assert.equal(s.cubes, 7 + expected, `cargo ${cargo}, Squisher level ${squish}`);
      assert.equal(s.cargo, 0);
      assert.equal(s.slots, 0);
    });
  }
});

test('SQUISH works only on the pad, and pays nothing for an empty Belly', () => {
  const cubes = (away, changes) => {
    const game = loadGame({ save: makeSave({ ...on(placeFrom(DATA, BASE_FRAME, 0, away)), ...changes }) });
    game.run(0.05);
    return game.save().cubes;
  };
  assert.equal(cubes(BASE.squishRadius - 1, { cargo: 5, slots: 5 }), 5);
  assert.equal(cubes(BASE.squishRadius + 1, { cargo: 5, slots: 5 }), 0);
  assert.equal(cubes(0), 0);
});
