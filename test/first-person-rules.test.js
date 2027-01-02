// Tests the first-person rule files directly: looking, moving where you look, and aiming.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aimedJunk, collectAimed, whyNot } from '../src/logic/aiming.js';
import { loadSave, newGame } from '../src/logic/game.js';
import { moveWhereLooking, nearBase, turnLook, turnToHome } from '../src/logic/looking.js';
import { BASE_FRAME, frameTowards, placeFrom } from '../src/logic/planet.js';
import { freeze } from './helpers/freeze.js';
import { DATA, JUNK, VIEW } from './helpers/data.js';

const { aimForgiveness, aimReach, eyeHeight, junkHeight } = VIEW;
const { base } = DATA.rusty;
/* The player's frame, on the side of the planet. */
const AT = frameTowards(DATA, BASE_FRAME, { away: 70, bearing: 130 });
/** A piece of junk this far ahead (east) of the player and this far to its right. */
const piece = (type, ahead, right = 0) => ({ type, region: 1, at: placeFrom(DATA, AT, ahead, right), r: JUNK.types[type].radius, rot: 0, alive: 1 });
function game(junk, { frame = AT, ...save } = {}) {
  const g = loadSave(DATA, newGame(DATA, junk), save);
  return freeze({ ...g, player: { ...g.player, ...frame } });
}
/** Looking east, straight at a point this far ahead and this high. */
const lookAt = (ahead, height, yaw = 0) => ({ yaw, pitch: Math.atan2(height - eyeHeight, ahead) });
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

test('rule: looking turns right and up, and stops before straight up or down', () => {
  assert.deepEqual(turnLook(DATA, { yaw: 1, pitch: 0 }, 0.5, 0.25), { yaw: 1.5, pitch: 0.25 });
  const most = VIEW.maxPitchDegrees * Math.PI / 180;
  assert.ok(most < Math.PI / 2);
  near(turnLook(DATA, { yaw: 0, pitch: 0 }, 0, 9).pitch, most);
  near(turnLook(DATA, { yaw: 0, pitch: 0 }, 0, -9).pitch, -most);
});

test('rule: forward goes where the player looks, and right goes to its right', () => {
  const check = (move, yaw, x, y) => { const m = moveWhereLooking(move, yaw); near(m.x, x); near(m.y, y); };
  const forward = { x: 0, y: -1 }, right = { x: 1, y: 0 };
  check(forward, 0, 1, 0); // east
  check(right, 0, 0, 1); // south, which is down on the map
  check(forward, Math.PI / 2, 0, 1); // after turning right
  check(right, Math.PI / 2, -1, 0);
  const slow = moveWhereLooking({ x: 0.3, y: -0.4 }, 1.234);
  near(Math.hypot(slow.x, slow.y), 0.5);
});

test('rule: the arrow points home only with junk in the Belly and away from the pad', () => {
  const beside = d => ({ ...BASE_FRAME, at: placeFrom(DATA, BASE_FRAME, 0, d) }); // to the right of the base, so home is to the left
  const at = { frame: beside(500), cargo: 5, slots: 5 };
  near(Math.abs(turnToHome(DATA, game([], at), Math.PI / 2)), Math.PI); // behind
  near(turnToHome(DATA, game([], at), -Math.PI / 2), 0); // ahead
  near(turnToHome(DATA, game([], at), Math.PI), Math.PI / 2); // to the right
  near(turnToHome(DATA, game([], at), Math.PI + 8 * Math.PI), Math.PI / 2); // after many turns
  assert.equal(turnToHome(DATA, game([], { ...at, cargo: 0, slots: 0 }), 0), null);
  assert.equal(turnToHome(DATA, game([], { ...at, frame: beside(base.squishRadius - 1) }), 0), null);
});

test('rule: the base can be used from close by', () => {
  assert.equal(nearBase(DATA, game([], { frame: { ...BASE_FRAME, at: placeFrom(DATA, BASE_FRAME, VIEW.interactRadius - 1, 0) } })), true);
  assert.equal(nearBase(DATA, game([], { frame: { ...BASE_FRAME, at: placeFrom(DATA, BASE_FRAME, VIEW.interactRadius + 1, 0) } })), false);
  assert.ok(VIEW.interactRadius > base.squishRadius, 'all of the pad counts');
});

test('rule: the crosshair finds junk in reach, and nothing behind, beside, above or too far', () => {
  const can = junkHeight.can / 2, r = JUNK.types.can.radius;
  const g = game([piece('can', 50)]);
  assert.equal(aimedJunk(DATA, g, lookAt(50, can)), 0);
  assert.equal(aimedJunk(DATA, g, lookAt(50, can, Math.PI)), null, 'behind');
  assert.equal(aimedJunk(DATA, g, lookAt(50, can, 0.6)), null, 'beside');
  assert.equal(aimedJunk(DATA, g, lookAt(50, 80)), null, 'over it');
  assert.equal(aimedJunk(DATA, g, { yaw: 0, pitch: -1.2 }), null, 'at the ground before it');
  assert.equal(aimedJunk(DATA, game([piece('can', r + aimReach - 1)]), lookAt(r + aimReach, can)), 0);
  assert.equal(aimedJunk(DATA, game([piece('can', r + aimReach + 1)]), lookAt(r + aimReach, can)), null, 'too far');
  assert.equal(aimedJunk(DATA, game([{ ...piece('can', 50), alive: 0 }]), lookAt(50, can)), null, 'already gone');
});

test('rule: aiming forgives a little, but prefers what is right under the crosshair', () => {
  const r = JUNK.types.can.radius, look = lookAt(50, junkHeight.can / 2);
  assert.equal(aimedJunk(DATA, game([piece('can', 50, r + aimForgiveness - 1)]), look), 0);
  assert.equal(aimedJunk(DATA, game([piece('can', 50, r + aimForgiveness + 1)]), look), null);
  assert.equal(aimedJunk(DATA, game([piece('can', 40, r + 4), piece('can', 60)]), look), 1, 'the one it points at, although farther');
  assert.equal(aimedJunk(DATA, game([piece('box', 65), piece('box', 38)]), lookAt(38, 20)), 1, 'the nearer of two in line');
});

test('rule: collecting by aiming follows the Scoop and Belly rules', () => {
  const car = JUNK.types.car, look = lookAt(60, 25), top = DATA.upgrades.belly.capacity.length - 1;
  const g = game([piece('car', 60), piece('can', 900)], { scoop: car.tier, belly: top });
  const got = collectAimed(DATA, g, look);
  assert.deepEqual(got.events, [{ type: 'collected', at: placeFrom(DATA, AT, 60, 0), value: car.value, kind: 'car' }, { type: 'patchCleared', patch: got.game.junk[0].patch, region: 1, at: g.patches[g.junk[0].patch].at, percent: 50 }]);
  assert.deepEqual([got.game.save.cargo, got.game.save.slots, got.game.junk[0].alive, got.game.junk[1].alive], [car.value, car.space, 0, 1]);

  const small = game([piece('car', 60)], { scoop: car.tier - 1, belly: top });
  assert.deepEqual(collectAimed(DATA, small, look), { game: small, events: [{ type: 'scoopTooSmall', tier: car.tier }] });
  assert.equal(whyNot(DATA, small.save, 'car'), 'scoopTooSmall');

  const full = game([piece('car', 60)], { scoop: car.tier, belly: 5, cargo: 9, slots: DATA.upgrades.belly.capacity[5] - car.space + 1, crunched: [9, 9, 9] });
  assert.deepEqual(collectAimed(DATA, full, look), { game: full, events: [{ type: 'bellyFull' }] });
  assert.equal(whyNot(DATA, full.save, 'can'), null, 'a can still fits');

  assert.deepEqual(collectAimed(DATA, g, lookAt(60, 25, Math.PI)), { game: g, events: [] });
});

test('rule: aiming at the last piece finishes the planet too', () => {
  const { events, game: done } = collectAimed(DATA, { ...game([piece('can', 50)]), cleared: [1, 0, 1, 1, 1] }, lookAt(50, 8));
  assert.deepEqual(events.map(e => e.type), ['collected', 'regionCleaned', 'planetCleaned']);
  assert.equal(done.save.done, 1);
});

test('every junk type has a height for the 3D view, and touch and mouse can look', () => {
  for (const type in JUNK.types) assert.ok(junkHeight[type] > 0, type);
  assert.deepEqual(Object.keys(junkHeight).sort(), Object.keys(JUNK.types).sort());
  assert.ok(VIEW.mouseRadiansPerPixel > 0 && VIEW.touchRadiansPerPixel > 0);
  assert.ok(junkHeight.can < eyeHeight && junkHeight.chunk > 2 * eyeHeight, 'cans are small and the Big Heap towers overhead');
});
