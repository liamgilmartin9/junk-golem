// Tests the rule files in src/logic/ directly, without a page. They use a small
// made-up planet with round numbers, so changing the real balance in data/
// can't break them. The other tests check the real numbers in the built game.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canScoop, collectJunk } from '../src/logic/collecting.js';
import { bellyCapacity, canCarry, carryLimit } from '../src/logic/belly.js';
import { sell } from '../src/logic/earning.js';
import { drivePlayer } from '../src/logic/driving.js';
import { STEPS, loadSave, newGame, startOver } from '../src/logic/game.js';
import { chooseJunk, runGolem, steerAround } from '../src/logic/companion.js';
import { layoutJunk, layoutPlants } from '../src/logic/layout.js';
import { magnetPulls } from '../src/logic/magnet.js';
import { moveFromDrag, moveFromKeys } from '../src/logic/moves.js';
import { seededRandom } from '../src/logic/random.js';
import { squishAtPad } from '../src/logic/squish.js';
import { buyUpgrade, canBuy, upgradeCost } from '../src/logic/upgrades.js';
import { runWindmills } from '../src/logic/windmills.js';
import { cleanFraction, planetFraction, regionAt, takeBites } from '../src/logic/regions.js';
import { BASE_FRAME, RADIANS, distanceBetween, localSpot, moveFrame, placeFrom } from '../src/logic/planet.js';
import { freeze } from './helpers/freeze.js';
import { DATA } from './helpers/data.js';

const TINY = freeze({
  bots: {
    player: { reach: 20, bodyRadius: 10, turnSpeed: 5, startRightOfBase: 50 },
    companion: {
      reach: 5, bodyRadius: 10, turnSpeed: 5, dropOffRadius: 30, grabSeconds: 0.2, workRadius: 300, leash: 700, leaveForPlayer: 40,
      follow: { distance: 40, side: 180, slack: 30, hurry: 1.5 }, lookAhead: 200, roomAroundRocks: 5, stuckSeconds: 1, climbSeconds: 1,
    },
  },
  junk: {
    types: {
      cup: { tier: 0, radius: 10, metal: true },
      sofa: { tier: 1, radius: 10, metal: false },
      bus: { tier: 2, radius: 10, metal: true },
    },
    tierNames: ['cups', 'sofas', 'buses'],
  },
  // So big that the ground is as good as flat. Region A is everything within 900 of the base.
  rusty: {
    radius: 1e6, borderBend: 0, base: { squishRadius: 50 },
    regions: [
      { name: 'A', needsScoop: 0, worth: 2, layers: 1, junkPerPiece: 1, land: { away: 0, bearing: 0, radius: 900 / 1e6 / RADIANS }, junk: [{ type: 'cup', count: 3 }], piles: [{ away: 300 / 1e6 / RADIANS, bearing: 0, radius: 100, share: 1 }], rocks: [] },
      { name: 'B', needsScoop: 1, worth: 10, layers: 1, junkPerPiece: 1, pad: { away: 1100 / 1e6 / RADIANS, bearing: 0, cost: 7 }, land: { from: 0, to: 360 }, junk: [{ type: 'sofa', count: 2 }], piles: [{ away: 1400 / 1e6 / RADIANS, bearing: 0, radius: 200, share: 1 }], rocks: [{ shape: 'rock', count: 2, size: [1, 2], radius: 20, height: 30 }] },
    ],
    landmark: { away: 90, bearing: 0, footRadius: 100, footHeight: 100 },
    windmillSpots: [{ x: -50, y: -250 }],
    layout: { seed: 1, triesPerPiece: 40, closeness: 1.2, clearAroundBase: 140, clearAroundWindmills: 40, triesForRocks: 50, gapAroundRocks: 10, gapAtBorders: 10, plants: 8, stones: 4 },
  },
  // One patch for each region, of one layer, with 1 junk in every piece, so these tests only hear about regions. piles.test.js and cleaning-rules.test.js have more.
  cleaning: {
    pack: { cubes: 2 }, worth: { junkPerCube: 1 }, mostCubes: 1e6, milestones: [], patches: { perRegion: 1, lastPieces: 1 }, layers: { lastShare: 1 }, income: { overSeconds: 60, leastSeconds: 10 },
    sweep: { holdSeconds: 0.2, eager: 1, farthestFromHome: 1000 }, pads: { radius: 30, buildWithin: 60, clearAround: 50 }, haul: { nearby: 100, grabs: 2 }, chain: { pauseSeconds: 1, pitchSteps: [0, 12] },
  },
  // So many bites a second that these tests don't have to wait for them.
  tools: { levelsEach: 1, tiers: ['Hands', 'Hook', 'Crane'].map(name => ({ name, degrees: 60, range: 100, speed: 100, atOnce: 2, bites: 100 })) },
  view3d: { camera: { defaultZoom: 50 } },
  looks: DATA.looks, species: DATA.species, automation: DATA.automation, vehicles: { ...DATA.vehicles, parts: {} },
  oldrusty: DATA.oldrusty,
  upgrades: {
    steps: { most: 1.5, every: 10, big: 3 },
    scoop: { name: 'Tool power', levels: 2, start: 1, costs: { first: 10, grows: [2] } },
    belly: { name: 'Belly', levels: 1, start: 4, costs: { first: 10, grows: [2] } },
    wheels: { name: 'Wheels', levels: 1, start: 100, each: 100, costs: { first: 10, grows: [2] } },
    squish: { name: 'Sell value', levels: 2, start: 1, costs: { first: 10, grows: [2] } },
    golem: { name: 'Golem power', levels: 2, start: 2, speed: { start: 100, each: 100 }, costs: { first: 30, grows: [2] } },
    wind: { name: 'Windmill', levels: 2, cubesPerSecond: [0, 0.5, 1], costs: { first: 10, grows: [2] } },
    magnet: { name: 'Magnet Arm', levels: 1, costs: { first: 10, grows: [2] }, range: 100, pullSpeed: 50, extraReach: 5 },
  },
});

/* Places in these tests are x and y, with the base at 100, 500 and region B from x 1000 on. */
const P = (x, y = 500) => placeFrom(TINY, BASE_FRAME, x - 100, y - 500);
const X = ({ at }) => localSpot(TINY, BASE_FRAME, at).x + 100;
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} is not ${b}`);
const piece = (type, x, y = 500) => ({ type, at: P(x, y), region: x < 1000 ? 0 : 1, r: 10, rot: 0, alive: 1 });
/** A game with this junk and these changes to the save, the player at x and the golem 40 behind them, or as in `golem`. Any rule that changes it instead of returning a new one throws an error. */
function game({ junk = [piece('cup', 900), piece('sofa', 1900)], x = 500, rocks = [], golem: { x: golemX = x - 40, ...golem } = {}, ...save } = {}) {
  const fresh = newGame(TINY, junk, rocks), g = loadSave(TINY, fresh, { ...fresh.save, ...save });
  return freeze({ ...g, player: { ...moveFrame(TINY, BASE_FRAME, x - 100, 0), a: 0 }, region: regionAt(TINY, P(x)), companion: { ...g.companion, ...moveFrame(TINY, BASE_FRAME, golemX - 100, 0), a: 0, ...golem } });
}
const STILL = { x: 0, y: 0 };
const types = events => events.map(e => e.type);
/** The game without these pieces. */
const take = (g, ...list) => takeBites(TINY, g, list.map(i => ({ i, most: 1 })));
const FULL = { slots: 12, cargo: 24 };

test('rule: keys and drags give the same moves', () => {
  assert.deepEqual(moveFromKeys({ d: 1 }), { x: 1, y: 0 });
  assert.deepEqual(moveFromKeys({ arrowright: 1 }), moveFromDrag(200, 0, 50));
  assert.deepEqual(moveFromKeys({ a: 1, d: 1 }), STILL);
  const corner = moveFromKeys({ w: 1, arrowleft: 1 }), drag = moveFromDrag(-300, -300, 50);
  for (const axis of ['x', 'y']) {
    assert.ok(Math.abs(corner[axis] + Math.SQRT1_2) < 1e-9);
    assert.ok(Math.abs(corner[axis] - drag[axis]) < 1e-9);
  }
  assert.deepEqual(moveFromDrag(25, 0, 50), { x: 0.5, y: 0 }, 'a half-way drag drives at half speed');
});

test('rule: driving uses the Wheels speed and time', () => {
  const drive = (g, x, dt = 0.1) => X(drivePlayer(TINY, g, { move: { x, y: 0 }, dt }).game.player);
  near(drive(game(), 1), 510);
  near(drive(game({ wheels: 1 }), -0.5), 490);
});

test('rule: a closed region stops the player, which slides along the border, and the right Scoop opens it', () => {
  const go = (g, move) => drivePlayer(TINY, g, { move, dt: 0.1 });
  const closed = go(game({ x: 995 }), { x: 1, y: 0 });
  assert.deepEqual(closed.events, [{ type: 'regionClosed', region: 1 }]);
  assert.equal(closed.game.region, 0);
  assert.ok(X(closed.game.player) < 1000);
  const slid = go(game({ x: 999.9 }), { x: Math.SQRT1_2, y: Math.SQRT1_2 }).game.player;
  const { x, y } = localSpot(TINY, moveFrame(TINY, BASE_FRAME, 899.9, 0), slid.at);
  assert.ok(x <= 0.1 && y > 3, `slid ${x}, ${y}`);
  assert.deepEqual(go(game({ x: 995, scoop: 1 }), { x: 1, y: 0 }).events, [{ type: 'enteredRegion', region: 1 }]);
  near(X(go(game({ x: 1500 }), { x: 1, y: 0 }).game.player), 1510); // already inside, it is not stuck
});

test('rule: the player walks around the big things that stay', () => {
  const rock = { at: P(540), r: 20 }, go = y => drivePlayer(TINY, game({ rocks: [rock] }), { move: { x: 1, y }, dt: 0.2 }).game.player;
  near(distanceBetween(TINY, go(0).at, rock.at), 30);
  assert.ok(distanceBetween(TINY, go(0.5).at, rock.at) >= 30 - 1e-3);
});

test('rule: the player turns the short way round', () => {
  const g = game();
  const { a } = drivePlayer(TINY, { ...g, player: { ...g.player, a: 3 } }, { move: { x: -1, y: -0.1 }, dt: 0.1 }).game.player;
  assert.ok(a > 3 && a < 3.3, `turned to ${a}`);
});

test('rule: driving into another region is noticed once, and not on the first step', () => {
  const g = game({ x: 995, scoop: 1 }), input = { move: { x: 1, y: 0 }, dt: 0.1 };
  const crossed = drivePlayer(TINY, g, input);
  assert.deepEqual(crossed.events, [{ type: 'enteredRegion', region: 1 }]);
  assert.deepEqual(drivePlayer(TINY, crossed.game, input).events, []);
  assert.deepEqual(drivePlayer(TINY, { ...g, region: -1 }, input).events, []);
});

test('rule: each Scoop level opens one more tier of junk', () => {
  const open = scoop => Object.keys(TINY.junk.types).filter(type => canScoop(TINY, { scoop }, type));
  assert.deepEqual([0, 1, 2].map(open), [['cup'], ['cup', 'sofa'], ['cup', 'sofa', 'bus']]);
});

test('rule: the Belly takes junk until its space and the room for cubes run out', () => {
  assert.deepEqual([bellyCapacity(TINY, game({ belly: 1 }).save), carryLimit(TINY, game({ belly: 1 }).save)], [6, 18]);
  assert.deepEqual([11, 12].map(slots => canCarry(TINY, game({ slots }).save)), [true, false]);
});

test('rule: collecting picks up everything in reach, the nearest first', () => {
  const junk = [piece('cup', 510), piece('cup', 495), piece('cup', 531)];
  const { game: after, events } = collectJunk(TINY, game({ junk, cargo: 2, slots: 1 }), { dt: 0.1 });
  assert.deepEqual(after.junk.map(j => j.alive), [0, 0, 1], 'the last is out of reach');
  assert.deepEqual([after.save.cargo, after.save.slots], [6, 3]);
  assert.deepEqual(events, [495, 510].map(x => ({ type: 'collected', at: P(x), units: 1, worth: 2, kind: 'cup', gone: true })));
});

test('rule: only so many bites a second, and standing still never saves up more than one', () => {
  const slow = { ...TINY, tools: { ...TINY.tools, tiers: TINY.tools.tiers.map(tool => ({ ...tool, bites: 2 })) } }, junk = Array.from({ length: 9 }, (_, i) => piece('cup', 496 + i));
  const eaten = (g, seconds) => { for (let t = 0; t < seconds * 20; t++) g = collectJunk(slow, g, { dt: 0.05 }).game; return g; };
  const taken = g => g.junk.filter(j => !j.alive).length;
  assert.equal(taken(eaten(game({ junk }), 2.01)), 5, 'one right away, and then 2 a second');
  const waited = eaten(game({ junk: [piece('cup', 800), ...junk.map(j => ({ ...j, at: P(700) }))] }), 5);
  assert.equal(waited.chew, 1);
});

test('rule: junk that is too big blocks the way, a full Backpack does not, and both say why', () => {
  const at = x => [piece('sofa', x)];
  const small = collectJunk(TINY, game({ junk: at(515) }), { dt: 0.1 });
  assert.deepEqual(small.events, [{ type: 'scoopTooSmall', tier: 1 }]);
  near(X(small.game.player), 495); // pushed back until they just touch
  const full = collectJunk(TINY, game({ junk: at(515), scoop: 1, ...FULL }), { dt: 0.1 });
  assert.deepEqual(full.events, [{ type: 'bellyFull' }]);
  assert.equal(full.game.save.slots, 12);
  near(X(full.game.player), 500); // with a full Belly the player can walk through it, or it could be stuck in close junk for good
  near(X(collectJunk(TINY, game({ junk: at(525) }), { dt: 0.1 }).game.player), 500); // near but not touching
});

test('rule: the Magnet Arm pulls metal junk that can be carried, and reaches a little further', () => {
  const pulled = (type, changes) => Math.round(1000 * X(collectJunk(TINY, game({ junk: [piece(type, 580)], magnet: 1, ...changes }), { dt: 0.1 }).game.junk[0])) / 1000;
  assert.equal(pulled('cup'), 575);
  assert.equal(pulled('cup', { magnet: 0 }), 580);
  assert.equal(pulled('cup', FULL), 580, 'Belly full');
  assert.equal(pulled('sofa', { scoop: 2 }), 580, 'not metal');
  assert.equal(pulled('bus', { scoop: 1 }), 580, 'Scoop too small');
  assert.equal(magnetPulls(TINY, { magnet: 1 }, piece('cup', 0), 109), true);
  assert.equal(magnetPulls(TINY, { magnet: 1 }, piece('cup', 0), 110), false, 'out of range');
  const reached = magnet => collectJunk(TINY, game({ junk: [piece('cup', 533)], magnet }), { dt: 0 }).game.junk[0].alive;
  assert.deepEqual([reached(0), reached(1)], [1, 0]);
});

test('rule: junk sells for what it is worth times the sell value, and parts of cubes are never lost or won', () => {
  const pays = (squish, worth, crumbs = 0) => { const { cubes, game: after } = sell(TINY, game({ squish, crumbs }), 'hand', worth); return [cubes, after.save.cubes, after.save.crumbs]; };
  assert.deepEqual([pays(0, 7), pays(1, 7), pays(1, 7, 50), pays(2, 1)], [[7, 7, 0], [10, 10, 50], [11, 11, 0], [2, 2, 25]]);
  let little = game({ squish: 1 });
  for (let i = 0; i < 40; i++) ({ game: little } = sell(TINY, little, 'hand', 1));
  assert.deepEqual([little.save.cubes, little.save.crumbs], [60, 0], 'selling one by one gives just as much');
  assert.equal(sell(TINY, game({ cubes: 1e6 - 3 }), 'hand', 50).game.save.cubes, 1e6, 'never past the highest number');
});

test('rule: SQUISH empties the Backpack, only on the pad and only when there is something in it', () => {
  const { game: after, events } = squishAtPad(TINY, game({ x: 149, cubes: 1, cargo: 10, slots: 5, squish: 1 }));
  assert.deepEqual([after.save.cubes, after.save.cargo, after.save.slots], [16, 0, 0]);
  assert.deepEqual(events, [{ type: 'squished', cubes: 15, at: BASE_FRAME.at, region: -1 }]);
  for (const g of [game({ x: 151, cargo: 10, slots: 5 }), game({ x: 100 })]) assert.deepEqual(squishAtPad(TINY, g), { game: g, events: [] });
});

test('rule: taking junk cleans its region, then the planet, and says so once', () => {
  const g = game({ junk: [piece('cup', 900), piece('cup', 800), piece('sofa', 1900)] });
  const one = take(g, 0);
  assert.deepEqual(one.events, []);
  assert.deepEqual([cleanFraction(one.game, 0), cleanFraction(one.game, 1)], [0.5, 0]);
  near(planetFraction(one.game), 1 / 3);
  const two = take(one.game, 1);
  assert.deepEqual(two.events, [{ type: 'regionCleaned', region: 0 }]);
  assert.equal(two.game.save.done, 0);
  near(planetFraction(two.game), 2 / 3);
  const three = take(two.game, 2);
  assert.deepEqual(three.events, [{ type: 'regionCleaned', region: 1 }, { type: 'planetCleaned' }]);
  assert.equal(three.game.save.done, 1);
  assert.equal(planetFraction(three.game), 1);
  assert.deepEqual(types(take({ ...two.game, save: { ...two.game.save, done: 1 } }, 2).events), ['regionCleaned'], 'a finished planet is not finished again');
});

test('rule: the golem goes to the nearest junk the player can lift near them, and leaves alone what is right next to them', () => {
  const junk = [piece('cup', 760), piece('cup', 700), piece('sofa', 620), piece('bus', 640), piece('cup', 520)];
  const choose = changes => chooseJunk(TINY, game({ junk, ...changes }));
  assert.equal(choose(), 1);
  assert.equal(choose({ scoop: 1 }), 2);
  assert.equal(choose({ scoop: 2 }), 2, 'the nearest to the golem');
  assert.equal(chooseJunk(TINY, game({ junk: [piece('cup', 1010)], x: 900 })), null, 'never in a closed region');
  assert.equal(chooseJunk(TINY, game({ junk: [piece('cup', 1010)], x: 900, scoop: 1 })), 0);
});

test('rule: the golem goes on with its pile when the player walks home, comes along to a new one, and never stays far behind', () => {
  const junk = [piece('cup', 800), piece('cup', 150)], choose = (x, more = {}) => chooseJunk(TINY, game({ junk, x, golem: { x: 780 }, ...more }));
  assert.equal(choose(700), 0);
  assert.equal(choose(480, { junk: [junk[0]] }), 0, 'the player is gone, but the golem is still at the pile');
  assert.equal(choose(300), 1, 'there is junk where the player is now');
  assert.equal(choose(90, { junk: [junk[0]] }), null, 'the player is too far away');
});

test('rule: the golem fills its bin, brings it home, and is paid with the sell value', () => {
  const step = (g, dt = 0.05) => runGolem(TINY, g, { move: STILL, dt });
  const start = game({ junk: [piece('cup', 600), piece('cup', 640), piece('sofa', 1900)], squish: 1, golem: { x: 582 } });
  const got = step(start);
  assert.deepEqual(got.events, [{ type: 'golemCollected', at: P(600) }]);
  assert.deepEqual([got.game.save.golemUnits, got.game.save.golemCargo, got.game.companion.target, got.game.companion.busy], [1, 2, null, 0.2]);
  assert.deepEqual([got.game.junk[0].alive, got.game.save.cargo], [0, 0], 'it has its own bin');
  assert.equal(X(step(got.game).game.companion), X(got.game.companion), 'picking up takes a moment');
  let g = got.game; const events = [];
  for (let i = 0; i < 300; i++) { const r = step(g); g = freeze(r.game); events.push(...r.events); if (g.companion.homing) assert.equal(g.save.golemUnits, 2, 'not before it is full'); }
  assert.deepEqual(events.map(e => e.type), ['golemCollected', 'regionCleaned', 'golemDelivered']);
  assert.deepEqual([g.save.cubes, g.save.golemUnits, g.save.golemCargo], [6, 0, 0], '4 times 1.5');
  assert.ok(Math.abs(X(g.companion) - 460) < 35, 'and it is back with the player');
});

test('rule: a bin that is not full goes home too when nothing is left, and a full one does not pick up more', () => {
  const none = { junk: [piece('sofa', 1900)], golemCargo: 2, golemUnits: 1 };
  assert.equal(runGolem(TINY, game(none), { move: STILL, dt: 0.1 }).game.companion.homing, true);
  near(X(runGolem(TINY, game(none), { move: STILL, dt: 0.1 }).game.companion), 450);
  const better = changes => ({ ...game(changes), save: { ...game(changes).save, golem: 1 } }); // in game(), golem is where it stands
  near(X(runGolem(TINY, better(none), { move: STILL, dt: 0.1 }).game.companion), 440);
  const full = { junk: [piece('cup', 600)], golemCargo: 4, golemUnits: 2, golem: { x: 600 } }, kept = runGolem(TINY, game(full), { move: STILL, dt: 0.1 });
  assert.deepEqual([kept.events, kept.game.companion.homing], [[], true]);
  assert.equal(types(runGolem(TINY, better(full), { move: STILL, dt: 0.1 }).events)[0], 'golemCollected', 'a bigger bin has room');
});

test('rule: the golem picks something else when its junk is gone', () => {
  const g = game({ junk: [piece('cup', 600), piece('cup', 700)], golem: { target: 0 } });
  assert.equal(runGolem(TINY, take(g, 0).game, { move: STILL, dt: 0.1 }).game.companion.target, 1);
});

test('rule: with nothing to do the golem follows the player, faster than they walk, and then stands still', () => {
  let g = game({ junk: [piece('sofa', 1900)], wheels: 1, golem: { x: 200 } });
  assert.ok(Math.abs(X(runGolem(TINY, g, { move: STILL, dt: 0.1 }).game.companion) - 230) < 0.01, '1.5 times the speed of the player');
  for (let i = 0; i < 40; i++) g = runGolem(TINY, g, { move: STILL, dt: 0.1 }).game;
  near(X(g.companion), X(runGolem(TINY, g, { move: STILL, dt: 0.1 }).game.companion));
  assert.ok(Math.abs(X(g.companion) - 460) < 5 && g.companion.resting);
});

test('rule: the golem walks around rocks instead of getting stuck', () => {
  const walk = rocks => { // from far behind the player, with the rocks exactly in between
    let g = game({ junk: [piece('sofa', 1900)], x: 800, rocks, golem: { x: 200 } }), closest = Infinity, climbed = false;
    for (let i = 0; i < 200 && !(i && g.companion.resting); i++) { g = runGolem(TINY, g, { move: STILL, dt: 0.1 }).game; closest = Math.min(closest, ...rocks.map(r => distanceBetween(TINY, g.companion.at, r.at) - r.r)); climbed ||= g.companion.climb > 0; }
    return { arrived: Math.abs(X(g.companion) - 760) < 30, closest, climbed, seconds: g.time };
  };
  for (const rocks of [[{ at: P(480), r: 60 }], [{ at: P(480), r: 150 }], [{ at: P(400, 490), r: 50 }, { at: P(600, 540), r: 60 }]]) {
    const { arrived, climbed, closest } = walk(rocks);
    assert.ok(arrived && !climbed && closest >= 10 - 1e-3, `arrived ${arrived}, climbed ${climbed}, came as close as ${closest}`);
  }
  const one = [{ at: P(480), r: 60 }], from = game({ rocks: one, golem: { x: 400 } });
  assert.ok(Math.abs(steerAround(TINY, from, from.companion, 0, 300).angle) > 0.5);
  assert.equal(steerAround(TINY, from, from.companion, Math.PI, 300).angle, Math.PI, 'a rock behind it does not matter');
  assert.equal(steerAround(TINY, from, from.companion, 0, 4).angle, 0, 'nor one behind its goal');
});

test('rule: a golem that still gets stuck climbs over after a moment', () => {
  // A wall without any gaps.
  const wall = Array.from({ length: 21 }, (_, i) => ({ at: P(500, 500 + (i - 10) * 50), r: 40 }));
  let g = game({ junk: [piece('sofa', 1900)], x: 800, rocks: wall, golem: { x: 200 } });
  for (let i = 0; i < 400 && !(i && g.companion.resting); i++) g = runGolem(TINY, g, { move: STILL, dt: 0.1 }).game;
  assert.ok(Math.abs(X(g.companion) - 760) < 30, `ended at ${X(g.companion)}`);
});

test('rule: windmills pay whole cubes and keep the rest for later', () => {
  const run = (g, dt) => runWindmills(TINY, g, { dt });
  const early = run(game({ wind: 1 }), 1.5);
  assert.deepEqual([early.game.save.cubes, early.game.windmillCubes, early.events], [0, 0.75, []]);
  const paid = run(early.game, 1);
  assert.deepEqual([paid.game.save.cubes, paid.game.windmillCubes, paid.events], [1, 0.25, [{ type: 'windmillsPaid', cubes: 1 }]]);
  assert.equal(run(game({ wind: 2 }), 5).game.save.cubes, 5);
  const none = game();
  assert.equal(run(none, 10).game, none);
});

test('rule: buying takes the cubes and adds one level, or does nothing', () => {
  const after = buyUpgrade(TINY, game({ cubes: 25, scoop: 1 }), 'scoop');
  assert.deepEqual([after.save.cubes, after.save.scoop], [5, 2]);
  assert.equal(buyUpgrade(TINY, game({ cubes: 19, scoop: 1 }), 'scoop'), null);
  assert.equal(buyUpgrade(TINY, game({ cubes: 999, scoop: 2 }), 'scoop'), null);
  assert.equal(upgradeCost(TINY, { scoop: 2 }, 'scoop'), null);
  assert.equal(canBuy(TINY, { scoop: 0, cubes: 10 }, 'scoop'), true);
});

test('rule: one frame runs every step, using only the time and moves it is given', () => {
  const play = () => {
    let g = game({ junk: [piece('cup', 540), piece('sofa', 1900)], wind: 1 }); // with the sofa still to come, the golem would help out with cubes
    g = { ...g, save: { ...g.save, cubes: 1000 } };
    const events = [];
    for (let i = 0; i < 100; i++) {
      for (const step of STEPS) {
        const result = step(TINY, g, { move: { x: i < 20 ? 1 : -1, y: 0 }, dt: 0.1 });
        g = freeze(result.game);
        events.push(...types(result.events));
      }
    }
    return { g, events };
  };
  const { g, events } = play();
  assert.deepEqual([...new Set(events)].sort(), ['collected', 'regionCleaned', 'squished', 'windmillsPaid']);
  assert.ok(Math.abs(g.time - 10) < 1e-9);
  assert.ok(g.save.cubes >= 1000 + 6, '2 for the cup and about 5 from the windmill');
  assert.deepEqual(play(), { g, events }, 'the same every time');
});

test('rule: starting over puts all junk back and keeps nothing bought', () => {
  const g = startOver(TINY, game({ cubes: 9, scoop: 2, golem: 2, golemUnits: 1, golemCargo: 2, made: 1, pads: [0, 1], done: 1, look: { ...DATA.looks.astronaut.start, species: 'tinkerkin', visor: 'pink' } }));
  assert.deepEqual(g.save, { ...newGame(TINY, []).save, seen: 1, look: { ...DATA.looks.astronaut.start, visor: 'pink' } }, 'the look stays, except a species that is locked again');
  assert.deepEqual([g.junk.map(j => j.alive), g.cleared, distanceBetween(TINY, g.player.at, P(150)) < 100], [[1, 1], [0, 0], true]);
  assert.ok(distanceBetween(TINY, g.companion.at, g.player.at) < 100, 'the golem comes along');
});

test('rule: seeded randomness repeats, and stays from 0 up to 1', () => {
  const draw = seed => { const random = seededRandom(seed); return Array.from({ length: 200 }, random); };
  assert.deepEqual(draw(7), draw(7));
  assert.notDeepEqual(draw(7), draw(8));
  assert.ok(draw(7).every(n => n >= 0 && n < 1));
  assert.equal(new Set(draw(7)).size, 200);
});

test('rule: the layout depends only on the data and the randomness it is given', () => {
  const lay = seed => { const random = seededRandom(seed); return { junk: layoutJunk(TINY, random), plants: layoutPlants(TINY, random) }; };
  assert.deepEqual(lay(3), lay(3));
  assert.notDeepEqual(lay(3), lay(4));
  const { junk, plants } = lay(3);
  assert.deepEqual(junk.map(j => `${j.type} ${j.region}`), ['cup 0', 'cup 0', 'cup 0', 'sofa 1', 'sofa 1']);
  assert.ok(junk.filter(j => j.type === 'sofa').every(j => distanceBetween(TINY, j.at, P(1500)) <= 200 + 1e-3), 'heaped in the pile');
  assert.equal(plants.length, 8);
  // On the real planet, junk is heaped together, but never closer than `closeness`, none blocks the base, and all of it is in its own region.
  const { layout } = DATA.rusty, real = layoutJunk(DATA, seededRandom(layout.seed));
  real.forEach((j, i) => {
    assert.equal(regionAt(DATA, j.at), j.region);
    assert.ok(distanceBetween(DATA, j.at, BASE_FRAME.at) >= layout.clearAroundBase);
    // Places in a pile are measured from its middle, so the round ground changes them by a hair.
    assert.ok(real.slice(0, i).every(o => j.at[0] * o.at[0] + j.at[1] * o.at[1] + j.at[2] * o.at[2] < 0.9999 || distanceBetween(DATA, o.at, j.at) > (o.r + j.r) * layout.closeness - 0.1));
  });
});
