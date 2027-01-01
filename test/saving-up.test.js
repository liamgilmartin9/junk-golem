// Junk never comes back, so the player must always be able to earn the next Scoop.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame } from '../src/logic/game.js';
import { layoutJunk } from '../src/logic/layout.js';
import { seededRandom } from '../src/logic/random.js';
import { cubesInReach, cubesMissing, nextUnlock } from '../src/logic/saving-up.js';
import { buyUpgrade, saveUpFor } from '../src/logic/upgrades.js';
import { freeze } from './helpers/freeze.js';
import { loadGame, makeSave, LAYOUT } from './helpers/load-game.js';
import { DATA, UPGRADES } from './helpers/data.js';

const NEW = freeze(newGame(DATA, layoutJunk(DATA, seededRandom(DATA.rusty.layout.seed))));
const [firstScoop] = UPGRADES.scoop.costs;
/** A game where only some junk is left. */
const game = (stays, changes) => freeze({ ...NEW, junk: NEW.junk.filter(stays), save: { ...NEW.save, ...changes } });

test('saving rule: the next unlock is the cheapest way to more kinds of junk, with the Belly it needs', () => {
  const need = (stays, changes) => { const g = game(stays, changes); return nextUnlock(DATA, g.save, g.junk); };
  const sum = list => list.reduce((a, b) => a + b, 0);
  assert.deepEqual(need(() => true), { cost: firstScoop, ids: ['scoop'] });
  const fits = UPGRADES.belly.capacity.findIndex(c => c >= DATA.junk.types.chunk.space);
  assert.deepEqual(need(j => j.type === 'chunk', { scoop: 3 }), { cost: UPGRADES.scoop.costs[3] + sum(UPGRADES.belly.costs.slice(0, fits)), ids: ['scoop', 'belly'] });
  assert.deepEqual(need(j => j.type === 'chunk', { scoop: 4, belly: fits - 1 }), { cost: UPGRADES.belly.costs[fits - 1], ids: ['belly'] });
  assert.deepEqual(need(j => j.type === 'chunk', { scoop: 4, belly: fits }), { cost: 0, ids: [] });
  assert.deepEqual(need(() => false), { cost: 0, ids: [] });
});

test('saving rule: junk behind junk that is too big does not count', () => {
  const g = game(() => true, { cubes: 5, cargo: 10, squish: 1 }), cans = NEW.junk.filter(j => j.region === 0).length;
  assert.equal(cubesInReach(DATA, g.save, g.junk), 5 + (10 + cans) * UPGRADES.squish.multiplier[1], 'Tire Swamp has cans too, but boxes are in the way');
  assert.equal(cubesMissing(DATA, g.save, g.junk), 0);
  assert.equal(cubesMissing(DATA, { ...NEW.save, cubes: 30 }, NEW.junk.filter(j => j.region > 0)), firstScoop - 30);
});

test('saving rule: the Shop never sells what would leave you stuck, and says what to save up for', () => {
  const g = game(j => j.region > 0, { cubes: firstScoop });
  assert.equal(saveUpFor(DATA, g, 'belly'), 'scoop');
  assert.ok(buyUpgrade(DATA, g, 'belly') === null, 'not sold'); // comparing whole games when this fails takes very long
  assert.equal(saveUpFor(DATA, g, 'scoop'), null);
  assert.equal(buyUpgrade(DATA, g, 'scoop').save.scoop, 1);
  const spare = game(j => j.region > 0, { cubes: firstScoop + UPGRADES.belly.costs[0] });
  assert.equal(buyUpgrade(DATA, spare, 'belly').save.belly, 1, 'with enough for both, anything goes');
  const rich = game(j => j.region > 0, { cubes: UPGRADES.wind.costs[0] });
  assert.equal(saveUpFor(DATA, rich, 'wind'), null, 'the first windmill goes on earning');

  const left = LAYOUT.map((_, i) => i).filter(i => LAYOUT[i].region > 0), page = loadGame({ save: makeSave({ left, cubes: firstScoop }) });
  assert.equal(page.shopButton('belly').enabled, false);
  assert.match(page.html('rows'), /Save up for Scoop first/);
  page.buy('belly');
  assert.equal(page.save().cubes, firstScoop);
  assert.equal(page.shopButton('scoop').enabled, true);
});

test('each region pays for the upgrades that open the next one, even for a player with nothing left and no Squisher', () => {
  let belly = 0;
  for (let scoop = 0; scoop < UPGRADES.scoop.costs.length; scoop++) {
    const save = { ...NEW.save, scoop, belly }, ahead = NEW.junk.filter(j => j.region >= scoop);
    assert.equal(cubesMissing(DATA, save, ahead), 0, `region ${scoop + 1} pays for Scoop level ${scoop + 1}`);
    const needs = Math.max(...Object.values(DATA.junk.types).filter(t => t.tier === scoop + 1).map(t => t.space));
    belly = Math.max(belly, UPGRADES.belly.capacity.findIndex(c => c >= needs));
  }
});
