import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bellyCapacity, carryLimit } from '../src/logic/belly.js';
import { powerOfUpgrade, toolPower } from '../src/logic/ladder.js';
import { shortNumber } from '../src/logic/numbers.js';
import { BASE_FRAME, placeFrom } from '../src/logic/planet.js';
import { loadGame, makeSave, on, LAYOUT } from './helpers/load-game.js';
import { BASE, CLEANING, DATA, JUNK, RUSTY, TOOLS, top } from './helpers/data.js';

const first = type => LAYOUT.findIndex(j => j.type === type);

/** Only one piece of junk is left, and the player is standing on it. */
function standOn(type, changes) {
  const i = first(type);
  const game = loadGame({ save: makeSave({ left: [i], ...on(LAYOUT[i].at), ...changes }) });
  game.run(0.05);
  return game.save();
}

for (const [type, { tier }] of Object.entries(JUNK.types)) {
  const { worth } = RUSTY.regions[LAYOUT[first(type)].region];
  test(`${type}: needs the ${TOOLS.tiers[tier].name}, and is worth what its region says`, () => {
    for (const scoop of [0, ...TOOLS.tiers.slice(1).flatMap((_, k) => [(k + 1) * TOOLS.levelsEach - 1, (k + 1) * TOOLS.levelsEach])]) {
      const s = standOn(type, { scoop }), picked = scoop >= tier * TOOLS.levelsEach;
      assert.equal(s.alive.includes('1'), !picked, `${type} on the ground at tool power ${scoop}`);
      assert.deepEqual([s.slots, s.cargo], picked ? [1, worth] : [0, 0]);
    }
  });
}

test('each new tool opens the next region: everything in it can then be cleaned', () => {
  const regions = RUSTY.regions.map((_, z) => z);
  for (const tier of regions) {
    const cleanable = regions.filter(region => [...new Set(LAYOUT.filter(j => j.region === region).map(j => j.type))].every(type => JUNK.types[type].tier <= tier));
    assert.deepEqual(cleanable, regions.slice(0, tier + 1));
  }
});

test('the Backpack shows its load, with every level holding more, and a full one takes nothing', () => {
  let before = 0;
  for (const belly of [0, 1, 9, 10, top('belly')]) {
    const save = makeSave({ belly }), one = bellyCapacity(DATA, save), limit = carryLimit(DATA, save);
    assert.ok(one > before); before = one;
    assert.equal(loadGame({ save }).text('belly'), `0/${shortNumber(one)}`);
    const i = first('can'), here = { left: [i], ...on(LAYOUT[i].at), belly }, boosted = carryLimit(DATA, makeSave(here));
    assert.ok(boosted >= limit);
    assert.equal(standOn('can', { belly, cargo: 1, slots: boosted - 1 }).slots, boosted, 'the last bit of space');
    const full = standOn('can', { belly, cargo: 1, slots: boosted });
    assert.equal(full.slots, boosted);
    assert.ok(full.alive.includes('1'), 'the can stays on the ground');
  }
});

test('a bite takes as much as the tool is strong enough for', () => {
  const i = first('can');
  for (const scoop of [0, 1, 5, 9]) {
    const save = makeSave({ left: [i], each: 50, scoop, belly: 10, ...on(LAYOUT[i].at) }), game = loadGame({ save });
    game.run(0.05);
    assert.equal(game.save().slots, toolPower(DATA, save));
    assert.deepEqual(game.save().bitten, [[i, 50 - toolPower(DATA, save)]]);
  }
});

test('SQUISH pays what the load is worth times the sell value, and keeps the part of a cube that is left over', () => {
  for (const cargo of [40, 100, 1033]) for (const squish of [0, 1, 10, 20]) {
    const save = makeSave({ cubes: 7, cargo, slots: 3, squish, ...on(BASE_FRAME.at) }), exact = cargo * powerOfUpgrade(DATA, save, 'squish') / CLEANING.worth.junkPerCube, game = loadGame({ save });
    game.run(0.05);
    const s = game.save();
    assert.ok(Math.abs(s.cubes + s.crumbs / 100 - 7 - exact) < 0.0051, `${cargo} at sell value ${squish}: ${s.cubes} and ${s.crumbs}`);
    assert.deepEqual([s.cargo, s.slots], [0, 0]);
  }
});

test('SQUISH works only on the pad, and pays nothing for an empty Backpack', () => {
  const cubes = (away, changes) => {
    const game = loadGame({ save: makeSave({ ...on(placeFrom(DATA, BASE_FRAME, 0, away)), ...changes }) });
    game.run(0.05);
    return game.save().cubes;
  };
  assert.equal(cubes(BASE.squishRadius - 1, { cargo: 500, slots: 5 }), 5);
  assert.equal(cubes(BASE.squishRadius + 1, { cargo: 500, slots: 5 }), 0);
  assert.equal(cubes(0), 0);
});
