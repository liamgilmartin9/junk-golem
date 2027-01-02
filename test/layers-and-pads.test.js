// The rules of this build on their own: layers, milestones, sell pads, hauling by the golem, income, and short numbers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bellyCapacity, carryLimit } from '../src/logic/belly.js';
import { squareProblem } from '../src/logic/building.js';
import { squareAt } from '../src/logic/build-grid.js';
import { runGolem } from '../src/logic/companion.js';
import { STEPS, loadSave, newGame } from '../src/logic/game.js';
import { packSave } from '../src/logic/save-format.js';
import { handOver, handOverProblem } from '../src/logic/hauling.js';
import { incomePerMinute } from '../src/logic/income.js';
import { golemPace, golemRoom, powerOfUpgrade, sellValue, upgradeCosts } from '../src/logic/ladder.js';
import { layoutJunk } from '../src/logic/layout.js';
import { percentText, shortNumber } from '../src/logic/numbers.js';
import { atPadSpot, buildPad, nearestPad, padProblem, padSpot, padToBuild, padUnlocked, workingPads } from '../src/logic/pads.js';
import { fullPile, leftInPile, pileWith, topPieces } from '../src/logic/piles.js';
import { BASE_FRAME, distanceBetween, moveFrame, placeFrom, savedPlace } from '../src/logic/planet.js';
import { seededRandom } from '../src/logic/random.js';
import { cleanFraction, regionAt, takeBites } from '../src/logic/regions.js';
import { squishAtPad } from '../src/logic/squish.js';
import { bestBuy } from '../src/logic/upgrades.js';
import { freeze } from './helpers/freeze.js';
import { makeSave } from './helpers/load-game.js';
import { CLEANING, DATA, IDS, RUSTY, costs, top } from './helpers/data.js';

freeze(DATA);
const NEW = freeze(newGame(DATA, layoutJunk(DATA, seededRandom(RUSTY.layout.seed))));
const game = changes => freeze(loadSave(DATA, NEW, makeSave(changes)));
const at = place => savedPlace(place);
/** Takes the whole top layer of a patch. */
const takeLayer = (g, p) => takeBites(DATA, g, g.patches[p].pieces.filter(i => g.junk[i].alive).map(i => ({ i, most: g.junk[i].left })));
/** Clears a whole patch, layer by layer. Returns {game, events}. */
function clearPatch(g, p) {
  const events = [];
  for (let n = 0; g.piles[p].layers; n++) { assert.ok(n < 20, 'this pile never ends'); const went = takeLayer(g, p); g = went.game; events.push(...went.events); }
  return { game: g, events };
}

test('layers: each pile has 5 to 10, and every next one is smaller, with fewer pieces closer to the middle', () => {
  RUSTY.regions.forEach(({ junkPerPiece, layers }, z) => {
    assert.ok(layers >= 5 && layers <= 10, `region ${z}`);
    for (const { counts, pieces, region, sizes } of NEW.patches) {
      if (region !== z) continue;
      assert.deepEqual([counts.length - 1, sizes.length - 1, counts[layers]], [layers, layers, pieces.length], 'the first layer is every piece, and never more');
      assert.equal(sizes.reduce((a, b) => a + b), pieces.length * junkPerPiece, 'the layers together are the whole pile');
      for (let n = 2; n <= layers; n++) assert.ok(counts[n] >= counts[n - 1] && sizes[n] >= sizes[n - 1] * 0.9 && counts[1] <= 0.7 * pieces.length + 1);
    }
  });
});

test('layers: clearing one makes the next one rise with more ground showing, and only the last one clears the patch', () => {
  let g = NEW; const p = 3, { layers } = RUSTY.regions[0], showing = () => g.patches[p].pieces.filter(i => g.junk[i].alive).length;
  for (let n = layers; n > 0; n--) {
    assert.equal(g.piles[p].layers, n);
    const before = showing(), left = leftInPile(g.junk, g.patches[p], g.piles[p]), went = takeLayer(g, p);
    g = freeze(went.game);
    assert.deepEqual(went.events.filter(e => e.type !== 'milestone').map(({ type, layers: more }) => [type, more]), n > 1 ? [['layerCleared', n - 1]] : [['patchCleared', undefined]]);
    assert.ok(n > 1 ? showing() <= before && showing() > 0 : showing() === 0);
    assert.ok(leftInPile(g.junk, g.patches[p], g.piles[p]) < left);
  }
  assert.ok(g.regionLeft[0] === NEW.regionLeft[0] - g.patches[p].sizes.reduce((a, b) => a + b), 'and every bit was counted');
});

test('layers: a strong bite eats into the layers below, never more than there is, and the pile skips empty layers', () => {
  const p = 3, [i] = NEW.patches[p].pieces, all = NEW.patches[p].sizes.reduce((a, b) => a + b), { left } = NEW.junk[i];
  const some = takeBites(DATA, NEW, [{ i, most: left + 100 }]);
  assert.deepEqual([some.got[0].units, some.got[0].gone, NEW.piles[p].below - some.game.piles[p].below], [left + 100, true, 100]);
  assert.equal(takeBites(DATA, NEW, [{ i, most: left }, { i, most: 5 }]).got.length, 1, 'what is gone cannot be taken again');
  assert.deepEqual(topPieces(NEW.patches[p], { layers: 1, upper: 1e6 }).map(([k]) => k), NEW.patches[p].pieces.slice(0, NEW.patches[p].counts[1]), 'the last layer lies in the middle');
  const bites = NEW.patches[p].pieces.map(k => ({ i: k, most: Math.ceil(all * 0.9 / NEW.patches[p].pieces.length) })), strong = takeBites(DATA, NEW, bites).game;
  assert.ok(strong.piles[p].layers > 0 && strong.piles[p].layers < RUSTY.regions[0].layers - 1, `${strong.piles[p].layers} layers left`);
  const huge = takeBites(DATA, NEW, [...NEW.patches[p].pieces.map(k => ({ i: k, most: 1e12 }))]);
  assert.equal(huge.got.reduce((sum, { units }) => sum + units, 0), all, 'no more than the pile');
  assert.deepEqual(huge.game.piles[p].layers, 0);
});

test('layers: a pile with any amount left has the right layers, and its pieces add up', () => {
  const patch = NEW.patches[0], all = patch.sizes.reduce((a, b) => a + b);
  assert.deepEqual(pileWith(patch, all), fullPile(patch));
  for (const left of [1, 2, 17, Math.floor(all / 3), all - 1, all]) {
    const pile = pileWith(patch, left);
    assert.equal(pile.upper + pile.below, left);
    assert.equal(topPieces(patch, pile).reduce((sum, [, n]) => sum + n, 0), pile.upper);
    assert.ok(topPieces(patch, pile).every(([, n]) => n > 0));
  }
});

test('milestones: each is reached once, says so, and boosts for good', () => {
  const { milestones } = CLEANING; let g = NEW; const reached = [];
  for (let p = 0; p < NEW.patches.length && NEW.patches[p].region === 0; p++) { const went = clearPatch(g, p); g = went.game; reached.push(...went.events.filter(e => e.type === 'milestone').map(e => e.percent)); }
  assert.deepEqual(reached, milestones.map(m => m.percent));
  assert.deepEqual(g.save.boosts, [milestones.length, 0, 0, 0, 0]);
  for (const id of ['belly', 'squish', 'golem']) {
    const times = milestones.filter(m => m.what === id).reduce((product, m) => product * m.times, 1);
    assert.ok(times > 1 && Math.abs(powerOfUpgrade(DATA, g.save, id) / powerOfUpgrade(DATA, NEW.save, id) - times) < 1e-9, id);
  }
  assert.ok(bellyCapacity(DATA, g.save) > bellyCapacity(DATA, NEW.save) && sellValue(DATA, g.save) > sellValue(DATA, NEW.save) && golemRoom(DATA, g.save) > golemRoom(DATA, NEW.save));
});

test('region worth: every region pays 2 to 4 times as much for the same junk', () => {
  const sell = z => { const [i] = NEW.patches.find(p => p.region === z).pieces, g = game({ scoop: top('scoop'), ...at(NEW.junk[i].at) }), rule = STEPS.find(s => s.name === 'collectJunk'), { save } = rule(DATA, g, { dt: 0.1 }).game; return save.cargo / save.slots; };
  const worth = RUSTY.regions.map((_, z) => sell(z));
  assert.deepEqual(worth, RUSTY.regions.map(r => r.worth));
  worth.slice(1).forEach((w, z) => assert.ok(w / worth[z] >= 2 && w / worth[z] <= 4, `${w} after ${worth[z]}`));
});

test('sell pads: one for each later region, near its entrance, in its own land and out of the way', () => {
  assert.equal(padSpot(DATA, 0), null, 'the base has its own');
  for (let z = 1; z < RUSTY.regions.length; z++) {
    const spot = padSpot(DATA, z);
    assert.equal(regionAt(DATA, spot.at), z);
    assert.ok(NEW.junk.every(j => distanceBetween(DATA, j.at, spot.at) > j.r + CLEANING.pads.radius), 'no junk on it');
    assert.ok(RUSTY.regions[z].pad.cost < costs('scoop').slice(z * 10 - 1, z * 10 + 9).reduce((a, b) => a + b) / 10, 'cheap next to the tools of that region');
    assert.equal(squareProblem(DATA, game({ scoop: top('scoop') }), 'belt', squareAt(DATA, spot.at)), 'base', 'nothing can be built on it');
  }
});

test('sell pads: a cleared patch of the region unlocks it, it costs cubes once, and then it works like the one at the base', () => {
  const z = 1, spot = padSpot(DATA, z), { cost } = RUSTY.regions[z].pad, here = { scoop: 10, cubes: 1e9, ...at(spot.at) };
  const open = changes => { const g = loadSave(DATA, NEW, makeSave({ ...here, ...changes })); const p = NEW.patches.findIndex(patch => patch.region === z); return freeze(clearPatch(g, p).game); };
  assert.deepEqual([padUnlocked(DATA, game(here), z), padToBuild(DATA, game(here)), padProblem(DATA, game(here), z), buildPad(DATA, game(here), z) === null], [false, null, 'locked', true]);
  const ready = open();
  assert.deepEqual([padToBuild(DATA, ready), padProblem(DATA, ready, z), atPadSpot(DATA, ready, z)], [z, null, true]);
  assert.equal(padProblem(DATA, open(at(placeFrom(DATA, spot, 400, 0))), z), 'far');
  assert.equal(padProblem(DATA, open({ cubes: cost - 1 }), z), 'cubes');
  const built = buildPad(DATA, ready, z);
  assert.deepEqual([built.save.cubes, built.save.pads], [1e9 - cost, [0, 1, 0, 0, 0]]);
  assert.equal(buildPad(DATA, built, z), null, 'only once');
  assert.equal(workingPads(DATA, built.save).length, 2);

  const loaded = { ...built, save: { ...built.save, slots: 3, cargo: 1000 } }, sold = squishAtPad(DATA, loaded);
  const home = { ...loaded, player: { ...BASE_FRAME, a: 0 } }, soldHome = squishAtPad(DATA, home);
  assert.equal(sold.game.save.cubes, soldHome.game.save.cubes, 'pays the same');
  assert.deepEqual([sold.game.save.slots, sold.events[0].region, soldHome.events[0].region], [0, z, -1]);
  assert.deepEqual(squishAtPad(DATA, { ...loaded, save: { ...loaded.save, pads: [0, 0, 0, 0, 0] } }).events, [], 'not before it is built');
  assert.deepEqual(packSave(loadSave(DATA, NEW, packSave(built))).pads, [0, 1, 0, 0, 0], 'and it stays after closing the game');
});

test('sell pads: building one never takes the cubes the next tool needs', () => {
  const z = 1, patch = NEW.patches.findIndex(p => p.region === z), spot = padSpot(DATA, z);
  // Everything that is open is gone, and the cubes are just enough for the next tool.
  const need = costs('scoop').slice(10, 20).reduce((a, b) => a + b), g = game({ clean: [0, 1], scoop: 10, cubes: need + 10, ...at(spot.at) });
  assert.equal(g.piles[patch].layers, 0);
  assert.equal(padProblem(DATA, g, z), 'saveUp');
  assert.equal(padProblem(DATA, { ...g, save: { ...g.save, cubes: need + RUSTY.regions[z].pad.cost } }, z), null);
});

const FULL = changes => { const save = makeSave({ ...changes }); return { ...changes, slots: carryLimit(DATA, save), cargo: 5 * carryLimit(DATA, save) }; };
test('hauling: the golem takes a full load when it is near, as much as fits, and nothing gets lost', () => {
  const g = game(FULL({ golem: 3 })), room = golemRoom(DATA, g.save), units = Math.min(room, g.save.slots);
  assert.equal(handOverProblem(DATA, g), null);
  const { events, game: given } = handOver(DATA, g);
  assert.deepEqual(events, [{ type: 'handedOver', units, all: units === g.save.slots }]);
  assert.deepEqual([given.save.slots + given.save.golemUnits, given.save.cargo + given.save.golemCargo], [g.save.slots, g.save.cargo]);
  assert.equal(given.companion.homing, true);
  const small = handOver(DATA, { ...g, save: { ...g.save, golemUnits: room - 7 } }).game;
  assert.deepEqual([small.save.golemUnits, small.save.slots], [room, g.save.slots - 7], 'only what fits');
  for (const [why, other] of [['notFull', { ...g, save: { ...g.save, slots: g.save.slots - 1 } }], ['busy', { ...g, companion: { ...g.companion, homing: true } }], ['busy', { ...g, save: { ...g.save, golemUnits: room } }], ['far', { ...g, companion: { ...g.companion, ...moveFrame(DATA, g.companion, CLEANING.haul.nearby + 100, 0) } }]]) {
    assert.equal(handOverProblem(DATA, other), why);
    assert.deepEqual(handOver(DATA, other), { game: other, events: [] });
  }
});

test('hauling: the golem carries it to the nearest pad, sells it there, and comes back', () => {
  const z = 1, spot = padSpot(DATA, z), away = placeFrom(DATA, spot, 350, 0);
  const start = game(FULL({ clean: [0, 1], scoop: 10, golem: 12, pads: [0, 1, 0, 0, 0], ...at(away) }));
  assert.equal(nearestPad(DATA, start.save, start.player.at).region, z);
  let g = handOver(DATA, start).game, paid = null, nearest = Infinity;
  const { golemCargo } = g.save;
  for (let i = 0; i < 400; i++) {
    const went = runGolem(DATA, { ...g, time: g.time + 0.05 }, { move: { x: 0, y: 0 }, dt: 0.05 }); g = went.game;
    nearest = Math.min(nearest, distanceBetween(DATA, g.companion.at, spot.at));
    paid ??= went.events.find(e => e.type === 'golemDelivered') && { cubes: g.save.cubes - start.save.cubes, at: i * 0.05 };
  }
  assert.ok(paid && nearest < CLEANING.pads.radius, 'at the pad of this region, not at the base');
  assert.ok(Math.abs(paid.cubes - golemCargo * sellValue(DATA, g.save) / CLEANING.worth.junkPerCube) < 1);
  assert.deepEqual([g.save.golemUnits, g.save.golemCargo, g.companion.homing], [0, 0, false]);
  assert.ok(distanceBetween(DATA, g.companion.at, g.player.at) < 200, 'and back again');
});

test('Golem power: every level hauls more and drives faster', () => {
  for (let level = 1; level <= top('golem'); level++) {
    assert.ok(golemRoom(DATA, NEW.save, level) > golemRoom(DATA, NEW.save, level - 1));
    assert.ok(golemPace(DATA, NEW.save, level) > golemPace(DATA, NEW.save, level - 1));
  }
});

test('income: what was picked up in the last minute, worth of cubes, and nothing at the very start', () => {
  const mark = (time, gathered) => ({ time, gathered }), { overSeconds } = CLEANING.income;
  assert.equal(incomePerMinute(DATA, { time: 5, gathered: 50, marks: [mark(0, 0)] }), 0, 'too early to tell');
  assert.equal(incomePerMinute(DATA, { time: 30, gathered: 50, marks: [mark(0, 0)] }), 100);
  assert.equal(incomePerMinute(DATA, { time: 200, gathered: 500, marks: [mark(100, 0), mark(200 - overSeconds, 380), mark(190, 480)] }), 120);
});

test('short numbers: few letters, and never more than there is', () => {
  const pairs = [[0, '0'], [7.66, '7.6'], [999, '999'], [1000, '1K'], [1259, '1.25K'], [34_190, '34.1K'], [999_999, '999K'], [7e9, '7B'], [1.2e14, '120T'], [999_999_999_999_999, '999T']];
  for (const [n, text] of pairs) assert.equal(shortNumber(n), text);
  for (const [share, text] of [[0, '0%'], [1, '100%'], [0.999999999, '99%'], [1 - 1e-12, '99%'], [0.57, '57%'], [0.0000123, '0.0012%']]) assert.equal(percentText(share), text);
});

test('numbers: every cost, power and pile stays under 1 quadrillion, where sums are exact', () => {
  const most = 1e15, all = [CLEANING.mostCubes, ...NEW.regionTotal, NEW.regionTotal.reduce((a, b) => a + b), ...RUSTY.regions.map(r => r.pad?.cost ?? 0)], best = { ...NEW.save, boosts: RUSTY.regions.map(() => CLEANING.milestones.length), ...Object.fromEntries(IDS.map(id => [id, top(id)])) };
  for (const id of IDS) all.push(...upgradeCosts(DATA, id), powerOfUpgrade(DATA, best, id));
  // The biggest loads there can be, and what they sell for.
  const dearest = RUSTY.regions.at(-1).worth, loads = [carryLimit(DATA, best) * dearest, golemRoom(DATA, best) * dearest];
  const { automation: { digsByRegion, pieces, priceByRegion } } = DATA;
  all.push(...loads, ...digsByRegion.map((n, z) => n * RUSTY.regions[z].worth), ...Object.values(pieces).flatMap(({ cost }) => priceByRegion.map(p => p * cost)));
  for (const n of all) assert.ok(Number.isFinite(n) && n < most, `${n}`);
  // Everything left on the planet, sold at the best sell value, would still be counted right.
  assert.ok(loads.every(load => Number.isSafeInteger(Math.round(load))));
  const rich = squishAtPad(DATA, { ...NEW, player: { ...BASE_FRAME, a: 0 }, save: { ...best, cubes: CLEANING.mostCubes - 5, slots: 1, cargo: loads[0] } }).game.save.cubes;
  assert.equal(rich, CLEANING.mostCubes, 'cubes stop at the most there can be');
});

test('buy button: offers the cheapest thing there are cubes for, and a new tool before anything else', () => {
  assert.equal(bestBuy(DATA, game({ cubes: 0 })), null);
  assert.equal(bestBuy(DATA, game({ cubes: 1 })), 'belly');
  const rich = game({ cubes: 1e6, scoop: 9 });
  assert.equal(bestBuy(DATA, rich), 'scoop');
  const offers = bestBuy(DATA, game({ cubes: 50, scoop: 2 }));
  assert.ok(costs(offers)[offers === 'scoop' ? 2 : 0] <= Math.min(costs('belly')[0], costs('squish')[0]));
  assert.ok(cleanFraction(rich, 0) === 0);
});
