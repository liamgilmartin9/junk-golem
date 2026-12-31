import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGame, makeSave } from './helpers/load-game.js';
import { UPGRADES } from './helpers/data.js';

// What each upgrade is called in the save file, when that is not its name in the Shop.
const SAVED_AS = { helper: 'helpers' };

for (const [id, { costs }] of Object.entries(UPGRADES)) {
  const field = SAVED_AS[id] ?? id;
  test(`${id}: costs ${costs.join(', ')} cubes`, () => {
    costs.forEach((cost, level) => {
      const game = loadGame({ save: makeSave({ cubes: cost, [field]: level }) });
      assert.deepEqual(game.shopButton(id), { enabled: true, label: `${cost} cubes` });
      game.buy(id);
      assert.equal(game.stored()[field], level + 1, `level after paying ${cost}`);
      assert.equal(game.stored().cubes, 0, `cubes left after paying ${cost}`);
    });
  });

  test(`${id}: one cube short buys nothing`, () => {
    costs.forEach((cost, level) => {
      const game = loadGame({ save: makeSave({ cubes: cost - 1, [field]: level }) });
      assert.equal(game.shopButton(id).enabled, false);
      game.buy(id);
      assert.equal(game.save()[field], level);
      assert.equal(game.save().cubes, cost - 1);
    });
  });

  test(`${id}: stops at level ${costs.length}`, () => {
    const game = loadGame({ save: makeSave({ cubes: 1e6, [field]: costs.length }) });
    assert.deepEqual(game.shopButton(id), { enabled: false, label: 'Maxed' });
    game.buy(id);
    assert.equal(game.save()[field], costs.length);
    assert.equal(game.save().cubes, 1e6);
  });
}
