import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AUTOMATION, CLEANING, IDS, JUNK, LOOKS, RUSTY, SPECIES, TOOLS, UPGRADES, costs } from './helpers/data.js';

// The other tests take their numbers from data/*.json, so they can't notice a
// typo there. These catch the kinds of typo that would break the game.

test('every upgrade has whole costs above 0, and each level costs more than the last', () => {
  for (const id of IDS) {
    assert.equal(costs(id).length, UPGRADES[id].levels, id);
    costs(id).forEach((cost, i) => assert.ok(Number.isInteger(cost) && cost > (costs(id)[i - 1] ?? 0), `${id} level ${i + 1} costs ${cost}`));
  }
});

test('the ladders are as long as planned: 150 to 200 levels, about 40 each for tool power, Backpack, sell value and golem', () => {
  const { most, every, big } = UPGRADES.steps, all = IDS.reduce((sum, id) => sum + UPGRADES[id].levels, 0);
  assert.ok(all >= 150 && all <= 200, `${all} levels`);
  for (const id of ['scoop', 'belly', 'squish', 'golem']) assert.ok(UPGRADES[id].levels >= 30 && UPGRADES[id].levels <= 45, id);
  assert.ok(most >= 1.3 && most <= 1.5 && every === 10 && big === 3);
  assert.ok(UPGRADES.wheels.each > 0, 'Boots add up, so walking stays easy to steer');
});

test('every region needs the big jump that brings a new tool, and is worth 2 to 4 times as much as the one before', () => {
  assert.equal(TOOLS.tiers.length, RUSTY.regions.length);
  assert.equal(JUNK.tierNames.length, TOOLS.tiers.length);
  RUSTY.regions.forEach(({ junk, layers, name, needsScoop, pad, worth }, z) => {
    assert.equal(needsScoop, z * TOOLS.levelsEach, name);
    assert.ok(needsScoop % UPGRADES.steps.every === 0 && needsScoop <= UPGRADES.scoop.levels, name);
    assert.ok(layers >= 5 && layers <= 10, `${name} has ${layers} layers`);
    if (z) assert.ok(worth >= 2 * RUSTY.regions[z - 1].worth && worth <= 4 * RUSTY.regions[z - 1].worth, `${name} is worth ${worth}`);
    assert.equal(Boolean(pad), z > 0, 'every region but the first has a sell pad of its own');
    for (const { type, count } of junk) {
      assert.ok(JUNK.types[type], `${name} uses "${type}"`);
      assert.ok(Number.isInteger(count) && count > 0, `${name} has ${count} of ${type}`);
    }
  });
  for (const [type, { tier }] of Object.entries(JUNK.types)) assert.ok(JUNK.tierNames[tier], type);
});

test('each tool has its own name, color, sound and bits', () => {
  for (const look of [t => t.name, t => t.short, t => t.color, t => t.bits, t => JSON.stringify(t.hum)]) assert.equal(new Set(TOOLS.tiers.map(look)).size, TOOLS.tiers.length);
  for (const { color } of TOOLS.tiers) assert.match(color, /^#[0-9a-f]{6}$/);
  assert.deepEqual(TOOLS.tiers.map(t => t.name), ['Your hands', 'Scoop', 'Compactor arm', 'Junk blaster', 'Vacuum']);
});

test('milestones: 7 in each region, all small, and only 50% and 90% bigger', () => {
  const { milestones } = CLEANING;
  assert.equal(milestones.length, 7);
  milestones.forEach(({ percent, times, what }, i) => {
    assert.ok(percent > (milestones[i - 1]?.percent ?? 0) && percent <= 100);
    assert.equal(times, percent === 50 || percent === 90 ? 1.25 : 1.1);
    assert.ok(['belly', 'squish', 'golem', 'scoop'].includes(what));
  });
});

test('there is a place for every windmill', () => {
  assert.ok(RUSTY.windmillSpots.length >= UPGRADES.wind.levels);
  assert.equal(UPGRADES.wind.cubesPerSecond.length, UPGRADES.wind.levels + 1);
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
  for (const list of [AUTOMATION.priceByRegion, AUTOMATION.digsByRegion]) { assert.equal(list.length, RUSTY.regions.length); list.forEach((n, z) => assert.ok(Number.isInteger(n) && n > (list[z - 1] ?? 0))); }
  assert.ok(Number.isInteger(grid.squares) && grid.squares % 2 === 0 && limits.machines > 0 && limits.belts > 0 && range.base > 0 && range.pieces > 0);
});
