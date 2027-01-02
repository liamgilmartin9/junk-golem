import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AUTOMATION, JUNK, LOOKS, RUSTY, SPECIES, UPGRADES } from './helpers/data.js';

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

test('Belly, Wheels, Squisher and the golem have a value for every level, each better than the last', () => {
  for (const [id, field] of [['belly', 'capacity'], ['wheels', 'speed'], ['squish', 'multiplier'], ['golemCarry', 'pieces'], ['golemSpeed', 'speed']]) {
    const values = UPGRADES[id][field];
    assert.equal(values.length, UPGRADES[id].costs.length + 1, `${id} ${field}: one for level 0 and one per cost`);
    values.forEach((v, i) => assert.ok(v > (values[i - 1] ?? 0), `${id} ${field} at level ${i} is ${v}`));
  }
});

test('regions use junk types that exist, and every type has a tier with a name and a Scoop level', () => {
  assert.deepEqual(UPGRADES.golemTier.tier, UPGRADES.golemTier.tier.map((_, i) => i), 'each grabber lifts one tier more');
  assert.equal(UPGRADES.golemTier.tier.length, UPGRADES.golemTier.costs.length + 1);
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

test('looks: as many choices as in the spec, and everyone starts with choices that exist', () => {
  const { astronaut, golem, colors, glows } = LOOKS, count = o => Object.keys(o).length;
  assert.deepEqual([count(astronaut.body), count(astronaut.helmet), count(astronaut.backpack), count(golem.body), count(golem.extra)], [3, 3, 2, 3, 4]);
  for (const { name, color } of [...Object.values(colors), ...Object.values(glows)]) assert.match(color, /^#[0-9a-f]{6}$/, name);
  const { species, body, helmet, backpack, visor, ...suit } = astronaut.start;
  assert.ok(SPECIES[species] && !SPECIES[species].home, 'the first species is there from the start');
  assert.ok(astronaut.body[body] && astronaut.helmet[helmet] && astronaut.backpack[backpack] && glows[visor]);
  for (const color of [...Object.values(suit), golem.start.paint, golem.start.trim]) assert.ok(colors[color], color);
  assert.ok(golem.body[golem.start.body] && golem.extra[golem.start.extra] && glows[golem.start.eyes]);
});

test('species: names and looks are still proposed, and palette hints are colors that exist', () => {
  for (const [id, { name, status, home, about, hints }] of Object.entries(SPECIES)) {
    assert.ok(name && about, id);
    assert.equal(status, 'proposed', id);
    assert.ok(home === null || home === 'Rusty', `${id}: ${home}`);
    for (const color of hints) assert.ok(LOOKS.colors[color], `${id}: ${color}`);
  }
});

test('automation: one windmill runs a small line, every piece costs whole cubes, and the rates fit together', () => {
  const { pieces, unlockRegion, grid, limits, range } = AUTOMATION, { extractor, belt, compactor, windmill } = pieces;
  for (const [kind, { name, cost }] of Object.entries(pieces)) assert.ok(name && Number.isInteger(cost) && cost > 0, kind);
  for (const kind of [extractor, belt, compactor]) assert.ok(kind.perMinute > 0, kind.name);
  for (const power of [extractor.uses, compactor.uses, windmill.makes, AUTOMATION.shopWindmillMakes]) assert.ok(Number.isInteger(power) && power > 0);
  assert.ok(extractor.uses + compactor.uses <= windmill.makes, 'one extractor, one compactor and one windmill work together');
  assert.ok(extractor.perMinute < compactor.perMinute && compactor.perMinute < belt.perMinute, 'a few extractors fill a compactor, and too many jam it');
  assert.equal(belt.uses, undefined, 'belts need no power');
  assert.ok(RUSTY.regions[unlockRegion], 'it opens with a region that exists');
  assert.ok(Number.isInteger(grid.squares) && grid.squares % 2 === 0 && limits.machines > 0 && limits.belts > 0 && range.base > 0 && range.pieces > 0);
});
