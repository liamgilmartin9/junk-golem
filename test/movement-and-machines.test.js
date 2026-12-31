import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGame, makeSave, LAYOUT } from './helpers/load-game.js';

const first = type => LAYOUT.findIndex(j => j.type === type);

test('Wheels drive at 130, 170, 215, 265, 320', () => {
  [130, 170, 215, 265, 320].forEach((speed, wheels) => {
    const game = loadGame({ save: makeSave({ left: [], wheels }) });
    game.key('d', true);
    game.run(1);
    game.key('d', false);
    game.run(1);
    assert.equal(game.save().px, 1500 + speed);
  });
});

test('Windmills make 0.5 cubes per second per level', () => {
  [0, 5, 10, 15].forEach((cubes, wind) => {
    const game = loadGame({ save: makeSave({ left: [], wind }) });
    game.run(10.1);
    assert.equal(game.save().cubes, cubes, `level ${wind}`);
  });
});

test('Helper bots collect up to your Scoop level, never past tires and bikes, and haul it home', () => {
  const earned = (type, scoop, squish = 0) => {
    // The golem waits far away with a full Belly, so only the helper can work.
    const game = loadGame({ save: makeSave({ left: [first(type)], helpers: 1, scoop, squish, slots: 5, px: 2900, py: 50 }) });
    game.run(50);
    return game.save().cubes;
  };
  assert.equal(earned('box', 0), 0);
  assert.equal(earned('box', 1), 3);
  assert.equal(earned('tire', 2, 1), 12, 'the Squisher multiplier counts for helpers too');
  assert.equal(earned('car', 4), 0);
});

test('Magnet Arm pulls in metal junk you can carry, and nothing else', () => {
  const pickedUp = (type, changes) => {
    const i = first(type);
    const side = LAYOUT[i].y > 450 ? -100 : 100; // 100 away, towards the middle of the map
    const game = loadGame({ save: makeSave({ left: [i], px: LAYOUT[i].x, py: LAYOUT[i].y + side, ...changes }) });
    game.run(1);
    return !game.save().alive.includes('1');
  };
  assert.equal(pickedUp('can', { magnet: 0 }), false);
  assert.equal(pickedUp('can', { magnet: 1 }), true);
  assert.equal(pickedUp('can', { magnet: 1, slots: 5 }), false, 'Belly full');
  assert.equal(pickedUp('box', { magnet: 1, scoop: 4 }), false, 'boxes are not metal');
  assert.equal(pickedUp('car', { magnet: 1, scoop: 2, belly: 5 }), false, 'Scoop too small');
});
