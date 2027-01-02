// Builds a factory in the real page, with a mouse and with fingers: build mode, the preview, the Production screen and the switch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextSquare, squareAt, squarePlace } from '../src/logic/build-grid.js';
import { frameTowards, localSpot, placeFrom, savedPlace, BASE_FRAME } from '../src/logic/planet.js';
import { AUTOMATION, DATA, RUSTY, VIEW } from './helpers/data.js';
import { loadGame, makeSave } from './helpers/load-game.js';

const { pieces } = AUTOMATION, NEED = RUSTY.regions[AUTOMATION.unlockRegion].needsScoop;
const PILE = frameTowards(DATA, BASE_FRAME, RUSTY.regions[0].piles[4]), M = squareAt(DATA, PILE.at);
const step = (square, dir, times = 1) => { for (let i = 0; i < times; i++) square = nextSquare(DATA, square, dir); return square; };
/** A player next to a big pile, with enough for a factory. The junk right where the machines go is gone. */
function atPile({ touch = false, run = 1.5, ...changes } = {}) {
  const back = localSpot(DATA, PILE, BASE_FRAME.at), d = Math.hypot(back.x, back.y);
  const game = loadGame({ touch, save: makeSave({ scoop: NEED, belly: 11, cubes: 50000, ...savedPlace(placeFrom(DATA, PILE, back.x / d * 170, back.y / d * 170)), ...changes }) });
  game.run(0.5);
  if (run) { game.click('buildBtn'); game.run(run); }
  return game;
}
/** Where a square is on the screen, which is 800 by 600 here. */
function spot(game, square) {
  const { view, game: G } = game.see(), { x, y } = localSpot(DATA, G.player, squarePlace(DATA, square));
  const seen = view.camera.position.clone().set(x, 4 - (x * x + y * y) / (2 * RUSTY.radius), y).applyMatrix4(view.here.matrix).project(view.camera);
  return [(seen.x + 1) * 400, (1 - seen.y) * 300];
}
const built = game => JSON.parse(JSON.stringify(game.see().game.save.built)), kinds = game => built(game).map(({ kind }) => kind), cubes = game => game.see().game.save.cubes;
/** Presses on one square and lets go on another. */
function press(game, from, to = from, mouse = true) {
  const [x, y] = spot(game, from), [u, v] = spot(game, to);
  if (mouse) game.pointer('pointermove', x, y, { mouse, buttons: 0 });
  game.pointer('pointerdown', x, y, { mouse }); game.run(0.1);
  for (const k of [0.5, 1]) { game.pointer('pointermove', x + (u - x) * k, y + (v - y) * k, { mouse }); game.run(0.05); }
  game.pointer('pointerup', u, v, { mouse }); game.run(0.1);
}
const turnTo = (game, dir) => { for (let i = 0; i < 4 && game.see().building.dir !== dir; i++) game.rotate(); };
/** A whole line: two windmills, a compactor four belts away from an extractor on the pile. */
function buildLine(game, mouse) {
  const clear = [0, 1, 2, 3].flatMap(dir => [5, 6].map(far => ({ dir, far }))).find(({ dir, far }) => game.see().game.junk.every(j => !j.alive || ![step(M, dir, far), step(step(M, dir, far), (dir + 1) % 4, 2), step(step(M, dir, far), (dir + 3) % 4, 2)].some(s => { const at = localSpot(DATA, { ...PILE, at: squarePlace(DATA, s) }, j.at); return Math.hypot(at.x, at.y) < j.r + 30; })) && [step(M, dir, far), step(step(M, dir, far), (dir + 1) % 4, 2), step(step(M, dir, far), (dir + 3) % 4, 2)].every(s => { const [x, y] = spot(game, s); return x > 20 && x < 780 && y > 20 && y < 590; }));
  assert.ok(clear, 'the test finds room for a line');
  const { dir, far } = clear, end = step(M, dir, far);
  game.tool('windmill'); press(game, step(end, (dir + 1) % 4, 2), undefined, mouse); press(game, step(end, (dir + 3) % 4, 2), undefined, mouse);
  game.tool('compactor'); press(game, end, undefined, mouse);
  game.tool('extractor'); turnTo(game, dir); press(game, M, undefined, mouse);
  game.tool('belt'); press(game, step(M, dir), step(M, dir, far - 1), mouse);
  return { dir, far, end };
}

test('Build and Production appear when the third region opens, and the Shop says so', () => {
  const game = loadGame({ save: makeSave({ scoop: NEED - 1, cubes: 1e9 }) });
  game.run(1);
  assert.deepEqual([game.has('buildBtn', 'hidden'), game.has('productionBtn', 'hidden')], [true, true]);
  game.click('buildBtn'); game.key('b', true); game.key('p', true);
  assert.deepEqual([game.see().building, game.isOpen('production')], [null, false], 'the keys do nothing yet');
  game.buy('scoop');
  assert.deepEqual([game.has('buildBtn', 'hidden'), game.has('productionBtn', 'hidden')], [false, false]);
  assert.match(game.text('unlockOpens'), /Scrap Canyon is open now! And you can build machines/);
});

test('with the mouse: a whole line is placed by pointing, and cubes come in', () => {
  const game = atPile(), before = cubes(game), { dir, far, end } = buildLine(game, true);
  assert.deepEqual(kinds(game), ['windmill', 'windmill', 'compactor', 'extractor', ...Array(far - 1).fill('belt')]);
  assert.equal(before - cubes(game), 2 * pieces.windmill.cost + pieces.compactor.cost + pieces.extractor.cost + (far - 1) * pieces.belt.cost);
  assert.ok(built(game).every(p => p.kind !== 'belt' || p.dir === dir));
  assert.deepEqual([built(game)[2].square, built(game)[3].square, built(game)[3].dir], [end, M, dir]);
  const then = cubes(game);
  game.run(40);
  assert.ok(cubes(game) > then, 'cubes come in');
  assert.ok(game.see().view.factory.meshes.belt.count === far - 1 && game.see().view.factory.drills.count === 1, 'and it is drawn');
});

test('with fingers: a tap places, a drag lays a belt, and a second finger looks around instead', () => {
  const game = atPile({ touch: true }), { far } = buildLine(game, false);
  assert.deepEqual(kinds(game), ['windmill', 'windmill', 'compactor', 'extractor', ...Array(far - 1).fill('belt')]);
  const count = built(game).length, { yaw } = game.see().look;
  game.tool('windmill');
  const [x, y] = spot(game, step(M, 0, 3));
  game.pointer('pointerdown', x, y, { id: 1 }); game.run(0.1);
  assert.ok(game.see().view.factory.ghosts.windmill.count === 1, 'the preview shows while the finger is down');
  game.pointer('pointerdown', x + 80, y, { id: 2 });
  for (const id of [1, 2]) game.pointer('pointermove', x + (id - 1) * 80 + 60, y, { id });
  game.pointer('pointerup', x + 60, y, { id: 1 }); game.pointer('pointerup', x + 140, y, { id: 2 }); game.run(0.1);
  assert.equal(built(game).length, count, 'nothing was built');
  assert.ok(Math.abs(game.see().look.yaw - yaw) > 0.1, 'the camera turned');
  assert.equal(game.see().view.factory.ghosts.windmill.count, 0);
  // The joystick still walks.
  const from = game.see().game.player.at;
  game.pointer('pointerdown', 85, 455, { id: 3 }); game.pointer('pointermove', 85, 400, { id: 3 }); game.run(0.5); game.pointer('pointerup', 85, 400, { id: 3 });
  assert.notDeepEqual(game.see().game.player.at, from);
  assert.equal(built(game).length, count);
});

test('the preview says why something can\'t be built, and building there does nothing', () => {
  const game = atPile({ cubes: pieces.windmill.cost }), before = cubes(game);
  const say = (kind, square) => { game.tool(kind); const [x, y] = spot(game, square); game.pointer('pointermove', x, y, { mouse: true, buttons: 0 }); game.run(0.5); return game.text('buildText'); };
  assert.match(say('windmill', M), /Junk is in the way/);
  assert.equal(game.has('buildText', 'bad'), true);
  assert.match(say('extractor', M), /Not enough cubes/);
  press(game, M); game.run(3);
  assert.deepEqual([built(game), cubes(game)], [[], before]);
});

test('Rotate and R turn the piece, and while a belt is drawn they move its corner', () => {
  const game = atPile();
  game.tool('extractor');
  const seen = [0, 1, 2, 3].map(i => { i % 2 ? game.key('r', true) : game.rotate(); return game.see().building.dir; });
  assert.equal(new Set(seen).size, 4);
  game.tool('belt');
  const from = step(M, 0, 1), to = step(step(M, 0, 3), 1, 2), [x, y] = spot(game, from), [u, v] = spot(game, to);
  game.pointer('pointerdown', x, y, { mouse: true }); game.pointer('pointermove', u, v, { mouse: true }); game.run(0.1);
  const { dir, turn } = game.see().building;
  game.key('r', true);
  assert.deepEqual([game.see().building.dir, game.see().building.turn], [dir, 1 - turn]);
});

test('right click, Esc and Cancel go back one step, and Done gives the camera back', () => {
  const game = atPile({ run: 0, zoom: 10 }), { pitch } = game.see().look;
  game.click('buildBtn'); game.run(1);
  assert.equal(game.see().game.save.zoom, VIEW.buildMode.zoom, 'the camera goes up, to see where things go');
  assert.equal(game.has('body', 'building'), true);
  for (const back of [() => game.escape(), () => game.click('cancelBuild'), () => { game.pointer('pointerdown', 400, 300, { mouse: true, button: 2, buttons: 2 }); game.pointer('pointerup', 400, 300, { mouse: true, button: 2, buttons: 0 }); }]) {
    game.tool('belt');
    const [x, y] = spot(game, step(M, 0, 1)), [u, v] = spot(game, step(M, 0, 3));
    game.pointer('pointerdown', x, y, { mouse: true }); game.pointer('pointermove', u, v, { mouse: true });
    game.escape();
    assert.deepEqual([game.see().building.press, game.see().building.kind], [null, 'belt'], 'first the belt being drawn');
    game.pointer('pointerup', u, v, { mouse: true });
    assert.deepEqual(built(game), []);
    back();
    assert.equal(game.see().building.kind, null, 'then the piece');
  }
  for (let i = 0; i < 9; i++) game.wheel(-5000);
  game.run(0.1);
  assert.equal(game.see().game.save.zoom, VIEW.buildMode.nearestZoom, 'never so close that there is nothing to point at');
  game.escape();
  assert.deepEqual([game.see().building, game.see().game.save.zoom, game.see().look.pitch, game.has('body', 'building')], [null, 10, pitch, false]);
});

test('Remove gives all cubes back, also for a few at once', () => {
  const game = atPile(), before = cubes(game), { dir, far, end } = buildLine(game, true);
  const made = game.see().game.earned.machines;
  game.tool('remove'); press(game, step(M, dir), step(M, dir, far - 1));
  assert.deepEqual(kinds(game), ['windmill', 'windmill', 'compactor', 'extractor'], 'a drag takes the belt away');
  press(game, M); press(game, end);
  assert.deepEqual(kinds(game), ['windmill', 'windmill']);
  const { earned, save } = game.see().game;
  assert.equal(save.cubes, before - 2 * pieces.windmill.cost + earned.machines + earned.hand, `and ${made} cubes were made`);
});

test('too many machines trip the power: a warning, a switch that waits, and everything goes on after', () => {
  const game = atPile(), { dir, end } = buildLine(game, true);
  game.tool('extractor');
  for (const [square, way] of [[step(step(M, dir), (dir + 1) % 4), (dir + 3) % 4], [step(step(M, dir), (dir + 3) % 4), (dir + 1) % 4], [step(step(M, dir, 2), (dir + 1) % 4), (dir + 3) % 4]]) { turnTo(game, way); press(game, square); }
  assert.equal(kinds(game).filter(k => k === 'extractor').length, 4);
  game.run(1);
  const { game: G } = game.see();
  assert.equal(G.save.tripped, 1);
  assert.equal(game.has('powerAlert', 'on'), true);
  assert.match(game.text('powerAlert'), /2 too little/);
  game.click('powerAlert'); game.run(1);
  assert.equal(game.isOpen('production'), true);
  assert.deepEqual([game.has('resetPower', 'hidden'), game.isDisabled('resetPower')], [false, true]);
  assert.match(game.text('powerWhy'), /2 more is needed/);
  game.click('resetPower');
  assert.equal(game.see().game.save.tripped, 1);
  game.key('p', true);
  game.tool('remove'); press(game, step(step(M, dir, 2), (dir + 1) % 4)); game.run(1);
  assert.equal(game.see().game.save.tripped, 1, 'it stays off until the switch');
  assert.match(game.text('powerAlert'), /Switch the power back on/);
  const then = cubes(game);
  game.run(5);
  assert.equal(game.see().game.earned.machines, G.earned.machines, 'nothing moved');
  game.click('powerAlert'); game.run(20);
  assert.equal(game.see().game.save.tripped, 0);
  assert.equal(game.has('powerAlert', 'on'), false);
  assert.ok(cubes(game) > then && built(game).some(({ square }) => square === end));
});

test('the Production screen lists every machine and belt with its numbers, and says what is wrong', () => {
  const game = atPile(), { dir, far } = buildLine(game, true);
  game.run(75); game.key('p', true); game.run(1);
  const rows = () => [...game.html('lines').matchAll(/class="n">([^<]*)<.*?class="flow">(.*?)<div class="state[^>]*>(.*?)<\/div>/g)].map(([, name, flow, state]) => `${name}: ${flow.replace(/<[^>]*>/g, '')}, ${state.replace(/<[^>]*>.*?<\/svg>|<[^>]*>/g, '')}`);
  assert.deepEqual(rows().map(row => row.replace(/[\d.]+ (in|out|cubes)/g, '# $1')), ['Compactor 1: # in, # cubes, Squishing', 'Extractor 1: # out, Digging', 'Belt 1: # in, # out, Moving']);
  assert.ok(Math.abs(Number(rows()[1].match(/([\d.]+) out/)[1]) - pieces.extractor.perMinute) <= 1.1, rows()[1]);
  assert.ok(Number(game.text('madeByMachines')) > 0);
  assert.match(game.text('powerText'), /10 used of 20 made/);
  game.key('p', true);
  game.tool('remove'); press(game, step(M, dir, far - 1)); game.run(60);
  game.key('p', true); game.run(1);
  assert.match(rows().join('\n'), /Compactor 1: .*Starved: no belt leads here\nExtractor 1: .*Backed up: the way ahead is full\nBelt 1: .*Backed up: this belt leads nowhere/);
  game.escape();
  assert.deepEqual([game.isOpen('production'), Boolean(game.see().building)], [false, true], 'Esc closes the screen first');
});

test('the factory is in the save, also right after building, and runs on after loading', () => {
  const game = atPile(); buildLine(game, true); game.run(20);
  const saved = game.save(), again = loadGame({ save: saved });
  assert.deepEqual(again.save().built, built(game));
  assert.ok(saved.carried.some(Boolean));
  const then = again.see().game.save.cubes;
  again.run(30);
  assert.ok(again.see().game.earned.machines > 0 && again.see().game.save.cubes > then);
  assert.equal(again.see().building, null);
  game.click('reset'); game.click('reset');
  assert.deepEqual([built(game), game.see().building, game.has('buildBtn', 'hidden')], [[], null, true], 'starting over leaves build mode');
});

test('the view from above shows a factory, but building needs the 3D view', () => {
  const made = atPile(); buildLine(made, true);
  const game = loadGame({ save: made.save(), address: '?2d' });
  game.run(30);
  assert.ok(game.see().game.earned.machines > 0);
  assert.deepEqual([game.has('buildBtn', 'hidden'), game.has('productionBtn', 'hidden')], [true, false]);
  game.click('buildBtn');
  assert.equal(game.see().building, null);
});

