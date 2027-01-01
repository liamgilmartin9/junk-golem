// Tests the third-person camera's math directly: zoom, orbit, staying clear of junk and walls, and pinching.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clearShare, isPinch, limitZoom, moveCamera, newCamera, orbitCamera, pinchZoom, zoomDistance } from '../src/logic/camera.js';
import { freeze } from './helpers/freeze.js';
import { DATA, JUNK, RUSTY, VIEW } from './helpers/data.js';

freeze(DATA);
const C = VIEW.camera, { eyeHeight, junkHeight } = VIEW;
const GOLEM = freeze({ x: 1000, y: 400, a: 0 }), EAST = freeze({ yaw: 0, pitch: VIEW.startPitch });
const near = (a, b, room = 1e-9) => assert.ok(Math.abs(a - b) <= room, `${a} is not ${b}`);
const piece = (type, ahead, right = 0) => ({ type, x: GOLEM.x + ahead, y: GOLEM.y + right, r: JUNK.types[type].radius, alive: 1 });
const box = (x0, x1, y0, y1, z0, z1) => ({ x0, x1, y0, y1, z0, z1 });
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const HEAD = { x: GOLEM.x, y: eyeHeight, z: GOLEM.y };

/** Lets the camera run for some seconds. Returns the last one; `each` sees every frame. */
function run(seconds, changes = {}, camera, each = () => {}) {
  const scene = { golem: GOLEM, look: EAST, zoom: C.defaultZoom, round: [], boxes: [], ...changes };
  camera ??= newCamera(DATA, scene);
  for (let i = 0; i < seconds * 60; i++) { const next = moveCamera(DATA, camera, scene, 1 / 60); each(next, camera); camera = next; scene.look = { ...scene.look, pitch: camera.lookPitch }; }
  return camera;
}

test('camera rule: zoom 0 is first person, and the rest goes evenly from close to far', () => {
  assert.equal(zoomDistance(DATA, 0), 0);
  near(zoomDistance(DATA, 100), C.maxDistance);
  assert.ok(zoomDistance(DATA, 1) >= C.minDistance && zoomDistance(DATA, 1) < C.minDistance * 1.1);
  near(zoomDistance(DATA, 60) / zoomDistance(DATA, 50), zoomDistance(DATA, 30) / zoomDistance(DATA, 20));
  assert.deepEqual([limitZoom(-3), limitZoom(40.5), limitZoom(101), limitZoom(undefined)], [0, 40.5, 100, 0]);
});

test('camera rule: spreading two fingers zooms in, and the picture follows the fingers', () => {
  assert.ok(pinchZoom(DATA, 2) < 0 && pinchZoom(DATA, 0.5) > 0);
  near(pinchZoom(DATA, 2), -pinchZoom(DATA, 0.5));
  near(zoomDistance(DATA, 60 + pinchZoom(DATA, 2)), zoomDistance(DATA, 60) / 2 ** C.pinchZoom);
  assert.equal(pinchZoom(DATA, 0), 0, 'fingers on one spot');
});

test('camera rule: two fingers moving apart or together are a pinch, walking while looking is not', () => {
  const f = (ox, oy, x, y) => ({ ox, oy, x, y }), still = f(100, 400, 100, 400);
  assert.equal(isPinch(f(150, 400, 130, 400), f(250, 400, 270, 400)), true, 'apart');
  assert.equal(isPinch(f(100, 300, 115, 320), f(300, 600, 285, 580)), true, 'together');
  assert.equal(isPinch(f(100, 600, 100, 560), f(300, 600, 340, 600)), false, 'walk forward, look right');
  assert.equal(isPinch(f(100, 600, 130, 600), f(300, 600, 330, 600)), false, 'both to the right');
  assert.equal(isPinch(still, f(300, 400, 380, 400)), false, 'only one moves');
});

test('camera rule: fully zoomed in, the camera is at the golem\'s eyes and looks where the player looks', () => {
  const look = { yaw: 1, pitch: 0.7 }, { at, yaw, pitch } = orbitCamera(DATA, GOLEM, look, 0);
  assert.deepEqual(at, HEAD);
  assert.deepEqual([yaw, pitch], [1, 0.7]);
});

test('camera rule: zoomed out, it is behind and above the golem, whichever way it looks', () => {
  for (const yaw of [0, 1, Math.PI, -2]) {
    const { at, pitch } = orbitCamera(DATA, GOLEM, { yaw, pitch: VIEW.startPitch }, 200);
    assert.ok((at.x - GOLEM.x) * Math.cos(yaw) + (at.z - GOLEM.y) * Math.sin(yaw) < -150, 'behind');
    assert.ok(at.y > eyeHeight + 40, 'above');
    assert.ok(pitch < VIEW.startPitch, 'looks down a little more');
  }
  const down = orbitCamera(DATA, GOLEM, { yaw: 0, pitch: -VIEW.maxPitchDegrees * Math.PI / 180 }, C.maxDistance);
  near(down.pitch, -C.steepestDegrees * Math.PI / 180);
});

test('camera rule: the farthest zoom shows a whole zone, on a phone and a PC', () => {
  const middle = { x: RUSTY.zoneWidth * 1.5, y: RUSTY.height / 2 };
  const { at, pitch } = orbitCamera(DATA, middle, EAST, C.maxDistance);
  for (const [aspect, fov] of [[390 / 844, 98], [1280 / 720, VIEW.upDownView]]) for (const x of [RUSTY.zoneWidth, 2 * RUSTY.zoneWidth]) for (const z of [0, RUSTY.height]) {
    const dx = x - at.x, dy = -at.y, tall = Math.tan(fov * Math.PI / 360);
    const depth = dx * Math.cos(pitch) + dy * Math.sin(pitch), up = dy * Math.cos(pitch) - dx * Math.sin(pitch);
    assert.ok(Math.abs(up / depth) < tall && Math.abs((z - at.z) / depth) < tall * aspect, `corner ${x},${z} at ${aspect}`);
  }
});

test('camera rule: big junk, walls and the ground are in the way; low, cleared or distant junk is not', () => {
  const at = { x: HEAD.x - 200, y: HEAD.y + 40, z: HEAD.z };
  const share = (round, boxes = [], to = at) => clearShare(DATA, HEAD, to, round, boxes);
  assert.equal(share([]), 1);
  const r = JUNK.types.chunk.radius + C.padding;
  near(share([piece('chunk', -100)]), (100 - r) / 200);
  near(share([piece('chunk', -150), piece('chunk', -100)]), (100 - r) / 200, 1e-9);
  assert.equal(share([{ ...piece('chunk', -100), alive: 0 }]), 1, 'cleared');
  assert.equal(share([piece('chunk', 100)]), 1, 'ahead of the golem');
  assert.equal(share([piece('chunk', -100, r + 1)]), 1, 'beside');
  assert.equal(share([piece('chunk', -200 - r - 1)]), 1, 'behind the camera');
  assert.ok(junkHeight.can + C.padding < eyeHeight);
  assert.equal(share([piece('can', -100)]), 1, 'seen over the top');
  assert.ok(share([piece('can', -40)], [], { ...at, y: HEAD.y - 28 }) < 1, 'low, but so is the camera');
  near(share([{ x: HEAD.x - 100, y: HEAD.z, r: 10, height: 90 }]), (90 - C.padding) / 200);
  near(share([], [box(800, 900, 0, 200, 0, 900)]), (100 - C.padding) / 200);
  assert.equal(share([], [box(800, 900, 0, 30, 0, 900)]), 1, 'a low wall');
  assert.equal(share([], [box(800, 900, 90, 120, 0, 900)]), 1, 'a roof above');
  assert.ok(share([], [], { ...at, y: -30 }) < 0.5, 'the ground');
});

test('camera rule: with junk or a wall behind the golem, the camera comes in and keeps the golem in view', () => {
  for (const zoom of [5, C.defaultZoom, 70, 100]) for (const [round, boxes] of [[[piece('chunk', -110)], []], [[piece('chunk', -60)], []], [[piece('car', -48)], []], [[], [box(800, 980, -10, 43, 0, 900)]]]) {
    const cam = run(3, { zoom, round, boxes }), name = `zoom ${zoom}, ${JSON.stringify(round[0] ?? boxes[0])}`;
    assert.ok(clearShare(DATA, HEAD, cam.at, round, boxes) > 0.99, `golem hidden at ${name}`);
    assert.ok(gap(cam.at, HEAD) > C.fadeBodyFrom, `too close at ${name}: ${gap(cam.at, HEAD)}`);
  }
  const pulled = run(3, { round: [piece('chunk', -140)] });
  assert.ok(gap(pulled.at, HEAD) < gap(run(3).at, HEAD) - 20, 'comes in');
  near(gap(run(4, {}, pulled).at, HEAD), gap(run(3).at, HEAD), 1); // and goes back out
});

test('camera rule: looking over high junk starts and ends gently, without a jerk', () => {
  let most = 0;
  const watch = (now, before) => { most = Math.max(most, Math.abs(now.pitch - before.pitch) * 180 / Math.PI); };
  const round = [piece('chunk', -60)], over = run(3, { round }, run(1), watch);
  assert.ok(over.pitch < run(1).pitch - 0.3, 'it does look over it');
  run(4, {}, over, watch);
  assert.ok(most > 0 && most < 5, `turned ${most} degrees in one picture`);
});

test('camera rule: with high junk suddenly right behind it, the golem is not faded out for long', () => {
  for (const zoom of [10, C.defaultZoom, 70]) {
    let gone = 0;
    run(3, { zoom, round: [piece('chunk', -60)] }, run(1, { zoom }), now => { if (gap(now.at, HEAD) < C.hideBodyUnder) gone++; });
    assert.ok(gone < 20, `gone for ${gone} of 60 pictures a second at zoom ${zoom}`);
  }
});

test('camera rule: zooming is smooth, never overshoots, and ends where asked', () => {
  const start = run(1, { zoom: 20 });
  let steps = [];
  const end = run(2, { zoom: 80 }, start, (now, before) => steps.push(now.distance - before.distance));
  assert.ok(steps.every(s => s >= 0) && Math.max(...steps) < 0.2 * (zoomDistance(DATA, 80) - zoomDistance(DATA, 20)));
  near(end.distance, zoomDistance(DATA, 80));
  steps = [];
  const inside = run(2, { zoom: 0 }, end, now => steps.push(now.distance));
  assert.equal(inside.distance, 0);
  assert.deepEqual(inside.at, HEAD);
  assert.ok(steps.filter(d => d > 0).length > 20, 'not a sudden jump');
});

test('camera rule: following is smooth at any frame rate, and stuck to the golem in first person', () => {
  const walk = (zoom, fps) => {
    const at = x => ({ golem: { ...GOLEM, x }, look: EAST, zoom, round: [], boxes: [] });
    let camera = newCamera(DATA, at(1000));
    for (let i = 1; i <= fps; i++) camera = moveCamera(DATA, camera, at(1000 + 300 * i / fps), 1 / fps);
    return camera.at.x;
  };
  near(walk(0, 60), 1300);
  const calm = orbitCamera(DATA, { x: 1300, y: 400 }, EAST, zoomDistance(DATA, 50)).at.x;
  assert.ok(walk(50, 60) < calm - 5 && walk(50, 60) > calm - 40, 'a little behind');
  near(walk(50, 30), walk(50, 120), 6);
});

test('camera rule: looking far up is for first person only, and the camera stays above the ground', () => {
  const up = { yaw: 0, pitch: 1.2 };
  near(run(2, { zoom: 0, look: up }).pitch, 1.2);
  for (const zoom of [1, 35, 100]) {
    const cam = run(3, { zoom, look: up });
    near(cam.lookPitch, C.lookUpDegrees * Math.PI / 180, 1e-3);
    assert.ok(cam.at.y >= C.padding - 1e-6, `${cam.at.y}`);
  }
});
