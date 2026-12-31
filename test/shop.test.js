import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGame, makeSave } from './helpers/load-game.js';

// Shop button name, name in the save file, and the cost of each level.
const UPGRADES = [
  ['scoop', 'scoop', [15, 50, 200, 800]],
  ['belly', 'belly', [10, 30, 90, 270, 800]],
  ['wheels', 'wheels', [8, 25, 75, 225]],
  ['squish', 'squish', [20, 60, 180, 540]],
  ['helper', 'helpers', [100, 200, 400, 800, 1600, 3200]],
  ['wind', 'wind', [40, 120, 360]],
  ['magnet', 'magnet', [100]],
];

for (const [id, field, costs] of UPGRADES) {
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
