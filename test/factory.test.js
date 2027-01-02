// Tests the factory rules in src/logic/ directly, without a page: the grid, building, belts, machines, power, jams and numbers.
// Distances and rates come from data/automation.json, on the real planet with only the junk a test puts there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextSquare, sideTowards, squareAt, squareCount, squarePath, squarePlace, turnRight } from '../src/logic/build-grid.js';
import { buildPiece, buildProblem, canBuild, layBelt, planBelt, removePiece } from '../src/logic/building.js';
import { cubesPerMinute, itemsPerMinute, measure, pileAround, productionLines, resetPower, runFactory, statusOf } from '../src/logic/factory.js';
import { builtWorth, powerOf } from '../src/logic/factory-net.js';
import { drivePlayer } from '../src/logic/driving.js';
import { loadSave, newGame, startOver } from '../src/logic/game.js';
import { BASE_FRAME, distanceBetween, frameTowards, moveFrame, placeFrom } from '../src/logic/planet.js';
import { addFactory, freshSave, hasProgress, migrateSave, packSave, readImport, exportSave, updateSave, validSave } from '../src/logic/save-format.js';
import { sellsFor } from '../src/logic/earning.js';
import { costHere } from '../src/logic/factory-net.js';
import { buyUpgrade } from '../src/logic/upgrades.js';
import { cubesInReach } from '../src/logic/saving-up.js';
import { freeze } from './helpers/freeze.js';
import { AUTOMATION, DATA as REAL, JUNK, costs, top } from './helpers/data.js';

/* A simple planet, so a test can count pieces: one layer, one dig takes one whole piece, and that is worth one cube. */
const ONE = REAL.cleaning.worth.junkPerCube;
const DATA = { ...REAL, cleaning: { ...REAL.cleaning, milestones: [] }, automation: { ...AUTOMATION, digsByRegion: AUTOMATION.digsByRegion.map(() => ONE) },
  rusty: { ...REAL.rusty, regions: REAL.rusty.regions.map(region => ({ ...region, layers: 1, junkPerPiece: ONE, worth: 1 })) } };
freeze(DATA); freeze(REAL);
const NEED = DATA.rusty.regions[AUTOMATION.unlockRegion].needsScoop;
const { extractor, belt, compactor, windmill } = AUTOMATION.pieces;
const near = (a, b, room, why) => assert.ok(Math.abs(a - b) <= room, `${why ?? ''} ${a} is not about ${b}`);

/* A flat-enough spot in Rust Flats. S(x, y) is the square x to side 0 and y to side 1 of it. */
const MIDDLE = squareAt(DATA, placeFrom(DATA, BASE_FRAME, 700, 30));
const walk = (square, dir, times) => { for (let i = 0; i < times; i++) square = nextSquare(DATA, square, dir); return square; };
const S = (x, y = 0) => walk(walk(MIDDLE, x < 0 ? 2 : 0, Math.abs(x)), y < 0 ? 3 : 1, Math.abs(y));
/** Junk in a heap around a square. */
function heap(count, square = S(0), type = 'can', spread = 100) {
  const at = squarePlace(DATA, square);
  return Array.from({ length: count }, (_, i) => ({ type, region: 0, at: placeFrom(DATA, { at, east: BASE_FRAME.east }, Math.cos(i * 2.4) * spread * (i + 1) / count, Math.sin(i * 2.4) * spread * (i + 1) / count), r: JUNK.types[type].radius, rot: 0, alive: 1 }));
}
const BUILDER = { cubes: 1e6, scoop: NEED };
const play = (junk = heap(200), save = {}, rocks = []) => freeze(loadSave(DATA, newGame(DATA, junk, rocks), { ...freshSave(DATA), ...BUILDER, ...save }));
const put = (game, ...pieces) => pieces.reduce((g, [kind, square, dir = 0]) => buildPiece(DATA, g, kind, square, dir) ?? assert.fail(`${kind}: ${buildProblem(DATA, g, kind, square)}`), game);
/** Runs the factory for this long. Nothing may change the old game. */
function run(game, seconds, dt = 0.05) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    for (const rule of [runFactory, measure]) { const went = rule(DATA, { ...game, time: rule === runFactory ? game.time + dt : game.time }, { dt }); game = went.game; events.push(...went.events); }
  }
  return { game: freeze(game), events };
}
const LENGTH = 5; // belts in the line below
/** An extractor at 0, belts from 1 on, a compactor at the end, and windmills out of the way. */
const factory = (game = play(), mills = 1) => put(game, ...Array.from({ length: mills }, (_, i) => ['windmill', S(12 + 2 * i, 4)]), ['extractor', S(0)], ...Array.from({ length: LENGTH }, (_, i) => ['belt', S(1 + i)]), ['compactor', S(LENGTH + 1)]);
const at = (game, square) => game.save.built.findIndex(piece => piece.square === square);
const status = (game, square) => { const { state, why } = statusOf(DATA, game, at(game, square)); return `${state} ${why}`; };
const alive = game => game.junk.filter(j => j.alive).length;

test('grid: squares cover the whole planet, and every square has four neighbors that know it too', () => {
  const n = squareCount(DATA), side = Math.sqrt(n / 6), corners = [0, side - 1, side * side - 1, side * (side - 1)];
  const some = [...Array.from({ length: 3000 }, (_, i) => i * 7919 % n), ...[0, 1, 2, 3, 4, 5].flatMap(k => corners.map(c => c + k * side * side))];
  for (const square of some) {
    const place = squarePlace(DATA, square);
    assert.equal(squareAt(DATA, place), square);
    const next = [0, 1, 2, 3].map(dir => nextSquare(DATA, square, dir));
    assert.equal(new Set([square, ...next]).size, 5, `${square} has four different neighbors`);
    next.forEach((other, dir) => {
      assert.ok(sideTowards(DATA, other, square) !== null, `${other} is next to ${square}, and the other way round`);
      assert.equal(sideTowards(DATA, square, other), dir);
      const d = distanceBetween(DATA, place, squarePlace(DATA, other));
      assert.ok(d > 30 && d < 62, `${d} apart`);
    });
  }
});

test('grid: turning goes right, and a path is straight with one corner, which can be at either end', () => {
  const from = squarePlace(DATA, S(0)), [a, b] = [0, turnRight(0)].map(dir => squarePlace(DATA, nextSquare(DATA, S(0), dir)));
  const turn = (b[0] - from[0]) * (a[2] - from[2]) - (b[2] - from[2]) * (a[0] - from[0]);
  assert.ok(turn < 0, 'to the right as seen from above');
  assert.deepEqual(squarePath(DATA, S(0), S(3, 1)), [S(0), S(1), S(2), S(3), S(3, 1)]);
  assert.deepEqual(squarePath(DATA, S(0), S(3, 1), 1), [S(0), S(0, 1), S(1, 1), S(2, 1), S(3, 1)]);
  assert.deepEqual(squarePath(DATA, S(0), S(0)), [S(0)]);
  // Across an edge of the cube, 45 degrees from the base.
  const [one, two] = [40, 50].map(away => squareAt(DATA, frameTowards(DATA, BASE_FRAME, { away, bearing: 20 }).at)), path = squarePath(DATA, one, two);
  assert.deepEqual([path[0], path.at(-1)], [one, two]);
  path.slice(1).forEach((square, i) => assert.ok(sideTowards(DATA, path[i], square) !== null));
  const turns = path.slice(2).filter((square, i) => sideTowards(DATA, path[i + 1], square) !== (sideTowards(DATA, path[i + 1], path[i]) + 2) % 4).length;
  assert.ok(turns <= 3, `${turns} corners`);
});

test('building: it unlocks with its region, costs cubes, and removing gives exactly that back', () => {
  const need = NEED;
  assert.deepEqual([need - 1, need].map(scoop => canBuild(DATA, { scoop })), [false, true]);
  assert.equal(buildProblem(DATA, play(undefined, { scoop: need - 1 }), 'belt', S(9)), 'locked');
  for (const [kind, { cost }] of Object.entries(AUTOMATION.pieces)) {
    const square = kind === 'extractor' ? S(0) : S(9), game = play(undefined, { cubes: cost });
    assert.equal(buildProblem(DATA, play(undefined, { cubes: cost - 1 }), kind, square), 'cubes', kind);
    const built = buildPiece(DATA, game, kind, square, 2);
    assert.deepEqual([built.save.cubes, built.save.built, built.line.length], [0, [{ kind, square, dir: 2 }], 1]);
    assert.equal(builtWorth(DATA, built.save.built), cost);
    const gone = removePiece(DATA, built, square);
    assert.deepEqual([gone.refund, gone.game.save.cubes, gone.game.save.built, gone.game.line], [cost, cost, [], []], kind);
  }
  assert.equal(removePiece(DATA, play(), S(9)), null);
});

test('building: nothing on the base, on rocks, on other pieces, in closed regions, too far away, or over the limit', () => {
  const problem = (kind, square, game = play()) => buildProblem(DATA, game, kind, square);
  assert.equal(problem('belt', S(9)), null);
  assert.equal(problem('belt', squareAt(DATA, placeFrom(DATA, BASE_FRAME, 60, 0))), 'base');
  const [{ x, y }] = DATA.rusty.windmillSpots;
  assert.equal(problem('belt', squareAt(DATA, placeFrom(DATA, BASE_FRAME, x, y))), 'base', 'where a windmill from the Shop stands');
  assert.equal(problem('belt', S(9), play(undefined, {}, [{ at: squarePlace(DATA, S(9)), r: 50, height: 10 }])), 'rock');
  assert.equal(problem('belt', S(9), put(play(), ['windmill', S(9)])), 'taken');
  assert.equal(problem('belt', squareAt(DATA, frameTowards(DATA, BASE_FRAME, { away: 30, bearing: 0 }).at)), 'closed');
  const far = frameTowards(DATA, BASE_FRAME, { away: 36, bearing: 140 }), inBetween = frameTowards(DATA, BASE_FRAME, { away: 27, bearing: 140 });
  assert.equal(problem('belt', squareAt(DATA, far.at)), 'far');
  assert.equal(problem('belt', squareAt(DATA, far.at), put(play(), ['windmill', squareAt(DATA, inBetween.at)])), null, 'a piece in between is a stepping stone');
  const full = { ...play(), save: { ...play().save, built: Array.from({ length: AUTOMATION.limits.machines }, (_, i) => ({ kind: 'windmill', square: i, dir: 0 })) } };
  assert.deepEqual([problem('compactor', S(9), full), problem('belt', S(9), full)], ['tooMany', null]);
});

test('building: an extractor needs a big pile, and compactors and windmills need clear ground', () => {
  const problem = (kind, square, junk, save) => buildProblem(DATA, play(junk, save), kind, square);
  assert.equal(problem('extractor', S(0), heap(extractor.fewestJunk)), null);
  assert.equal(problem('extractor', S(0), heap(extractor.fewestJunk - 1)), 'noPile');
  assert.equal(problem('extractor', S(0), heap(50, S(0), 'chunk')), 'noPile', 'junk the Scoop cannot lift does not count');
  assert.equal(problem('extractor', S(20), heap(50)), 'noPile');
  for (const kind of ['compactor', 'windmill']) assert.deepEqual([problem(kind, S(0), heap(50)), problem(kind, S(9), heap(50))], ['junk', null]);
  assert.equal(problem('belt', S(0), heap(50)), null, 'belts stand over it');
});

test('belts: dragging lays them from an extractor to a compactor, all pointing along the way', () => {
  const start = put(play(), ['extractor', S(0), 2], ['compactor', S(4, 2)]);
  const plan = planBelt(DATA, start, S(0), S(4, 2));
  assert.equal(plan.problem, null);
  assert.deepEqual(plan.pieces.map(p => [p.square, p.dir]), [[S(1), 0], [S(2), 0], [S(3), 0], [S(4), 1], [S(4, 1), 1]]);
  assert.equal(plan.cost, 5 * belt.cost);
  const game = layBelt(DATA, start, S(0), S(4, 2));
  assert.equal(game.save.cubes, start.save.cubes - plan.cost);
  assert.equal(game.save.built[0].dir, 0, 'the extractor turned to the belt');
  assert.equal(start.save.built[0].dir, 2);
  const made = run(put(game, ['windmill', S(12, 4)]), 30);
  assert.ok(made.events.some(e => e.type === 'compacted'));
});

test('belts: what cannot work is refused, and says why', () => {
  const two = put(play(), ['extractor', S(0)], ['belt', S(1)], ['belt', S(2)], ['compactor', S(6)], ['windmill', S(8)]), why = (...way) => planBelt(DATA, two, ...way).problem;
  assert.equal(why(S(2), S(6)), null, 'goes on from the end of a belt');
  assert.equal(why(S(2), S(4, 1)), null);
  assert.equal(why(S(1), S(1, 3)), 'taken', 'out of the middle of a belt');
  assert.equal(why(S(4), S(8)), 'taken', 'through a compactor');
  assert.equal(why(S(8, 2), S(8)), 'taken', 'into a windmill');
  assert.equal(why(S(4), S(2)), 'headOn');
  assert.equal(why(S(1, 2), S(1)), null, 'a second belt joins the first');
  assert.equal(why(S(2), S(2)), 'taken');
  assert.equal(planBelt(DATA, put(play(), ['extractor', S(0)], ['compactor', S(1, 4)]), S(1, 3), S(1, 4)).problem, null);
  assert.equal(planBelt(DATA, put(play(heap(200, S(0), 'can', 60)), ['extractor', S(0)], ['compactor', S(3)], ['compactor', S(3, 1)]), S(3), S(3, 1)).problem, 'taken');
  const poor = play(undefined, { cubes: 3 * belt.cost });
  assert.deepEqual([planBelt(DATA, poor, S(3), S(5)).problem, planBelt(DATA, poor, S(3), S(6)).problem], [null, 'cubes']);
  assert.equal(layBelt(DATA, poor, S(3), S(6)), null);
});

test('belts: one alone goes where it is turned, and an end beside a compactor turns to it', () => {
  assert.deepEqual(planBelt(DATA, play(), S(5), S(5), { dir: 3 }).pieces, [{ kind: 'belt', square: S(5), dir: 3 }]);
  const plan = planBelt(DATA, put(play(), ['compactor', S(7, 1)]), S(4), S(7));
  assert.deepEqual(plan.pieces.map(p => p.dir), [0, 0, 0, 1]);
});

test('factory: junk goes from the pile along the belt and becomes cubes, at the rates in data/', () => {
  const start = factory(play(undefined, { squish: 2 })), made = sellsFor(DATA, start.save, ONE);
  const one = 60 / extractor.perMinute, way = LENGTH * 60 / belt.perMinute, press = 60 / compactor.perMinute;
  const early = run(start, one + way + press - 0.3);
  assert.deepEqual([early.game.save.cubes, early.events.filter(e => e.type === 'extracted').length > 0], [start.save.cubes, true]);
  const first = run(early.game, 0.6);
  assert.equal(first.game.save.cubes, start.save.cubes + Math.floor(made + 1e-6), 'the first one, after digging, moving and squishing');
  assert.equal(first.game.earned.machines, Math.floor(made + 1e-6));

  const later = run(first.game, 60);
  near((later.game.save.cubes - first.game.save.cubes) / made, extractor.perMinute, 1, 'each minute');
  assert.equal(alive(start) - alive(later.game), later.game.line[at(start, S(0))].out, 'every piece left the pile');
  assert.equal(later.game.regionLeft[0], ONE * alive(later.game), 'and counts as cleaned');
  for (const square of [S(0), S(LENGTH + 1)]) assert.match(status(later.game, square), /^working/);
});

test('factory: the rates do not depend on the frame rate', () => {
  for (const dt of [1 / 120, 0.05, 0.1]) near(run(factory(), 120, dt).game.line.at(-1).in, 2 * extractor.perMinute - LENGTH * extractor.perMinute / 60, 1.5, `${dt}`);
});

test('extractor: takes junk from under belts first, then from the outside in, never what is too heavy, until the pile is empty', () => {
  const at0 = squarePlace(DATA, S(0)), junk = [...heap(30), ...heap(5, S(0), 'chunk')], game = factory(play(junk));
  const on = squareAt(DATA, junk.find(j => squareAt(DATA, j.at) === S(1))?.at ?? at0);
  assert.equal(on, S(1), 'the test has junk under the first belt');
  const gone = []; let now = game;
  for (let i = 0; i < 1600 && gone.length < 30; i++) { const next = run(now, 0.25).game; next.junk.forEach((j, k) => { if (now.junk[k].alive && !j.alive) gone.push(k); }); now = next; }
  const taken = gone.map(k => junk[k]), under = taken.findIndex(j => ![S(0), S(1), S(2), S(3)].includes(squareAt(DATA, j.at)));
  assert.ok(under > 0 && taken.slice(under).every(j => ![S(0), S(1), S(2), S(3)].includes(squareAt(DATA, j.at))), 'under things first');
  const far = taken.slice(under).map(j => distanceBetween(DATA, j.at, at0));
  assert.deepEqual(far, [...far].sort((a, b) => b - a), 'the pile gets smaller');
  assert.equal(pileAround(DATA, now, at0).length, 0);
  const done = run(now, 20).game;
  assert.equal(alive(done), 5, 'the chunks stay');
  assert.equal(status(done, S(0)), 'starved tooHeavy');
  assert.equal(status(done, S(LENGTH + 1)), 'starved nothingComes');
  assert.equal(status(run(factory(play(heap(12))), 150).game, S(0)), 'starved emptyPile');
});

test('belts: never carry more than their limit, and two that come together take turns', () => {
  // Three short lines with one extractor each side join one belt, with a slow frame rate and a fast one.
  const pile = heap(400, S(0), 'can', 150), many = Math.ceil(belt.perMinute / extractor.perMinute) + 2;
  for (const dt of [0.03, 0.1]) {
    const digs = Array.from({ length: many }, (_, i) => [S(1 + Math.floor(i / 2), i % 2 ? 1 : -1), i % 2 ? 3 : 1]);
    const built = digs.reduce((g, [square, dir]) => put(g, ['extractor', square, dir]), put(play(pile, { wind: 3 }), ...Array.from({ length: 6 }, (_, i) => ['windmill', S(2 * i, 8)]), ...Array.from({ length: 8 }, (_, i) => ['belt', S(i)]), ...[0, 1].flatMap(i => [['compactor', S(8 + i * 2)]])));
    // The last belt ends in one compactor, which is slower than the belt.
    const { game } = run(built, 180, dt), before = run(built, 60, dt).game, end = at(game, S(8));
    near((game.line[end].in - before.line[end].in) / 2, compactor.perMinute, 1, 'the compactor sets the pace');
    const shares = digs.map(([square]) => game.line[at(game, square)].out);
    assert.ok(Math.min(...shares) > 0, `nobody is left out: ${shares}`);
  }
  // Before it fills up, a belt that leads nowhere shows the belt's own limit.
  const long = put(play(pile, { wind: 3 }), ...Array.from({ length: 6 }, (_, i) => ['windmill', S(2 * i, 8)]), ...Array.from({ length: 18 }, (_, i) => ['belt', S(i - 5)]), ...Array.from({ length: many }, (_, i) => ['extractor', S(Math.floor(i / 2) - 4, i % 2 ? 1 : -1), i % 2 ? 3 : 1]));
  for (const dt of [0.03, 0.1]) { const line = run(long, 30, dt).game.line[at(long, S(2))]; assert.ok(line.in >= 10 && line.in <= 18 * belt.perMinute / 60, `${line.in} in at most 18 seconds`); }
});

test('jams: a belt that leads nowhere backs up to the extractor, which stops, and a compactor fixes it', () => {
  const lost = run(removePiece(DATA, factory(), S(LENGTH + 1)).game, 120);
  assert.equal(status(lost.game, S(0)), 'backedUp fullAhead');
  assert.equal(status(lost.game, S(LENGTH)), 'backedUp noEnd');
  assert.equal(status(lost.game, S(2)), 'backedUp fullAhead');
  assert.equal(alive(lost.game), 200 - LENGTH, 'one on every belt, and the rest stays in the pile');
  const fixed = run(put(lost.game, ['compactor', S(LENGTH + 1)]), 40);
  assert.match(status(fixed.game, S(0)), /^working/);
  assert.ok(fixed.events.filter(e => e.type === 'compacted').length > LENGTH);
});

test('status: every machine that stands still says why', () => {
  const alone = run(put(play(), ['windmill', S(12, 4)], ['windmill', S(14, 4)], ['extractor', S(0)], ['belt', S(7)], ['compactor', S(9)]), 1).game;
  assert.equal(status(alone, S(0)), 'backedUp noBelt');
  assert.equal(status(alone, S(7)), 'idle emptyBelt');
  assert.equal(status(alone, S(9)), 'starved noInput');
  assert.equal(status(alone, S(12, 4)), 'working power');
  assert.equal(alive(alone), 200, 'an extractor without a belt leaves the pile alone');
});

test('power: windmills make it and machines use it, and using too much stops everything until the switch is reset', () => {
  const fine = factory(), { makes, uses } = powerOf(DATA, fine.save);
  assert.deepEqual([makes, uses], [windmill.makes, extractor.uses + compactor.uses]);
  assert.ok(uses <= makes, 'one windmill is enough for a first line');
  const busy = run(fine, 20).game, over = put(busy, ['compactor', S(9, 2)]), out = run(over, 30);
  assert.deepEqual(out.events.map(e => e.type), ['powerTripped'], 'said once, and then nothing happens');
  assert.equal(out.game.save.tripped, 1);
  assert.deepEqual([out.game.save.cubes, alive(out.game)], [over.save.cubes, alive(over)]);
  assert.deepEqual(out.game.line, over.line, 'belts stop too');
  for (const square of [S(0), S(1), S(9, 2)]) assert.equal(status(out.game, square), 'off noPower');
  assert.equal(resetPower(DATA, out.game), null, 'not while it is still too much');

  const lighter = removePiece(DATA, out.game, S(9, 2)).game, more = put(out.game, ['windmill', S(14, 4)]);
  for (const game of [lighter, more]) {
    assert.equal(run(game, 10).game.save.tripped, 1, 'it does not come back by itself');
    const on = resetPower(DATA, game);
    assert.equal(on.save.tripped, 0);
    assert.ok(run(on, 20).game.save.cubes > on.save.cubes);
  }
  assert.equal(resetPower(DATA, lighter).save.tripped, 0);
  assert.equal(resetPower(DATA, fine), null, 'nothing to reset');
  assert.equal(run(removePiece(DATA, busy, S(12, 4)).game, 1).game.save.tripped, 1, 'taking a windmill away can trip it too');
  assert.equal(powerOf(DATA, { built: [], wind: 2 }).makes, 2 * AUTOMATION.shopWindmillMakes, 'windmills from the Shop help');
});

test('numbers: items per minute are what really came in and went out, also just after building', () => {
  const { game } = run(factory(), 150);
  for (const [square, side] of [[S(0), 'out'], [S(2), 'in'], [S(2), 'out'], [S(LENGTH + 1), 'in']]) near(itemsPerMinute(DATA, game, at(game, square))[side], extractor.perMinute, 1.5, side);
  const { hand, machines } = cubesPerMinute(DATA, game);
  assert.equal(hand, 0);
  near(machines, extractor.perMinute * 0.9, 2);
  const again = put(removePiece(DATA, game, S(0)).game, ['extractor', S(0)]);
  assert.deepEqual(itemsPerMinute(DATA, run(again, 1).game, again.line.length - 1), { in: 0, out: 0 }, 'a new one on the same square starts from nothing');
  const stopped = run(removePiece(DATA, game, S(0)).game, 70).game;
  assert.equal(itemsPerMinute(DATA, stopped, at(stopped, S(LENGTH + 1))).in, 0, 'what was long ago does not count');
  assert.ok(game.marks.length <= AUTOMATION.measure.cubesOver / AUTOMATION.measure.everySeconds + 2);
});

test('removing: junk on a belt is squished, so nothing is lost', () => {
  const { game } = run(factory(), 9), i = game.line.findIndex((one, k) => one.has && game.save.built[k].kind === 'belt');
  const gone = removePiece(DATA, game, game.save.built[i].square);
  assert.equal(gone.game.save.cubes, game.save.cubes + belt.cost + sellsFor(DATA, game.save, game.line[i].worth));
  assert.equal(gone.game.line.length, game.line.length - 1);
});

test('the player walks around machines, and steps over belts', () => {
  const start = { ...moveFrame(DATA, BASE_FRAME, 700, 30), a: 0 };
  const after = kind => {
    const square = walk(squareAt(DATA, start.at), 0, 2), place = squarePlace(DATA, square);
    let game = { ...put(play([]), [kind, square]), player: start }, nearest = Infinity;
    for (let i = 0; i < 40; i++) { game = drivePlayer(DATA, game, { move: { x: 1, y: 0 }, dt: 0.05 }).game; nearest = Math.min(nearest, distanceBetween(DATA, game.player.at, place)); }
    return nearest;
  };
  assert.ok(after('windmill') >= AUTOMATION.room.machineRadius + DATA.bots.player.bodyRadius - 0.01);
  assert.ok(after('belt') < 30);
});

test('saving up: cubes in machines count as cubes, because removing them pays everything back', () => {
  const rich = play(heap(3), { cubes: 5000 }), built = put(rich, ['windmill', S(9)]);
  assert.ok(built.save.cubes < 5000);
  assert.equal(cubesInReach(DATA, built), cubesInReach(DATA, rich));
});

test('the last piece of junk can be dug up by a machine: the region and the planet are clean then', () => {
  const { game, events } = run(factory(play(heap(12))), 120);
  assert.deepEqual(events.filter(e => /Cleaned/.test(e.type)).map(e => e.type), ['regionCleaned', 'planetCleaned']);
  assert.equal(game.save.done, 1);
});

test('factory save: a running factory comes back with everything on its belts, and goes on', () => {
  const { game } = run(factory(), 33), saved = JSON.parse(JSON.stringify(packSave(game)));
  assert.ok(saved.carried.filter(Boolean).length > 0, 'there is junk on the belts');
  assert.equal(validSave(DATA, saved, game.junk.length), true);
  const back = loadSave(DATA, newGame(DATA, heap(200), []), saved);
  assert.deepEqual(packSave(back), saved);
  const earned = (from, seconds) => run(from, seconds).game.save.cubes - from.save.cubes;
  near(earned(back, 60), earned(game, 60), 2, 'cubes');
  const text = exportSave(saved);
  assert.deepEqual(readImport(DATA, text, game.junk.length).save, saved);
  const out = { ...saved, tripped: 1 };
  assert.equal(loadSave(DATA, game, out).save.tripped, 1, 'a tripped grid stays tripped');
  const fresh = startOver(DATA, game);
  assert.deepEqual([fresh.save.built, fresh.line, fresh.marks], [[], [], []]);
});

test('factory save: format 5 saves get an empty factory, and a factory that cannot be right is refused', () => {
  const old = { cubes: 4 }, today = packSave(play());
  assert.deepEqual(addFactory(old), { ...old, built: [], carried: [], tripped: 0 });
  assert.equal(updateSave(DATA, today), today, 'and only once');
  const good = { kind: 'belt', square: 5, dir: 0 }, valid = changes => validSave(DATA, { ...today, worths: (changes.carried ?? []).map?.(type => type ? 5 : 0), ...changes }, 200);
  assert.equal(valid({ built: [good], carried: ['can'] }), true);
  for (const bad of [{ built: [good] }, { built: [good], carried: ['can'], worths: [] }, { built: [good], carried: ['can'], worths: [-1] }, { built: 'belt' }, { carried: undefined }, { tripped: 2 }, { built: [good, good], carried: ['', ''] }, { built: [good], carried: ['cat'] }, { built: [good], carried: ['toString'] },
    { built: [{ ...good, kind: 'extractor' }], carried: ['can'] }, { built: [{ ...good, kind: 'toString' }], carried: [''] }, { built: [{ ...good, square: squareCount(DATA) }], carried: [''] }, { built: [{ ...good, square: 1.5 }], carried: [''] }, { built: [{ ...good, dir: 4 }], carried: [''] }, { built: [null], carried: [''] },
    { built: Array.from({ length: AUTOMATION.limits.belts + 1 }, (_, i) => ({ ...good, square: i })), carried: Array(AUTOMATION.limits.belts + 1).fill('') }]) {
    assert.equal(valid(bad), false, JSON.stringify(bad).slice(0, 90));
    const fixed = migrateSave(DATA, { ...today, ...bad });
    assert.deepEqual([fixed.built, fixed.carried, fixed.worths, fixed.tripped], [[], [], [], 0], 'loaded anyway, it is left out');
  }
  assert.equal(hasProgress(DATA, { ...packSave(newGame(DATA, heap(5))), built: [good], carried: [''] }), true);
});

test('the Scoop that opens the third region is what unlocks building', () => {
  const need = DATA.rusty.regions[AUTOMATION.unlockRegion].needsScoop, game = play(undefined, { scoop: need - 1, cubes: costs('scoop')[need - 1] });
  assert.deepEqual([canBuild(DATA, game.save), canBuild(DATA, buyUpgrade(DATA, game, 'scoop').save)], [false, true]);
});

test('production: one line for each machine and each whole belt, and the numbers add up', () => {
  // Two extractors on one belt, one at its start and one beside it, and a second belt that joins it halfway.
  const built = put(factory(play(), 3), ['extractor', S(2, 1), 3], ['belt', S(4, 2), 3], ['belt', S(4, 1), 3], ['extractor', S(4, 3), 3]);
  const { game } = run(built, 150), lines = productionLines(DATA, game), belts = lines.filter(({ kind }) => kind === 'belt');
  assert.deepEqual(belts.map(({ long }) => long).sort(), [2, 2, 3], 'belts split where they meet, and only there');
  assert.equal(lines.filter(({ kind }) => kind === 'extractor').length, 3);
  assert.ok(lines.every(({ kind }) => kind !== 'windmill'), 'windmills are in the power part');
  for (const { in: came, out, long } of belts) near(came, out, 2.1, `a belt of ${long} gives what it gets`);
  const first = belts.find(({ long }) => long === 3);
  const dug = square => lines.find(line => line.square === square).out;
  near(first.in, dug(S(0)) + dug(S(2, 1)), 0.1, 'the one beside the belt counts too');
  const end = lines.find(({ kind }) => kind === 'compactor');
  near(end.in, 3 * extractor.perMinute, 3.1);
  // A belt is as bad as its worst square.
  const open = run(removePiece(DATA, game, S(LENGTH + 1)).game, 30).game;
  assert.ok(productionLines(DATA, open).some(({ kind, state, why }) => kind === 'belt' && state === 'backedUp' && why === 'noEnd'));
  const off = productionLines(DATA, { ...open, save: { ...open.save, tripped: 1 } });
  assert.ok(off.every(({ state }) => state === 'off'));
});

test('layers: an extractor eats its way through every layer, and each dig takes what its region says', () => {
  const play2 = (region, junk) => freeze(loadSave(REAL, newGame(REAL, junk, []), { ...freshSave(REAL), cubes: 1e14, scoop: top('scoop') }));
  const start = factory(play2(0, heap(40))), { game, events } = (() => { let g = start, all = []; for (let i = 0; i < 400; i++) { const went = runFactory(REAL, { ...g, time: g.time + 0.25 }, { dt: 0.25 }); g = went.game; all.push(...went.events); } return { game: g, events: all }; })();
  const digs = events.filter(e => e.type === 'extracted').length, gone = start.regionLeft[0] - game.regionLeft[0];
  assert.ok(digs > 5 && gone > 0.9 * digs * AUTOMATION.digsByRegion[0] && gone <= digs * AUTOMATION.digsByRegion[0], `${gone} in ${digs} digs`);
  assert.ok(game.earned.machines > 0);
  assert.ok(events.some(e => e.type === 'layerCleared'), 'the next layer rose');
});

test('prices: machines cost more in later regions, and every one pays back just what it cost', () => {
  const spots = REAL.rusty.regions.map(({ piles: [pile] }) => squareAt(REAL, frameTowards(REAL, BASE_FRAME, pile).at));
  spots.forEach((square, z) => assert.equal(costHere(REAL, 'belt', square), belt.cost * AUTOMATION.priceByRegion[z]));
  const rich = freeze(loadSave(REAL, newGame(REAL, []), { ...freshSave(REAL), cubes: 1e14, scoop: top('scoop') }));
  const near0 = put({ ...rich, rocks: [] }, ['belt', S(9)]);
  assert.equal(rich.save.cubes - near0.save.cubes, belt.cost);
  AUTOMATION.priceByRegion.slice(1).forEach((price, z) => assert.ok(price > AUTOMATION.priceByRegion[z]));
});
