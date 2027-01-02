import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shortNumber } from '../src/logic/numbers.js';
import { loadGame, makeSave } from './helpers/load-game.js';
import { IDS, TOOLS, UPGRADES, costs, top } from './helpers/data.js';

for (const id of IDS) {
  const all = costs(id), { levels } = UPGRADES[id], some = [...new Set([0, 1, 9, 10, 19, 29, levels - 1])].filter(l => l < levels);
  test(`${id}: every level costs what data/ says, and costs just that`, () => {
    for (const level of some) {
      const cost = all[level], game = loadGame({ save: makeSave({ cubes: cost, [id]: level }) });
      assert.deepEqual(game.shopButton(id), { enabled: true, label: `${shortNumber(cost)} cubes` });
      game.buy(id);
      assert.equal(game.stored()[id], level + 1, `level after paying ${cost}`);
      assert.equal(game.stored().cubes, 0, `cubes left after paying ${cost}`);
    }
  });

  test(`${id}: one cube short buys nothing`, () => {
    for (const level of some.slice(0, 3)) {
      const game = loadGame({ save: makeSave({ cubes: all[level] - 1, [id]: level }) });
      assert.equal(game.shopButton(id).enabled, false);
      game.buy(id); game.buyMax(id);
      assert.deepEqual([game.save()[id], game.save().cubes], [level, all[level] - 1]);
    }
  });

  test(`${id}: stops at level ${levels}`, () => {
    const game = loadGame({ save: makeSave({ cubes: 1e14, [id]: levels }) });
    assert.deepEqual(game.shopButton(id), { enabled: false, label: 'Maxed' });
    game.buy(id);
    assert.deepEqual([game.save()[id], game.save().cubes], [levels, 1e14]);
  });
}

test('Buy max buys as many levels as there are cubes for, and a new tool on its own', () => {
  const paid = costs('belly').slice(3, 8).reduce((a, b) => a + b), game = loadGame({ save: makeSave({ belly: 3, cubes: paid + 1 }) });
  assert.match(game.html('rows'), /data-max="belly">Buy max \+5</);
  game.buyMax('belly');
  assert.deepEqual([game.save().belly, game.save().cubes], [8, 1]);
  const rich = loadGame({ save: makeSave({ cubes: 1e14 }) });
  rich.buyMax('scoop');
  assert.equal(rich.save().scoop, TOOLS.levelsEach, 'it stops at the new tool, to show it');
  rich.buyMax('belly');
  assert.equal(rich.save().belly, top('belly'));
});
