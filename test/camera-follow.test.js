// Plays with the camera that turns by itself in the built game: on a PC, on a phone, and in the rover.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE_FRAME, distanceBetween, frameTowards, readPlace, savedPlace } from '../src/logic/planet.js';
import { DATA, RUSTY, VIEW, VEHICLES, top } from './helpers/data.js';
import { MIDDLE, loadGame, makeSave } from './helpers/load-game.js';

const F = VIEW.follow, RAD = Math.PI / 180;
/** The stick pushed this many degrees to the right of straight ahead. */
const push = (degrees, far = 1) => ({ x: Math.sin(degrees * RAD) * far, y: -Math.cos(degrees * RAD) * far });
const WAYS = { ahead: 0, 'ahead right': 45, right: 90, 'back right': 135, back: 180, 'back left': -135, left: -90, 'ahead left': -45 };
const near = (a, b, room = 1e-9) => assert.ok(Math.abs(a - b) <= room, `${a} is not ${b}`);

const empty = ({ save, calm = false, ...options } = {}) => { const game = loadGame({ save: makeSave({ left: [], scoop: top('scoop'), ...save }), ...options }); game.tick('calmBox', calm); return game; };
const yawOf = game => game.see().look.yaw, rover = { speed: 0, cargo: 0, power: 0, look: { ...DATA.looks.rover.start }, ...MIDDLE };
const IN_ROVER = { parts: Object.keys(VEHICLES.parts), vehicles: { rover }, last: 'rover', driving: 'rover' };
const bend = (game, degrees) => { const { x, y } = push(degrees, 50); game.pointer('pointermove', 150 + x * 1.2, 400 + y * 1.2, { id: 1 }); };
const stick = (game, degrees) => { game.pointer('pointerdown', 150, 400, { id: 1 }); bend(game, degrees); };
const turned = (game, seconds) => { const was = yawOf(game); game.run(seconds); return yawOf(game) - was; };
const grab = game => { game.pointer('pointerdown', 400, 300, { mouse: true }); game.pointer('pointerup', 400, 300, { mouse: true }); };

test('in the game: holding the stick any way for 10 seconds on a phone is steady, on foot and in the rover', () => {
  for (const save of [{}, IN_ROVER]) for (const [name, degrees] of Object.entries(WAYS)) {
    const game = empty({ save, touch: true }), { pitch } = game.see().look; stick(game, degrees); game.run(4);
    const turns = Array.from({ length: 120 }, () => turned(game, 0.05)), way = Math.sign(Math.round(Math.sin(degrees * RAD) * 100));
    assert.ok(Math.max(...turns) - Math.min(...turns) < 0.01, `${name}: ${Math.min(...turns)} to ${Math.max(...turns)}`);
    assert.equal(Math.sign(turns[0]) + 0, way, name);
    assert.equal(game.see().look.pitch, pitch, 'up and down are left alone');
  }
});

test('in the game: on a PC, A and D turn the camera, and W and S do not', () => {
  const after = (...keys) => { const game = empty(); for (const key of keys) game.key(key, true); return turned(game, 3); };
  assert.ok(after('d') > 1 && after('a') < -1);
  assert.deepEqual([after('w'), after('s')], [0, 0]);
  assert.ok(after('w', 'd') > 0.3 && after('w', 'd') < after('d') * 0.6);
});

test('in the game: it is off in first person, in menus, in build mode and when switched off', () => {
  const still = (prepare, save = {}) => { const game = empty({ save }); prepare(game); game.key('d', true); return turned(game, 3); };
  assert.equal(still(() => {}, { zoom: 0 }), 0);
  assert.equal(still(game => game.click('shopBtn')), 0);
  assert.equal(still(game => { game.key('b', true); assert.equal(game.has('body', 'building'), true); }), 0);
  assert.equal(still(game => game.tick('followBox', false)), 0);
  assert.ok(still(() => {}, { ...IN_ROVER, zoom: 0 }) > 1, 'the rover has no first person');
});

test('in the game: dragging takes over, a resting finger does not, and nor does holding Sweep', () => {
  const walking = () => { const game = empty({ touch: true }); stick(game, 90); game.run(3); return game; };
  const game = walking(); game.pointer('pointerdown', 500, 300, { id: 2 });
  assert.ok(turned(game, 2) > 1, 'resting');
  game.pointer('pointermove', 540, 300, { id: 2 });
  assert.equal(turned(game, 1.4), 0, 'dragged');
  assert.ok(turned(game, 3) > 1, 'and it comes back, with the finger still down');
  const sweeping = walking(); sweeping.pointer('pointerdown', 700, 500, { id: 2, on: 'collectBtn' }); sweeping.run(1);
  const slow = turned(sweeping, 2), { turnDegrees, sweep } = F; near(slow, 2 * turnDegrees * sweep.touch * RAD, 0.02);
  const pc = empty(); grab(pc); pc.key('d', true); pc.run(3); pc.mouse(3, 0); assert.ok(turned(pc, 0.5) > 0.3, 'a tiny bump');
  pc.mouse(60, 0); assert.equal(turned(pc, 1.4), 0);
  pc.run(3); pc.key(' ', true); pc.run(0.5); assert.equal(turned(pc, 2), 0, 'sweeping with a mouse');
});

test('in the game: the Home arrow and H swing the camera to face it, and then pushing forward walks there', () => {
  for (const [save, who] of [[{}, 'phone'], [{}, 'PC'], [IN_ROVER, 'PC'], [{ zoom: 0 }, 'PC']]) {
    const game = empty({ save, touch: who === 'phone' }), { pitch } = game.see().look; game.run(0.1); game.see(); grab(game);
    game.mouse(200, 0); game.run(0.05);
    const away = () => distanceBetween(DATA, game.see().game.player.at, BASE_FRAME.at), from = away();
    if (who === 'phone') game.act('home'); else game.key('h', true);
    game.run(0.6);
    assert.ok(Math.abs(parseFloat(game.style('homeArrow').transform.slice(7))) < 0.002, 'the arrow points up');
    near(game.see().look.pitch, pitch);
    game.key('w', true); game.run(2); const gone = from - away(), { game: now } = game.see();
    assert.ok(gone > 250 || from - gone < RUSTY.base.squishRadius, `${gone} closer, in region ${now.region}`);
  }
});

test('in the game: dragging stops the swing, and H does nothing in a menu', () => {
  const game = empty(); grab(game); game.key('h', true); game.run(0.15); game.mouse(60, 0);
  assert.equal(turned(game, 1), 0);
  const menu = empty(); menu.click('shopBtn'); menu.key('h', true); assert.equal(turned(menu, 1), 0);
  menu.click('closeShop'); assert.equal(turned(menu, 1), 0, 'not later either');
});

test('in the game: H and W walk back from Tire Swamp to the base, without touching the camera', () => {
  const pad = frameTowards(DATA, BASE_FRAME, RUSTY.regions[1].pad), ahead = frameTowards(DATA, BASE_FRAME, { away: 24, bearing: 120 });
  const game = empty({ save: { ...savedPlace(ahead.at), wheels: top('wheels') } }); game.run(0.1);
  const at = () => game.see().game.player.at, away = distanceBetween(DATA, at(), BASE_FRAME.at);
  assert.equal(game.see().game.region, 1); assert.ok(distanceBetween(DATA, at(), pad.at) < 400);
  game.key('h', true); game.run(0.7); game.key('w', true); game.run(away / 210 + 2);
  const { look, game: { player } } = game.see();
  near(Math.cos(player.a - look.yaw), 1, 0.01);
  assert.ok(distanceBetween(DATA, at(), BASE_FRAME.at) < away * 0.45, 'most of the way, also around rocks');
});

test('in the game: turning by itself all the way around the planet, up stays up and the picture never flips', () => {
  const game = empty({ save: { ...IN_ROVER, vehicles: { rover: { ...rover, speed: 19 } } }, touch: true }); stick(game, 0); game.run(1);
  let farthest = 0, was = null;
  for (let i = 0; i < 800; i++) {
    if (i % 200 === 150) bend(game, i % 400 < 200 ? 40 : -40); if (i % 200 === 170) bend(game, 0); // now and then a bend
    game.run(0.05);
    const { view, game: { player } } = game.see(), m = view.camera.matrixWorld.elements, { at } = player, shows = [m[8], m[9], m[10]];
    assert.ok(m[4] * at[0] + m[5] * at[1] + m[6] * at[2] > 0.3, 'its top points up');
    assert.ok(Math.abs(m[0] * at[0] + m[1] * at[1] + m[2] * at[2]) < 0.02, 'level');
    if (was) assert.ok(shows.reduce((sum, n, k) => sum + n * was[k], 0) > 0.97, 'no flip');
    was = shows; farthest = Math.max(farthest, distanceBetween(DATA, at, readPlace(MIDDLE)));
  }
  assert.ok(farthest > 2.3 * RUSTY.radius, `it came to the far side: ${farthest / RUSTY.radius}`);
});

test('settings: following and its speed are kept on this device, not in the save', () => {
  const game = empty(); game.click('settingsBtn');
  assert.deepEqual([game.storedFeel().follow, game.storedFeel().followSpeed], [true, 1]);
  game.change('followSlider', { value: '150' }); assert.deepEqual([game.text('followText'), game.storedFeel().followSpeed], ['150%', 1.5]);
  game.tick('followBox', false); assert.equal(game.isDisabled('followSlider'), true); assert.equal(game.storedFeel().follow, false);
  assert.ok(!JSON.stringify(game.save()).includes('follow'));
});
