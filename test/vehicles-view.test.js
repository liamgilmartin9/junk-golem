// Plays with parts, the Garage and the rover in the built game, as on a PC and on a phone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { garagePlace } from '../src/logic/garage-place.js';
import { BASE_FRAME, distanceBetween, moveFrame, savedPlace } from '../src/logic/planet.js';
import { carryLimit } from '../src/logic/belly.js';
import { shortNumber } from '../src/logic/numbers.js';
import { zoomDistance } from '../src/logic/camera.js';
import { DATA } from './helpers/data.js';
import { LAYOUT, MIDDLE, loadGame, makeSave, movedFrom, on } from './helpers/load-game.js';

const { kinds, parts } = DATA.vehicles, { rover } = kinds, ALL = Object.keys(parts), look = { ...DATA.looks.rover.start };
const GARAGE = on(garagePlace(DATA).at), one = { speed: 0, cargo: 0, power: 0, look, ...MIDDLE };
const owner = (more = {}) => makeSave({ parts: ALL, vehicles: { rover: one }, last: 'rover', ...more });
const inside = (more = {}) => owner({ driving: 'rover', ...more });
const far = (a, b) => distanceBetween(DATA, a.at, b.at);

test('garage screen: shows found and missing parts with their regions, and builds the rover', () => {
  const game = loadGame({ save: makeSave({ ...GARAGE, parts: [ALL[0]], cubes: rover.cost }) });
  game.run(0.5); game.key('e', true);
  assert.ok(game.isOpen('garage'));
  for (const id of ALL) assert.ok(game.html('garageRows').includes(parts[id].name));
  assert.match(game.html('garageRows'), new RegExp(`${DATA.rusty.regions[parts[ALL[1]].region].name}`));
  game.garage({ build: 'rover' });
  assert.equal(Object.keys(game.see().game.save.vehicles).length, 0);
  const rich = loadGame({ save: makeSave({ ...GARAGE, parts: ALL, cubes: rover.cost + 7 }) });
  rich.run(0.5); rich.key('e', true); rich.garage({ build: 'rover' });
  assert.equal(rich.save().cubes, 7); assert.ok(rich.save().vehicles.rover);
});

test('garage screen: upgrades are bought there', () => {
  const game = loadGame({ save: owner({ ...GARAGE, cubes: 1e14 }) });
  game.run(0.2); game.key('e', true); game.garage({ vehicle: 'rover', track: 'cargo' });
  assert.equal(game.save().vehicles.rover.cargo, 1); assert.ok(game.save().cubes < 1e14);
});

test('PC: E gets in, W drives, Shift boosts, and E gets out beside it', () => {
  const game = loadGame({ save: owner() });
  game.run(0.5); assert.ok(game.has('useText', 'on')); assert.match(game.html('useText'), /rover/i);
  game.key('e', true); game.key('e', false); assert.equal(game.see().game.save.driving, 'rover');
  game.key('w', true); game.run(1.2);
  const { speed } = game.see().game.drive; assert.ok(speed > 300);
  game.key('Shift', true); game.run(0.8); assert.ok(game.see().game.drive.boosting && game.see().game.drive.speed > speed);
  game.key('Shift', false); game.key('w', false); game.run(2);
  game.key('e', true);
  const { player, parked, save } = game.see().game; assert.equal(save.driving, ''); assert.ok(far(player, parked.rover) < DATA.vehicles.enterWithin);
});

test('phone: big Enter, Boost, Exit, Call and Reset buttons do the same', () => {
  const game = loadGame({ save: owner(), touch: true });
  game.run(0.5); assert.ok(game.has('useBtn', 'on')); game.act('useBtn');
  assert.equal(game.see().game.save.driving, 'rover'); game.run(0.1);
  assert.ok(game.has('body', 'driving'));
  game.pointer('pointerdown', 100, 400, { id: 1 }); game.pointer('pointermove', 100, 300, { id: 1 });
  game.pointer('pointerdown', 700, 400, { id: 2, on: 'boostBtn' }); game.run(1); assert.ok(game.see().game.drive.boosting);
  game.pointer('pointerup', 700, 400, { id: 2, on: 'boostBtn' }); game.run(0.1); assert.ok(!game.see().game.drive.boosting);
  game.pointer('pointerup', 100, 300, { id: 1 });
  game.act('resetBtn'); assert.equal(game.see().game.drive.speed, 0);
  game.act('exitBtn'); assert.equal(game.see().game.save.driving, ''); assert.ok(!game.has('callBtn', 'on'));
  const away = loadGame({ save: owner({ ...on(moveFrame(DATA, garagePlace(DATA), 0, 60).at) }), touch: true });
  away.run(0.3); assert.ok(away.has('callBtn', 'on')); away.act('callBtn');
  const { player, parked } = away.see().game; assert.ok(far(player, parked.rover) < DATA.vehicles.callFrom);
});

test('the camera pulls back in a vehicle, with the same zoom, and never goes into first person', () => {
  for (const zoom of [0, 40]) {
    const game = loadGame({ save: inside({ zoom }) }); game.run(3);
    const wanted = Math.min(DATA.view3d.camera.maxDistance, zoomDistance(DATA, Math.max(1, zoom)) * DATA.vehicles.camera.pullBack);
    assert.ok(Math.abs(game.see().view.cam.distance - wanted) < 5); assert.equal(game.save().zoom, zoom);
  }
});

test('the view widens gently with speed, but not with reduced motion', () => {
  const widest = calm => { const game = loadGame({ save: inside() }); game.tick('calmBox', calm); game.run(0.2); const was = game.see().view.camera.fov; game.key('w', true); game.run(2.5); return game.see().view.camera.fov - was; };
  const wider = widest(false); assert.ok(wider > 2 && wider <= DATA.vehicles.camera.widenDegrees + 0.1, `${wider}`);
  assert.ok(Math.abs(widest(true)) < 0.01);
});

test('a tap on Sweep from the seat never turns the vehicle', () => {
  const near = moveFrame(DATA, { at: LAYOUT[0].at, east: BASE_FRAME.at }, 1, 0), game = loadGame({ save: inside({ ...savedPlace(near.at), vehicles: { rover: { ...one, ...savedPlace(near.at) } } }) });
  game.run(0.1); const { a } = game.see().game.player; game.key(' ', true); game.run(0.1); game.key(' ', false); game.run(0.1);
  assert.equal(game.see().game.player.a, a);
});

test('the rover is painted in its own creator, and the look is saved with it', () => {
  const game = loadGame({ save: owner({ ...GARAGE }) });
  game.run(0.2); game.key('e', true); game.garage({ make: 'rover' }); assert.ok(game.isOpen('creator'));
  game.choose({ part: 'paint', pick: 'dusk' }); game.choose({ part: 'decal', pick: 'bolt' }); game.choose({ part: 'ornament', pick: 'cone' }); game.run(0.2); game.click('creatorDone');
  const saved = game.save().vehicles.rover.look; assert.deepEqual([saved.paint, saved.decal, saved.ornament], ['dusk', 'bolt', 'cone']);
  assert.equal(loadGame({ save: game.save() }).see().game.save.vehicles.rover.look.ornament, 'cone');
});

test('the screen shows the whole load while driving, with the room in the bed', () => {
  const save = inside({ slots: 30, cargo: 30 }), game = loadGame({ save }); game.run(0.1);
  assert.equal(game.text('belly'), `30/${shortNumber(carryLimit(DATA, save))}`); assert.equal(game.text('packName'), 'Load');
  game.key('e', true); game.run(0.1); assert.equal(game.text('packName'), 'Pack'); assert.notEqual(game.text('belly'), `30/${shortNumber(carryLimit(DATA, save))}`);
});

test('a save made while driving opens in the seat, at the same place', () => {
  const game = loadGame({ save: inside() }); game.run(0.2); game.key('w', true); game.run(2); game.key('w', false); game.run(1);
  const save = game.save(), again = loadGame({ save }); again.run(0.2);
  assert.equal(again.see().game.save.driving, 'rover');
  const [x, y] = movedFrom(save, again.save()); assert.ok(Math.hypot(x, y) < 2);
});

test('parts glint in the junk, on the map, and stop when they are found', () => {
  const game = loadGame({ save: makeSave({ ...on(LAYOUT[0].at) }) }); game.run(0.3);
  assert.equal((game.html('partDots').match(/<i/g) ?? []).length, 1); // only regions that are open
  const done = loadGame({ save: makeSave({ parts: ALL }) }); done.run(0.3);
  assert.equal(done.html('partDots'), '');
});
