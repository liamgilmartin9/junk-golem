import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carryLimit } from '../src/logic/belly.js';
import { runGolem } from '../src/logic/companion.js';
import { loadSave, newGame } from '../src/logic/game.js';
import { layoutJunk } from '../src/logic/layout.js';
import { seededRandom } from '../src/logic/random.js';
import { BASE_FRAME, distanceBetween, frameAt, frameTowards, placeFrom } from '../src/logic/planet.js';
import { closeTo, loadGame, makeSave, movedFrom, on, LAYOUT, MIDDLE } from './helpers/load-game.js';
import { BOTS, DATA, JUNK, RUSTY, UPGRADES, levels, top } from './helpers/data.js';

const first = type => LAYOUT.findIndex(j => j.type === type);

const bootsAt = level => UPGRADES.wheels.start + UPGRADES.wheels.each * level;
test(`Boots walk at ${levels('wheels').map(bootsAt).join(', ')}`, () => {
  levels('wheels').forEach(wheels => {
    const speed = bootsAt(wheels), game = loadGame({ address: '?2d', save: makeSave({ left: [], wheels }) });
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
  assert.ok(closeTo(movedFrom(MIDDLE, end(g => g.drag(300, 0))), [UPGRADES.wheels.start, 0]));
  assert.deepEqual(end(g => g.drag(0, 0)), MIDDLE);
});

test(`Windmills make ${UPGRADES.wind.cubesPerSecond.join(', ')} cubes per second`, () => {
  levels('wind').forEach(wind => {
    const game = loadGame({ save: makeSave({ left: [], wind }) });
    game.run(10);
    const { cubes } = game.save(); assert.ok(Math.abs(cubes - Math.floor(10 * UPGRADES.wind.cubesPerSecond[wind])) <= 1 + cubes * .01, `level ${wind}: ${cubes}`);
  });
});

test('The golem collects what the player can lift, never more, and hauls it home for the sell value', () => {
  const earned = (type, scoop, squish = 0) => {
    // The player stands nearby, too far away to reach it, so only the golem can work.
    const { at } = LAYOUT[first(type)];
    const game = loadGame({ save: makeSave({ left: [first(type)], each: 1, scoop, squish, ...on(placeFrom(DATA, frameAt(at), 0, 200)) }) });
    game.run(20);
    return [game.see().game.regionLeft.every(n => !n), game.see().game.save.golemUnits + (game.see().game.earned.hand > 0 || game.save().crumbs > 0 ? 1 : 0)];
  };
  for (const type of ['can', 'box', 'tire']) {
    const scoop = JUNK.types[type].tier * DATA.tools.levelsEach;
    assert.deepEqual(earned(type, scoop), [true, 1], type);
    if (scoop) assert.deepEqual(earned(type, scoop - 1)[0], false, `${type}: the tool is too weak`);
  }
});

test('on the real Rusty the golem finds its way home past the rocks from every pile, and follows the player everywhere', () => {
  const { rocks } = loadGame().see().game, big = layoutJunk(DATA, seededRandom(RUSTY.layout.seed));
  const g = loadSave(DATA, newGame(DATA, big.slice(0, 1), rocks), makeSave({ scoop: top('scoop') }));
  const walk = (game, seconds, until) => { let climbed = false; for (let i = 0; i < seconds * 20; i++) { game = runGolem(DATA, game, { move: { x: 0, y: 0 }, dt: 0.05 }).game; climbed ||= game.companion.climb > 0; if (until(game)) return { game, climbed, seconds: i / 20 }; } return null; };
  for (const pile of RUSTY.regions.flatMap(r => r.piles)) {
    const frame = frameTowards(DATA, BASE_FRAME, pile), straight = distanceBetween(DATA, frame.at, BASE_FRAME.at) / UPGRADES.golem.speed.start;
    const home = walk({ ...g, player: { ...g.player, ...frame }, companion: { ...g.companion, ...frame }, save: { ...g.save, golemUnits: 2, golemCargo: 200 } }, straight * 1.5 + 10, now => !now.save.golemUnits);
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
    return game.save().slots > (changes.slots ?? 0); // and not by the golem
  };
  assert.equal(pickedUp('can', { magnet: 0 }), false);
  assert.equal(pickedUp('can', { magnet: 1 }), true);
  assert.equal(pickedUp('can', { magnet: 1, cargo: 6, slots: carryLimit(DATA, makeSave({ left: [first('can')] })) }), false, 'Backpack full');
  assert.equal(pickedUp('box', { magnet: 1, scoop: top('scoop') }), false, 'boxes are not metal');
  assert.equal(pickedUp('car', { magnet: 1, scoop: JUNK.types.car.tier * DATA.tools.levelsEach - 1 }), false, 'the tool is too weak');
});
