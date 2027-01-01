// Tests the rule files in src/logic/ directly, without a page. They use a small
// made-up planet with round numbers, so changing the real balance in data/
// can't break them. The other tests check the real numbers in the built game.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canScoop, collectJunk } from '../src/logic/collecting.js';
import { bellyCapacity, fitsInBelly } from '../src/logic/belly.js';
import { drivePlayer } from '../src/logic/driving.js';
import { STEPS, loadSave, newGame, startOver } from '../src/logic/game.js';
import { chooseTarget, runHelpers } from '../src/logic/helpers.js';
import { layoutJunk, layoutPlants } from '../src/logic/layout.js';
import { magnetPulls } from '../src/logic/magnet.js';
import { moveFromDrag, moveFromKeys } from '../src/logic/moves.js';
import { seededRandom } from '../src/logic/random.js';
import { squishAtBase, squishPayout } from '../src/logic/squish.js';
import { buyUpgrade, canBuy, upgradeCost } from '../src/logic/upgrades.js';
import { runWindmills } from '../src/logic/windmills.js';
import { cleanFraction, cleanedPercent, takeJunk, regionAt } from '../src/logic/regions.js';
import { BASE_FRAME, RADIANS, distanceBetween, localSpot, moveFrame, placeFrom } from '../src/logic/planet.js';
import { freeze } from './helpers/freeze.js';
import { DATA } from './helpers/data.js';

const TINY = freeze({
  bots: {
    player: { reach: 20, bodyRadius: 10, turnSpeed: 5, startRightOfBase: 50 },
    helper: { speed: 100, maxTier: 1, reach: 5, dropOffRadius: 30, waitingCircle: 40 },
  },
  junk: {
    types: {
      cup: { tier: 0, value: 2, space: 1, radius: 10, metal: true },
      sofa: { tier: 1, value: 10, space: 3, radius: 10, metal: false },
      bus: { tier: 2, value: 50, space: 5, radius: 10, metal: true },
    },
    tierNames: ['cups', 'sofas', 'buses'],
  },
  // So big that the ground is as good as flat. Region A is everything within 900 of the base.
  rusty: {
    radius: 1e6, borderBend: 0, base: { squishRadius: 50 },
    regions: [
      { name: 'A', needsScoop: 0, land: { away: 0, bearing: 0, radius: 900 / 1e6 / RADIANS }, junk: [{ type: 'cup', count: 3 }], piles: [{ away: 300 / 1e6 / RADIANS, bearing: 0, radius: 100, share: 1 }], rocks: [] },
      { name: 'B', needsScoop: 1, land: { from: 0, to: 360 }, junk: [{ type: 'sofa', count: 2 }], piles: [{ away: 1400 / 1e6 / RADIANS, bearing: 0, radius: 200, share: 1 }], rocks: [{ shape: 'rock', count: 2, size: [1, 2], radius: 20, height: 30 }] },
    ],
    landmark: { away: 90, bearing: 0, footRadius: 100, footHeight: 100 },
    windmillSpots: [{ x: -50, y: -250 }],
    layout: { seed: 1, triesPerPiece: 40, closeness: 1.2, clearAroundBase: 140, clearAroundWindmills: 40, triesForRocks: 50, gapAroundRocks: 10, gapAtBorders: 10, plants: 8, stones: 4 },
  },
  view3d: { camera: { defaultZoom: 50 } },
  oldrusty: { junk: [[{ type: 'cup', count: 99 }]], topLevels: {} },
  upgrades: {
    scoop: { name: 'Scoop', costs: [10, 20] },
    belly: { name: 'Belly', costs: [10], capacity: [4, 8] },
    wheels: { name: 'Wheels', costs: [10], speed: [100, 200] },
    squish: { name: 'Squisher', costs: [10, 20], multiplier: [1, 1.5, 2.25] },
    helper: { name: 'Helper bot', costs: [10, 20] },
    wind: { name: 'Windmill', costs: [10, 20], cubesPerSecond: 0.5 },
    magnet: { name: 'Magnet Arm', costs: [10], range: 100, pullSpeed: 50, extraReach: 5 },
  },
});

/* Places in these tests are x and y, with the base at 100, 500 and region B from x 1000 on. */
const P = (x, y = 500) => placeFrom(TINY, BASE_FRAME, x - 100, y - 500);
const X = ({ at }) => localSpot(TINY, BASE_FRAME, at).x + 100;
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} is not ${b}`);
const piece = (type, x, y = 500) => ({ type, at: P(x, y), region: x < 1000 ? 0 : 1, r: 10, rot: 0, alive: 1 });
/** A game with this junk and these changes to the save, and the player at x, y. Any rule that changes it instead of returning a new one throws an error. */
function game({ junk = [piece('cup', 900), piece('sofa', 1900)], x = 500, rocks = [], helpers, ...save } = {}) {
  const g = loadSave(TINY, newGame(TINY, junk, rocks), { ...save, helpers: helpers?.length ?? 0 });
  return freeze({ ...g, player: { ...moveFrame(TINY, BASE_FRAME, x - 100, 0), a: 0 }, region: regionAt(TINY, P(x)), helpers: helpers?.map(({ x: hx = 100, ...h }) => ({ ...moveFrame(TINY, BASE_FRAME, hx - 100, 0), a: 0, target: null, carry: 0, ...h })) ?? [] });
}
const STILL = { x: 0, y: 0 };
const types = events => events.map(e => e.type);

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

test('rule: the Belly takes junk until its space runs out', () => {
  assert.equal(bellyCapacity(TINY, { belly: 1 }), 8);
  assert.equal(fitsInBelly(TINY, { belly: 0, slots: 1 }, 'sofa'), true);
  assert.equal(fitsInBelly(TINY, { belly: 0, slots: 2 }, 'sofa'), false);
});

test('rule: collecting picks up everything in reach that fits, in order', () => {
  const junk = [piece('cup', 510), piece('cup', 490), piece('cup', 531)];
  const { game: after, events } = collectJunk(TINY, game({ junk, slots: 2 }), { dt: 0.1 });
  assert.deepEqual(after.junk.map(j => j.alive), [0, 0, 1], 'the last is out of reach');
  assert.equal(after.save.cargo, 4);
  assert.equal(after.save.slots, 4);
  assert.deepEqual(events, [{ type: 'collected', at: P(510), value: 2 }, { type: 'collected', at: P(490), value: 2 }]);
});

test('rule: junk that is too big blocks the way, junk that does not fit does not, and both say why', () => {
  const at = x => [piece('sofa', x)];
  const small = collectJunk(TINY, game({ junk: at(515) }), { dt: 0.1 });
  assert.deepEqual(small.events, [{ type: 'scoopTooSmall', tier: 1 }]);
  near(X(small.game.player), 495); // pushed back until they just touch
  const full = collectJunk(TINY, game({ junk: at(515), scoop: 1, slots: 4 }), { dt: 0.1 });
  assert.deepEqual(full.events, [{ type: 'bellyFull' }]);
  assert.equal(full.game.save.slots, 4);
  near(X(full.game.player), 500); // with a full Belly the player can walk through it, or it could be stuck in close junk for good
  near(X(collectJunk(TINY, game({ junk: at(525) }), { dt: 0.1 }).game.player), 500); // near but not touching
});

test('rule: the Magnet Arm pulls metal junk that can be carried, and reaches a little further', () => {
  const pulled = (type, changes) => Math.round(1000 * X(collectJunk(TINY, game({ junk: [piece(type, 580)], magnet: 1, ...changes }), { dt: 0.1 }).game.junk[0])) / 1000;
  assert.equal(pulled('cup'), 575);
  assert.equal(pulled('cup', { magnet: 0 }), 580);
  assert.equal(pulled('cup', { slots: 4 }), 580, 'Belly full');
  assert.equal(pulled('sofa', { scoop: 2 }), 580, 'not metal');
  assert.equal(pulled('bus', { belly: 1 }), 580, 'Scoop too small');
  assert.equal(magnetPulls(TINY, { magnet: 1 }, piece('cup', 0), 109), true);
  assert.equal(magnetPulls(TINY, { magnet: 1 }, piece('cup', 0), 110), false, 'out of range');
  const reached = magnet => collectJunk(TINY, game({ junk: [piece('cup', 533)], magnet }), { dt: 0 }).game.junk[0].alive;
  assert.deepEqual([reached(0), reached(1)], [1, 0]);
});

test('rule: SQUISH pays value times the multiplier, rounded, at least 1', () => {
  const pays = (squish, value) => squishPayout(TINY, { squish }, value);
  assert.deepEqual([pays(0, 7), pays(1, 7), pays(2, 1), pays(0, 0.2)], [7, 11, 2, 1]);
});

test('rule: SQUISH empties the Belly, only on the pad and only when there is cargo', () => {
  const { game: after, events } = squishAtBase(TINY, game({ x: 149, cubes: 1, cargo: 10, slots: 3, squish: 1 }));
  assert.deepEqual([after.save.cubes, after.save.cargo, after.save.slots], [16, 0, 0]);
  assert.deepEqual(events, [{ type: 'squished', cubes: 15 }]);
  for (const g of [game({ x: 151, cargo: 10, slots: 3 }), game({ x: 100 })]) assert.deepEqual(squishAtBase(TINY, g), { game: g, events: [] });
});

test('rule: taking junk cleans its region, then the planet, and says so once', () => {
  const g = game({ junk: [piece('cup', 900), piece('cup', 800), piece('sofa', 1900)] });
  const one = takeJunk(TINY, g, 0);
  assert.deepEqual(one.events, []);
  assert.deepEqual([cleanFraction(one.game, 0), cleanFraction(one.game, 1), cleanedPercent(one.game)], [0.5, 0, 33]);
  const two = takeJunk(TINY, one.game, 1);
  assert.deepEqual(two.events, [{ type: 'regionCleaned', region: 0 }]);
  assert.equal(two.game.save.done, 0);
  assert.equal(cleanedPercent(two.game), 66);
  const three = takeJunk(TINY, two.game, 2);
  assert.deepEqual(three.events, [{ type: 'regionCleaned', region: 1 }, { type: 'planetCleaned' }]);
  assert.equal(three.game.save.done, 1);
  assert.equal(cleanedPercent(three.game), 100);
  assert.deepEqual(types(takeJunk(TINY, { ...two.game, save: { ...two.game.save, done: 1 } }, 2).events), ['regionCleaned'], 'a finished planet is not finished again');
});

test('rule: helpers choose the nearest junk they can carry that no other helper is going to', () => {
  const junk = [piece('cup', 600), piece('cup', 300), piece('sofa', 200), piece('bus', 150)];
  const choose = (scoop, others = []) => chooseTarget(TINY, game({ junk, scoop, helpers: [{}, ...others] }), 0);
  assert.equal(choose(0), 1);
  assert.equal(choose(1), 2);
  assert.equal(choose(2), 2, 'never past their own top tier');
  const far = [piece('cup', 1200), piece('cup', 300)], from = scoop => chooseTarget(TINY, game({ junk: far, scoop, helpers: [{ x: 1100 }] }), 0);
  assert.deepEqual([from(0), from(1)], [1, 0], 'never in a closed region');
  assert.equal(choose(0, [{ target: 1 }]), 0);
  assert.equal(choose(0, [{ target: 1 }, { target: 0 }]), null);
});

test('rule: a helper fetches junk, brings it home and is paid with the multiplier', () => {
  const start = game({ junk: [piece('cup', 300), piece('sofa', 1900)], squish: 1, helpers: [{ x: 288 }] });
  const got = runHelpers(TINY, start, { dt: 0.05 });
  assert.deepEqual(got.events, [{ type: 'helperCollected', at: P(300) }, { type: 'regionCleaned', region: 0 }]);
  near(X(got.game.helpers[0]), 293);
  assert.deepEqual([got.game.helpers[0].carry, got.game.helpers[0].target], [2, null]);
  assert.equal(got.game.junk[0].alive, 0);
  const home = runHelpers(TINY, game({ squish: 1, helpers: [{ x: 120, carry: 2 }] }), { dt: 0.05 });
  assert.deepEqual(home.events, [{ type: 'helperDelivered', cubes: 3 }]);
  assert.equal(home.game.save.cubes, 3);
  assert.equal(home.game.helpers[0].carry, 0);
});

test('rule: a helper picks something else when its junk is gone, and waits by the base when nothing is left', () => {
  const g = game({ junk: [piece('cup', 300), piece('cup', 700)], helpers: [{ target: 0 }] });
  assert.equal(runHelpers(TINY, takeJunk(TINY, g, 0).game, { dt: 0.1 }).game.helpers[0].target, 1);
  const idle = runHelpers(TINY, game({ alive: '00', helpers: [{}] }), { dt: 0.1 }).game.helpers[0];
  assert.equal(idle.target, null);
  near(X(idle), 110); // heads for the circle around the base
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

test('rule: a bought helper bot appears at the base, and the others stay where they are', () => {
  const after = buyUpgrade(TINY, game({ cubes: 30, helpers: [{ x: 700 }] }), 'helper');
  assert.equal(after.save.helpers, 2);
  assert.deepEqual(after.helpers.map(h => Math.round(X(h))), [700, 100]);
});

test('rule: one frame runs every step, using only the time and moves it is given', () => {
  const play = () => {
    let g = game({ junk: [piece('cup', 540), piece('sofa', 1900)], wind: 1, helpers: [{}] });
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
  assert.ok(g.save.cubes >= 6, '2 for the cup and about 5 from the windmill');
  assert.deepEqual(play(), { g, events }, 'the same every time');
});

test('rule: starting over puts all junk back and keeps nothing bought', () => {
  const g = startOver(TINY, game({ cubes: 9, scoop: 2, helpers: [{}], alive: '01', done: 1 }));
  assert.deepEqual(g.save, { ...newGame(TINY, []).save, seen: 1 });
  assert.deepEqual([g.junk.map(j => j.alive), g.helpers, g.cleared, distanceBetween(TINY, g.player.at, P(150)) < 100], [[1, 1], [], [0, 0], true]);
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
