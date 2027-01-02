// Junk never comes back, so the player must always be able to earn the next Scoop.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STEPS, newGame } from '../src/logic/game.js';
import { layoutJunk } from '../src/logic/layout.js';
import { seededRandom } from '../src/logic/random.js';
import { takeBites } from '../src/logic/regions.js';
import { cubesInReach, cubesMissing, helpOut, nextUnlock } from '../src/logic/saving-up.js';
import { buyUpgrade, saveUpFor } from '../src/logic/upgrades.js';
import { freeze } from './helpers/freeze.js';
import { loadGame, makeSave, LAYOUT } from './helpers/load-game.js';
import { CLEANING, DATA, RUSTY, costs } from './helpers/data.js';

const NEW = freeze(newGame(DATA, layoutJunk(DATA, seededRandom(DATA.rusty.layout.seed))));
const sum = list => list.reduce((a, b) => a + b, 0), { levelsEach } = DATA.tools;
/** What it costs to get from this tool power to the tool for region z. */
const toOpen = (z, from = 0) => sum(costs('scoop').slice(from, RUSTY.regions[z].needsScoop));
/** A game where only this much junk is left in each region. No boosts, to keep the sums simple. */
const game = (left, changes) => freeze({ ...NEW, regionLeft: left, save: { ...NEW.save, ...changes } });
const FULL = NEW.regionTotal, ONE = FULL.map((all, z) => z ? all : 0); // ONE: the first region is clean

test('saving rule: the next unlock is every level up to the tool that opens more junk', () => {
  const need = (left, changes) => nextUnlock(DATA, game(left, changes));
  assert.deepEqual(need(FULL), { cost: toOpen(1), level: levelsEach, region: 1 });
  assert.deepEqual(need(FULL, { scoop: 7 }), { cost: toOpen(1, 7), level: levelsEach, region: 1 });
  assert.deepEqual(need([0, 0, 0, 5, 5], { scoop: 22 }), { cost: toOpen(3, 22), level: 3 * levelsEach, region: 3 });
  assert.equal(need([0, 0, 0, 0, 5], { scoop: 40 }).cost, 0);
  assert.equal(need([0, 0, 0, 0, 0]).cost, 0);
});

test('saving rule: what counts is owned, carried, in the golem, in machines, and lying in open regions', () => {
  const save = { cubes: 5, cargo: 300, golemCargo: 200, squish: 1 }, value = 1.3 / CLEANING.worth.junkPerCube;
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, b), `${a} is not ${b}`);
  near(cubesInReach(DATA, game([1000, 5000, 9, 9, 9], save)), 5 + (500 + 1000) * value);
  near(cubesInReach(DATA, game([1000, 5000, 9, 9, 9], { ...save, scoop: levelsEach })), 5 + (500 + 1000 + 5000 * RUSTY.regions[1].worth) * value);
  assert.equal(cubesMissing(DATA, game(ONE, { cubes: toOpen(1) - 30 })), 30);
  assert.equal(cubesMissing(DATA, game(ONE, { cubes: toOpen(1) })), 0);
});

test('saving rule: the Shop never sells what would leave you stuck, and says what to save up for', () => {
  const need = toOpen(1), g = game(ONE, { cubes: need });
  assert.equal(saveUpFor(DATA, g, 'belly'), 'scoop');
  assert.ok(buyUpgrade(DATA, g, 'belly') === null, 'not sold'); // comparing whole games when this fails takes very long
  assert.equal(saveUpFor(DATA, g, 'scoop'), null);
  assert.equal(buyUpgrade(DATA, g, 'scoop').save.scoop, 1);
  const spare = game(ONE, { cubes: need + costs('belly')[0] });
  assert.equal(buyUpgrade(DATA, spare, 'belly').save.belly, 1, 'with enough for both, anything goes');
  const rich = game(ONE, { cubes: costs('wind')[0] });
  assert.equal(saveUpFor(DATA, rich, 'wind'), null, 'the first windmill goes on earning');
  const poor = game([5e4, ...ONE.slice(1)], { cubes: 200, cargo: 0 });
  assert.equal(saveUpFor(DATA, poor, 'squish'), null, 'a better sell value is fine when there is junk left to sell');

  const left = LAYOUT.map((_, i) => i).filter(i => LAYOUT[i].region > 0), page = loadGame({ save: makeSave({ left, cubes: need }) });
  assert.equal(page.shopButton('belly').enabled, false);
  assert.match(page.html('rows'), /Save up for Tool power first/);
  page.buy('belly'); page.buyMax('belly');
  assert.equal(page.save().cubes, need);
  assert.equal(page.shopButton('scoop').enabled, true);
});

test('never stuck: with nothing left to collect or sell, the golem finds just the cubes that are missing', () => {
  const step = g => { const { events, game: after } = helpOut(DATA, g); return [after.save.cubes - g.save.cubes, events.map(e => e.type)]; };
  for (let z = 1; z < RUSTY.regions.length; z++) {
    const left = FULL.map((all, k) => k >= z ? all : 0), scoop = RUSTY.regions[z - 1].needsScoop, need = toOpen(z, scoop);
    assert.deepEqual(step(game(left, { scoop, cubes: 3 })), [need - 3, ['helpedOut']]);
    assert.deepEqual(step(game(left, { scoop, cubes: need })), [0, []], 'only what is missing');
    assert.deepEqual(step(game(left, { scoop, cargo: 2, slots: 2 })), [0, []], 'sell that first');
    assert.deepEqual(step(game(left.map((all, k) => k === z - 1 ? 1 : all), { scoop })), [0, []], 'collect that first');
  }
  assert.deepEqual(step(game(FULL.map(() => 0))), [0, []], 'the planet is clean');
  assert.ok(STEPS.includes(helpOut));
});

test('never stuck: whatever is bought, the junk that is left still pays for the next tool', () => {
  // Buys everything the Shop sells, at random, while junk disappears.
  for (let seed = 1; seed <= 6; seed++) {
    const random = seededRandom(seed), ids = ['belly', 'squish', 'golem', 'wheels', 'magnet'];
    let g = game(FULL, {});
    for (let k = 0; k < 400 && g.save.scoop < levelsEach; k++) {
      const [patch] = g.patches.flatMap((p, i) => p.region === 0 && g.patchLeft[i] ? [i] : []);
      if (patch === undefined) break;
      const { game: next, got } = takeBites(DATA, g, g.patches[patch].pieces.map(i => ({ i, most: 30 })));
      g = { ...next, save: { ...next.save, cubes: next.save.cubes + Math.floor(sum(got.map(b => b.units)) * 1.3 ** g.save.squish / CLEANING.worth.junkPerCube) } };
      for (let n = 0; n < 3; n++) g = buyUpgrade(DATA, g, ids[Math.floor(random() * ids.length)]) ?? g;
      assert.ok(cubesMissing(DATA, g) <= g.patches.length, `seed ${seed}: ${cubesMissing(DATA, g)} cubes short`); // rounding down every sale here, without crumbs
    }
  }
});
