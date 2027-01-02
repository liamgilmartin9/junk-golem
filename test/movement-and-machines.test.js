import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runGolem } from '../src/logic/companion.js';
import { loadSave, newGame } from '../src/logic/game.js';
import { layoutJunk } from '../src/logic/layout.js';
import { seededRandom } from '../src/logic/random.js';
import { BASE_FRAME, distanceBetween, frameAt, frameTowards, placeFrom } from '../src/logic/planet.js';
import { closeTo, loadGame, makeSave, movedFrom, on, LAYOUT, MIDDLE } from './helpers/load-game.js';
import { CLEANING, BOTS, DATA, JUNK, RUSTY, UPGRADES, levels, top } from './helpers/data.js';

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

test(`The golem collects cans at first, up to ${JUNK.tierNames.at(UPGRADES.golemTier.tier.at(-1))} with better grabbers, never past your Scoop, and hauls them home`, () => {
  const earned = (type, scoop, golemTier, squish = 0) => {
    // The player stands nearby with a full Backpack, so only the golem can work.
    const { at } = LAYOUT[first(type)];
    const game = loadGame({ save: makeSave({ left: [first(type)], golemTier, scoop, squish, slots: UPGRADES.belly.capacity[0], ...on(placeFrom(DATA, frameAt(at), 0, 200)) }) });
    game.run(70);
    return game.save().cubes;
  };
  const { box, can, tire } = JUNK.types;
  assert.equal(earned('can', 0, 0), can.value);
  assert.equal(earned('box', box.tier, 0), 0, 'its grabber is too small');
  assert.equal(earned('box', 0, 1), 0, 'the Scoop is too small');
  assert.equal(earned('box', box.tier, 1), box.value);
  assert.equal(earned('tire', tire.tier, 2, 1), Math.round(tire.value * UPGRADES.squish.multiplier[1]), 'the Squisher multiplier counts for the golem too');
  const tooBig = Object.keys(JUNK.types).filter(type => JUNK.types[type].tier === UPGRADES.golemTier.tier.at(-1) + 1);
  assert.ok(tooBig.length);
  for (const type of tooBig) assert.equal(earned(type, top('scoop'), top('golemTier')), 0, type);
});

test('on the real Rusty the golem finds its way home past the rocks from every pile, and follows the player everywhere', () => {
  const { rocks } = loadGame().see().game, big = layoutJunk(DATA, seededRandom(RUSTY.layout.seed));
  const g = loadSave(DATA, newGame(DATA, big.slice(0, 1), rocks), makeSave({ scoop: 4 }));
  const walk = (game, seconds, until) => { let climbed = false; for (let i = 0; i < seconds * 20; i++) { game = runGolem(DATA, game, { move: { x: 0, y: 0 }, dt: 0.05 }).game; climbed ||= game.companion.climb > 0; if (until(game)) return { game, climbed, seconds: i / 20 }; } return null; };
  for (const pile of RUSTY.regions.flatMap(r => r.piles)) {
    const frame = frameTowards(DATA, BASE_FRAME, pile), straight = distanceBetween(DATA, frame.at, BASE_FRAME.at) / UPGRADES.golemSpeed.speed[0];
    const home = walk({ ...g, player: { ...g.player, ...frame }, companion: { ...g.companion, ...frame }, save: { ...g.save, golemPieces: 2, golemCargo: 2 } }, straight * 1.5 + 10, now => !now.save.golemPieces);
    assert.ok(home && !home.climbed, `home from ${JSON.stringify(pile)}`);
    const back = walk(home.game, straight * 1.5 + 10, now => distanceBetween(DATA, now.companion.at, frame.at) < 100);
    assert.ok(back && !back.climbed, `back to ${JSON.stringify(pile)}`);
  }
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
  assert.equal(pickedUp('can', { magnet: 1, cargo: 6, slots: UPGRADES.belly.capacity[0], crunched: Array(CLEANING.pack.cubes).fill(6) }), false, 'Belly full');
  assert.equal(pickedUp('box', { magnet: 1, scoop: top('scoop') }), false, 'boxes are not metal');
  assert.equal(pickedUp('car', { magnet: 1, scoop: JUNK.types.car.tier - 1, belly: top('belly') }), false, 'Scoop too small');
});
