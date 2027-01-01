import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JUNK, RUSTY, UPGRADES } from './helpers/data.js';

// The other tests take their numbers from data/*.json, so they can't notice a
// typo there. These catch the kinds of typo that would break the game.

test('every upgrade has whole costs above 0, and each level costs more than the last', () => {
  for (const [id, { costs }] of Object.entries(UPGRADES)) {
    assert.ok(costs.length > 0, id);
    costs.forEach((cost, i) => {
      assert.ok(Number.isInteger(cost) && cost > (costs[i - 1] ?? 0), `${id} level ${i + 1} costs ${cost}`);
    });
  }
});

test('Belly, Wheels and Squisher have a value for every level, each better than the last', () => {
  for (const [id, field] of [['belly', 'capacity'], ['wheels', 'speed'], ['squish', 'multiplier']]) {
    const values = UPGRADES[id][field];
    assert.equal(values.length, UPGRADES[id].costs.length + 1, `${id} ${field}: one for level 0 and one per cost`);
    values.forEach((v, i) => assert.ok(v > (values[i - 1] ?? 0), `${id} ${field} at level ${i} is ${v}`));
  }
});

test('regions use junk types that exist, and every type has a tier with a name and a Scoop level', () => {
  for (const { name, junk } of RUSTY.regions) {
    for (const { type, count } of junk) {
      assert.ok(JUNK.types[type], `${name} uses "${type}"`);
      assert.ok(Number.isInteger(count) && count > 0, `${name} has ${count} of ${type}`);
    }
  }
  assert.equal(JUNK.tierNames.length, UPGRADES.scoop.costs.length + 1);
  for (const [type, { tier }] of Object.entries(JUNK.types)) assert.ok(JUNK.tierNames[tier], type);
});

test('there is a place for every windmill', () => {
  assert.ok(RUSTY.windmillSpots.length >= UPGRADES.wind.costs.length);
});
