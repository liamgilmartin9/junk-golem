// Tests the rule files in src/logic/ directly, without a page. They use a small
// made-up planet with round numbers, so changing the real balance in data/
// can't break them. The other tests check the real numbers in the built game.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canScoop, collectJunk } from '../src/logic/collecting.js';
import { bellyCapacity, fitsInBelly } from '../src/logic/belly.js';
import { driveGolem } from '../src/logic/driving.js';
import { STEPS, loadSave, newGame, startOver } from '../src/logic/game.js';
import { chooseTarget, runHelpers } from '../src/logic/helpers.js';
import { layoutJunk, layoutPlants } from '../src/logic/layout.js';
import { magnetPulls } from '../src/logic/magnet.js';
import { moveFromDrag, moveFromKeys } from '../src/logic/moves.js';
import { seededRandom } from '../src/logic/random.js';
import { squishAtBase, squishPayout } from '../src/logic/squish.js';
import { buyUpgrade, canBuy, upgradeCost } from '../src/logic/upgrades.js';
import { runWindmills } from '../src/logic/windmills.js';
import { cleanFraction, cleanedPercent, takeJunk, zoneAt } from '../src/logic/zones.js';
import { freeze } from './helpers/freeze.js';
import { DATA } from './helpers/data.js';

const TINY = freeze({
  bots: {
    golem: { reach: 20, bodyRadius: 10, turnSpeed: 5, startRightOfBase: 50 },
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
  rusty: {
    height: 1000, zoneWidth: 1000, base: { x: 100, y: 500, squishRadius: 50 },
    zones: [{ name: 'A', junk: [{ type: 'cup', count: 3 }] }, { name: 'B', junk: [{ type: 'sofa', count: 2, pile: { x: 1500, y: 500, radius: 200 } }] }],
    windmillSpots: [{ x: 50, y: 250 }],
    layout: { seed: 1, triesPerPiece: 40, sideMargin: 50, topMargin: 70, closeness: 1.2, clearAroundBase: 140, clearAroundWindmills: 40, plantsPerZone: 4 },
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

const piece = (type, x, y = 500) => ({ type, x, y, zone: x < 1000 ? 0 : 1, r: 10, rot: 0, alive: 1 });
/** A game with this junk and these changes to the save, and the golem at x, y. Any rule that changes it instead of returning a new one throws an error. */
function game({ junk = [piece('cup', 900), piece('sofa', 1900)], x = 500, y = 500, helpers, ...save } = {}) {
  const g = loadSave(TINY, newGame(TINY, junk), { ...save, px: x, py: y, helpers: helpers?.length ?? 0 });
  return freeze({ ...g, zone: zoneAt(TINY, x), helpers: helpers?.map(h => ({ x: 100, y: 500, a: 0, target: null, carry: 0, ...h })) ?? [] });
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

test('rule: driving uses the Wheels speed and time, and stays on the map', () => {
  const drive = (g, x, dt = 0.1) => driveGolem(TINY, g, { move: { x, y: 0 }, dt }).game.golem.x;
  assert.equal(drive(game(), 1), 510);
  assert.equal(drive(game({ wheels: 1 }), -0.5), 490);
  assert.equal(drive(game({ x: 15 }), -1, 1), 10);
  assert.equal(drive(game({ x: 1985 }), 1, 1), 1990);
});

test('rule: the golem turns the short way round', () => {
  const g = game();
  const { a } = driveGolem(TINY, { ...g, golem: { ...g.golem, a: 3 } }, { move: { x: -1, y: -0.1 }, dt: 0.1 }).game.golem;
  assert.ok(a > 3 && a < 3.3, `turned to ${a}`);
});

test('rule: driving into another zone is noticed once, and not on the first step', () => {
  const g = game({ x: 995 }), input = { move: { x: 1, y: 0 }, dt: 0.1 };
  const crossed = driveGolem(TINY, g, input);
  assert.deepEqual(crossed.events, [{ type: 'enteredZone', zone: 1 }]);
  assert.deepEqual(driveGolem(TINY, crossed.game, input).events, []);
  assert.deepEqual(driveGolem(TINY, { ...g, zone: -1 }, input).events, []);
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
  assert.deepEqual(events, [{ type: 'collected', x: 510, y: 500, value: 2 }, { type: 'collected', x: 490, y: 500, value: 2 }]);
});

test('rule: junk that is too big blocks the way, junk that does not fit does not, and both say why', () => {
  const at = x => [piece('sofa', x)];
  const small = collectJunk(TINY, game({ junk: at(515) }), { dt: 0.1 });
  assert.deepEqual(small.events, [{ type: 'scoopTooSmall', tier: 1 }]);
  assert.equal(small.game.golem.x, 495, 'pushed back until they just touch');
  const full = collectJunk(TINY, game({ junk: at(515), scoop: 1, slots: 4 }), { dt: 0.1 });
  assert.deepEqual(full.events, [{ type: 'bellyFull' }]);
  assert.equal(full.game.save.slots, 4);
  assert.equal(full.game.golem.x, 500, 'with a full Belly the golem can walk through it, or it could be stuck in close junk for good');
  assert.equal(collectJunk(TINY, game({ junk: at(525) }), { dt: 0.1 }).game.golem.x, 500, 'near but not touching');
});

test('rule: the Magnet Arm pulls metal junk that can be carried, and reaches a little further', () => {
  const pulled = (type, changes) => collectJunk(TINY, game({ junk: [piece(type, 580)], magnet: 1, ...changes }), { dt: 0.1 }).game.junk[0].x;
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
  for (const g of [game({ x: 150, cargo: 10, slots: 3 }), game({ x: 100 })]) assert.deepEqual(squishAtBase(TINY, g), { game: g, events: [] });
});

test('rule: taking junk cleans its zone, then the planet, and says so once', () => {
  const g = game({ junk: [piece('cup', 900), piece('cup', 800), piece('sofa', 1900)] });
  const one = takeJunk(TINY, g, 0);
  assert.deepEqual(one.events, []);
  assert.deepEqual([cleanFraction(one.game, 0), cleanFraction(one.game, 1), cleanedPercent(one.game)], [0.5, 0, 33]);
  const two = takeJunk(TINY, one.game, 1);
  assert.deepEqual(two.events, [{ type: 'zoneCleaned', zone: 0 }]);
  assert.equal(two.game.save.done, 0);
  assert.equal(cleanedPercent(two.game), 66);
  const three = takeJunk(TINY, two.game, 2);
  assert.deepEqual(three.events, [{ type: 'zoneCleaned', zone: 1 }, { type: 'planetCleaned' }]);
  assert.equal(three.game.save.done, 1);
  assert.equal(cleanedPercent(three.game), 100);
  assert.deepEqual(types(takeJunk(TINY, { ...two.game, save: { ...two.game.save, done: 1 } }, 2).events), ['zoneCleaned'], 'a finished planet is not finished again');
});

test('rule: helpers choose the nearest junk they can carry that no other helper is going to', () => {
  const junk = [piece('cup', 600), piece('cup', 300), piece('sofa', 200), piece('bus', 150)];
  const choose = (scoop, others = []) => chooseTarget(TINY, game({ junk, scoop, helpers: [{}, ...others] }), 0);
  assert.equal(choose(0), 1);
  assert.equal(choose(1), 2);
  assert.equal(choose(2), 2, 'never past their own top tier');
  assert.equal(choose(0, [{ target: 1 }]), 0);
  assert.equal(choose(0, [{ target: 1 }, { target: 0 }]), null);
});

test('rule: a helper fetches junk, brings it home and is paid with the multiplier', () => {
  const start = game({ junk: [piece('cup', 300), piece('sofa', 1900)], squish: 1, helpers: [{ x: 288 }] });
  const got = runHelpers(TINY, start, { dt: 0.05 });
  assert.deepEqual(got.events, [{ type: 'helperCollected', x: 300, y: 500 }, { type: 'zoneCleaned', zone: 0 }]);
  assert.deepEqual([got.game.helpers[0].x, got.game.helpers[0].carry, got.game.helpers[0].target], [293, 2, null]);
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
  assert.deepEqual([idle.target, idle.x, idle.y], [null, 110, 500], 'heads for the circle around the base');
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
  assert.deepEqual(after.helpers.map(h => h.x), [700, 100]);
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
  assert.deepEqual([...new Set(events)].sort(), ['collected', 'squished', 'windmillsPaid', 'zoneCleaned']);
  assert.ok(Math.abs(g.time - 10) < 1e-9);
  assert.ok(g.save.cubes >= 6, '2 for the cup and about 5 from the windmill');
  assert.deepEqual(play(), { g, events }, 'the same every time');
});

test('rule: starting over puts all junk back and keeps nothing bought', () => {
  const g = startOver(TINY, game({ cubes: 9, scoop: 2, helpers: [{}], alive: '01', done: 1 }));
  assert.deepEqual(g.save, { ...newGame(TINY, []).save, seen: 1 });
  assert.deepEqual([g.junk.map(j => j.alive), g.helpers, g.cleared, g.golem.x], [[1, 1], [], [0, 0], 150]);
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
  assert.deepEqual(junk.map(j => `${j.type} ${j.zone}`), ['cup 0', 'cup 0', 'cup 0', 'sofa 1', 'sofa 1']);
  assert.ok(junk.filter(j => j.type === 'sofa').every(j => Math.hypot(j.x - 1500, j.y - 500) <= 200), 'heaped in the pile');
  assert.equal(plants.length, 8);
  // On the crowded real planet, junk is heaped together, but never closer than `closeness`, and none blocks the base.
  const { base, layout } = DATA.rusty, real = layoutJunk(DATA, seededRandom(layout.seed));
  real.forEach((j, i) => {
    assert.ok(Math.hypot(j.x - base.x, j.y - base.y) >= layout.clearAroundBase);
    assert.ok(real.slice(0, i).every(o => Math.hypot(o.x - j.x, o.y - j.y) > (o.r + j.r) * layout.closeness - 1e-9));
  });
});
