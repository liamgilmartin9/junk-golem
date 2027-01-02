// Tests the rules of the camera that turns by itself directly (src/logic/camera-follow.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handMoved, newFollow, pushAside, startSwing, stepFollow } from '../src/logic/camera-follow.js';
import { freeze } from './helpers/freeze.js';
import { DATA, VIEW, VEHICLES } from './helpers/data.js';

freeze(DATA);
const F = VIEW.follow, RAD = Math.PI / 180, FRAME = 1 / 60;
/** The stick pushed this many degrees to the right of straight ahead. */
const push = (degrees, far = 1) => ({ x: Math.sin(degrees * RAD) * far, y: -Math.cos(degrees * RAD) * far });
const WAYS = { ahead: 0, 'ahead right': 45, right: 90, 'back right': 135, back: 180, 'back left': -135, left: -90, 'ahead left': -45 };
const READY = freeze({ ...newFollow(), strength: 1 });
const near = (a, b, room = 1e-9) => assert.ok(Math.abs(a - b) <= room, `${a} is not ${b}`);
/** Lets it follow for some seconds. Returns {follow, yaw, rates: how fast it turned in every frame, in degrees a second}. */
function run(seconds, { follow = READY, yaw = 0, dt = FRAME, each = () => ({}), ...input } = {}) {
  const rates = [];
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    const next = stepFollow(DATA, follow, { yaw, move: push(0), dt, on: true, speed: 1, ...input, ...each(i * dt) });
    rates.push((next.yaw - yaw) / dt / RAD); ({ follow, yaw } = next);
  }
  return { follow, yaw, rates };
}

test('follow rule: straight ahead and straight back do not turn, diagonals a little, and sideways the most', () => {
  const side = degrees => pushAside(F, push(degrees));
  assert.deepEqual([side(0), side(180), side(-180)].map(Math.abs), [0, 0, 0]);
  near(side(90), 1); near(side(-90), -1);
  for (const degrees of [45, 135]) { assert.ok(side(degrees) > 0.05 && side(degrees) < 0.5, `${side(degrees)}`); near(side(-degrees), -side(degrees)); }
  for (let d = -180; d < 180; d++) assert.ok(Math.abs(side(d + 1) - side(d)) < 0.06, `no jump at ${d}`);
});

test('follow rule: a wobbly thumb near straight ahead, straight back, or the middle of the stick does not turn', () => {
  for (const d of [-8, 8, 172, -172, 160]) assert.equal(Math.abs(pushAside(F, push(d))), 0, `${d}`);
  assert.equal(pushAside(F, push(90, F.deadZone - 0.01)), 0);
  const { yaw } = run(5, { each: t => ({ move: push(180 + 15 * Math.sin(t * 20)) }) });
  assert.equal(yaw, 0);
  const light = pushAside(F, push(90, 0.5)); assert.ok(light > 0 && light < 0.6, 'a light push turns gently');
});

test('follow rule: holding any way for 10 seconds is steady', () => {
  for (const [name, degrees] of Object.entries(WAYS)) for (const vehicle of [null, 0.5, 1]) {
    const { rates } = run(10, { move: push(degrees), vehicle }), settled = rates.slice(240);
    assert.ok(Math.max(...settled) - Math.min(...settled) < 0.05, `${name}: steady`);
    rates.forEach((rate, i) => { if (i) assert.ok(Math.abs(rate - rates[i - 1]) < 10, `${name}: no jerk`); });
    const way = Math.sign(Math.round(Math.sin(degrees * RAD) * 100));
    assert.ok(rates.every(rate => rate * way >= 0), `${name}: only ever one way`);
    if (!way) assert.ok(rates.every(rate => rate === 0), `${name}: keeps still`); else assert.ok(Math.abs(settled[0]) > 3, `${name}: turns`);
  }
});

test('follow rule: it starts gently, never turns faster than the limit, and is the same at any frame rate', () => {
  const { rates } = run(3, { move: push(90) });
  assert.ok(rates[0] < 12); near(rates.at(-1), F.turnDegrees, 0.1);
  const fastest = run(6, { move: push(90), speed: 99, vehicle: 1 }).rates.at(-1);
  near(fastest, F.mostDegrees, 0.1);
  near(run(3, { move: push(90), dt: 1 / 20 }).yaw, run(3, { move: push(90), dt: 1 / 120 }).yaw, 0.12);
});

test('follow rule: letting go of the stick stops it, and standing still it does not drift', () => {
  const { follow, yaw } = run(3, { move: push(90) }), after = run(0.4, { follow, yaw, move: { x: 0, y: 0 } });
  assert.ok(after.yaw - yaw < 8 * RAD, 'it stops soon');
  const later = run(10, { ...after, move: { x: 0, y: 0 } });
  assert.equal(later.yaw, after.yaw);
});

test('follow rule: moving the camera by hand takes over at once, and it eases back in after the wait', () => {
  const going = run(3, { move: push(90) }).follow, held = handMoved(DATA, going, { dx: 30, dy: 0, mouse: false });
  const { rates } = run(F.resumeSeconds + 3, { follow: held, move: push(90) }), at = seconds => rates[Math.round(seconds / FRAME)];
  assert.ok(rates.slice(0, Math.floor((F.resumeSeconds - 0.05) / FRAME)).every(rate => rate === 0), 'not at all while the player has it');
  assert.ok(at(F.resumeSeconds + 0.1) < F.turnDegrees * 0.2, 'gently');
  near(at(F.resumeSeconds + 2.9), F.turnDegrees, 1);
});

test('follow rule: a resting finger and tiny bumps of the mouse do not count, slow steady dragging does', () => {
  const taps = (mouse, size, each = 1) => { let follow = READY; for (let i = 0; i < 120; i++) { follow = handMoved(DATA, follow, { dx: i % 2 ? size : -size, dy: 0, mouse }); for (let k = 0; k < each; k++) follow = stepFollow(DATA, follow, { yaw: 0, move: push(0), dt: FRAME, on: true, speed: 1 }).follow; } return follow.wait; };
  assert.equal(taps(false, 2), 0, 'a trembling finger'); assert.equal(taps(true, 5), 0, 'a bumped desk');
  assert.equal(handMoved(DATA, READY, { dx: 0, dy: 0, mouse: false }).wait, 0);
  for (const mouse of [false, true]) {
    let follow = READY;
    for (let i = 0; i < 60; i++) follow = stepFollow(DATA, handMoved(DATA, follow, { dx: 1.5, dy: 0, mouse }), { yaw: 0, move: push(0), dt: FRAME, on: true, speed: 1 }).follow;
    assert.ok(follow.wait > 1, 'a slow drag');
    assert.ok(handMoved(DATA, READY, { dx: 0, dy: 40, mouse }).wait > 0, 'up and down too');
  }
});

test('follow rule: while sweeping it turns much slower on a phone, not at all with a mouse, and eases back in', () => {
  const rate = sweep => run(4, { move: push(90), sweep }).rates.at(-1);
  near(rate('touch'), F.turnDegrees * F.sweep.touch, 0.1); assert.ok(F.sweep.touch <= 0.35);
  assert.ok(run(4, { move: push(90), sweep: 'mouse' }).rates.every(one => one === 0));
  const { follow } = run(2, { move: push(90), sweep: 'mouse' }), { rates } = run(3, { follow, move: push(90) });
  assert.ok(rates[5] < F.turnDegrees * 0.2); near(rates.at(-1), F.turnDegrees, 1);
});

test('follow rule: off means still, and turning it on again eases in', () => {
  const { follow, yaw } = run(2, { move: push(90), on: false });
  assert.equal(yaw, 0);
  assert.ok(run(1, { follow, move: push(90) }).rates[5] < F.turnDegrees * 0.2);
});

test('follow rule: the slider and reduced motion change how fast it turns', () => {
  const rate = more => run(4, { move: push(90), ...more }).rates.at(-1);
  near(rate({ speed: 0.5 }), F.turnDegrees / 2, 0.1);
  near(rate({ calm: true }), F.turnDegrees * F.calmShare, 0.1); assert.ok(F.calmShare < 1);
});

test('follow rule: a vehicle uses its own numbers: it swings wider at first, and turns faster at high speed', () => {
  const V = VEHICLES.camera.follow, rates = vehicle => run(6, { move: push(90), vehicle }).rates;
  near(rates(1).at(-1), V.fastTurnDegrees, 0.5); near(rates(0).at(-1), V.turnDegrees, 0.5);
  assert.ok(V.fastTurnDegrees > V.turnDegrees);
  const after = (list, share) => list.findIndex(rate => rate > list.at(-1) * share) * FRAME;
  assert.ok(after(rates(1), 0.8) > after(rates(null), 0.8) * 1.4, 'looser');
});

test('home rule: the swing ends facing home in about half a second, the short way, without a jump', () => {
  for (const way of [2.5, -2.5, Math.PI, 0.3]) {
    let follow = startSwing(READY), yaw = 0, last = 0, seconds = 0;
    while (follow.swing !== null && seconds < 3) { ({ follow, yaw } = stepFollow(DATA, follow, { yaw, move: push(0), dt: FRAME, on: true, speed: 1, home: way - yaw })); assert.ok(Math.abs(yaw - last) < 0.2, 'smooth'); last = yaw; seconds += FRAME; }
    near(yaw, way); near(seconds, 0.5, 0.15);
  }
  const calm = stepFollow(DATA, startSwing(READY), { yaw: 0, move: push(0), dt: FRAME, on: true, speed: 1, home: 2, calm: true });
  assert.deepEqual([calm.yaw, calm.follow.swing], [2, null], 'at once with reduced motion');
});

test('home rule: dragging the camera cancels the swing, a tiny bump does not, and it works with following off', () => {
  assert.equal(handMoved(DATA, startSwing(READY), { dx: 40, dy: 0, mouse: true }).swing, null);
  assert.notEqual(handMoved(DATA, startSwing(READY), { dx: 2, dy: 0, mouse: true }).swing, null);
  const { follow, yaw } = run(1, { follow: startSwing(handMoved(DATA, READY, { dx: 40, dy: 0, mouse: true })), on: false, each: () => ({}), home: 0 });
  assert.deepEqual([follow.swing, yaw], [null, 0]);
});
