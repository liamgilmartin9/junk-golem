import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frameAt, placeFrom } from '../src/logic/planet.js';
import { closeTo, loadGame, makeSave, movedFrom, on, LAYOUT, MIDDLE } from './helpers/load-game.js';
import { BOTS, DATA, JUNK, UPGRADES, levels, top } from './helpers/data.js';

const first = type => LAYOUT.findIndex(j => j.type === type);

test(`Wheels drive at ${UPGRADES.wheels.speed.join(', ')}`, () => {
  UPGRADES.wheels.speed.forEach((speed, wheels) => {
    const game = loadGame({ address: '?2d', save: makeSave({ left: [], wheels }) });
    game.key('d', true);
    game.run(1);
    game.key('d', false);
    game.run(1);
    assert.ok(closeTo(movedFrom(MIDDLE, game.save()), [speed, 0]), `${movedFrom(MIDDLE, game.save())}`);
  });
});

test('view from above: dragging drives the same as the keys, and holding still stops', () => {
  const end = start => {
    const game = loadGame({ address: '?2d', save: makeSave({ left: [] }) });
    start(game);
    game.run(1);
    const { px, py, pz } = game.save();
    return { px, py, pz };
  };
  assert.deepEqual(end(g => g.drag(300, 0)), end(g => g.key('d', true)));
  assert.deepEqual(end(g => g.drag(0, -300)), end(g => g.key('ArrowUp', true)));
  assert.ok(closeTo(movedFrom(MIDDLE, end(g => g.drag(300, 0))), [UPGRADES.wheels.speed[0], 0]));
  assert.deepEqual(end(g => g.drag(0, 0)), MIDDLE);
});

test(`Windmills make ${UPGRADES.wind.cubesPerSecond} cubes per second per level`, () => {
  levels('wind').forEach(wind => {
    const game = loadGame({ save: makeSave({ left: [], wind }) });
    game.run(10.1);
    assert.equal(game.save().cubes, Math.floor(10 * wind * UPGRADES.wind.cubesPerSecond), `level ${wind}`);
  });
});

test(`Helper bots collect up to your Scoop level, never past ${JUNK.tierNames[BOTS.helper.maxTier]}, and haul it home`, () => {
  const earned = (type, scoop, squish = 0) => {
    // The player waits far away with a full Belly, so only the helper can work.
    const game = loadGame({ save: makeSave({ left: [first(type)], helpers: 1, scoop, squish, slots: UPGRADES.belly.capacity[0], }) });
    game.run(90);
    return game.save().cubes;
  };
  const { box, tire } = JUNK.types;
  assert.equal(earned('box', box.tier - 1), 0);
  assert.equal(earned('box', box.tier), box.value);
  assert.equal(earned('tire', tire.tier, 1), Math.round(tire.value * UPGRADES.squish.multiplier[1]), 'the Squisher multiplier counts for helpers too');
  const tooBig = Object.keys(JUNK.types).filter(type => JUNK.types[type].tier === BOTS.helper.maxTier + 1);
  assert.ok(tooBig.length);
  for (const type of tooBig) assert.equal(earned(type, top('scoop')), 0, type);
});

test('Magnet Arm pulls in metal junk you can carry, and nothing else', () => {
  const away = 100;
  assert.ok(away > BOTS.player.reach + UPGRADES.magnet.extraReach + JUNK.types.car.radius, 'out of normal reach');
  assert.ok(away < UPGRADES.magnet.range, 'inside the magnet range');
  const pickedUp = (type, changes) => {
    const i = first(type);
    const game = loadGame({ save: makeSave({ left: [i], ...on(placeFrom(DATA, frameAt(LAYOUT[i].at), 0, away)), ...changes }) });
    game.run(1);
    return !game.save().alive.includes('1');
  };
  assert.equal(pickedUp('can', { magnet: 0 }), false);
  assert.equal(pickedUp('can', { magnet: 1 }), true);
  assert.equal(pickedUp('can', { magnet: 1, slots: UPGRADES.belly.capacity[0] }), false, 'Belly full');
  assert.equal(pickedUp('box', { magnet: 1, scoop: top('scoop') }), false, 'boxes are not metal');
  assert.equal(pickedUp('car', { magnet: 1, scoop: JUNK.types.car.tier - 1, belly: top('belly') }), false, 'Scoop too small');
});
