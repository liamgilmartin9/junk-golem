// Plays the built game in 3D, with a pretend graphics card (see helpers/load-game.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadGame, makeSave, LAYOUT, MIDDLE } from './helpers/load-game.js';
import { updateSave } from '../src/logic/save-format.js';
import { BASE, DATA, JUNK, TOTAL_JUNK, UPGRADES, VIEW, top } from './helpers/data.js';

const SPEED = UPGRADES.wheels.speed[0];
const RAW = fs.readFileSync(new URL('./fixtures/junk-golem-v1-save.json', import.meta.url), 'utf8');
const ZOOM = VIEW.camera.defaultZoom;
const place = ({ px, py }) => ({ px, py });
const first = type => LAYOUT.findIndex(j => j.type === type);
const empty = options => loadGame({ save: makeSave({ left: [] }), ...options });

/** One piece of junk, ahead of a golem that looks at it from outside its walking reach. */
function facing(type, changes, options) {
  const i = first(type), { x, y } = LAYOUT[i], away = JUNK.types[type].radius + VIEW.aimReach - 10;
  return loadGame({ save: makeSave({ left: [i, TOTAL_JUNK - 1], px: Math.round(x - away), py: Math.round(y), ...changes }), ...options });
}
/** How many copies in the 3D scene are really showing (not shrunk to nothing). */
function showing(game, type) {
  const { mesh } = game.see().view.junk[type];
  return Array.from({ length: mesh.count }).filter((_, i) => Math.hypot(...mesh.instanceMatrix.array.slice(i * 16, i * 16 + 3)) > 0.5).length;
}

test('the game opens in 3D, and ?2d still shows the view from above', () => {
  const now = empty(), old = empty({ address: '?2d' });
  now.run(0.1); old.run(0.1);
  assert.equal(now.has('body', 'v3'), true);
  assert.ok(now.see().view.renderer.pictures > 0);
  assert.equal(old.has('body', 'v3'), false);
  assert.equal(old.see().view.renderer, undefined);
  assert.deepEqual(old.save(), now.save(), 'both use the same save');
});

test('without 3D graphics the view from above opens instead', () => {
  const game = empty({ graphicsWork: false });
  assert.match(game.text('toast'), /3D doesn't work/);
  game.key('d', true); game.run(1);
  assert.equal(game.save().px, MIDDLE.px + SPEED);
});

test('an old save opens in 3D with its progress and junk', () => {
  const real = updateSave(DATA, JSON.parse(RAW)), game = loadGame({ save: RAW });
  game.run(0.05);
  assert.deepEqual(game.save(), real);
  game.run(1); // the camera comes out from under the roof of the base
  const { camera, golem } = game.see().view;
  assert.ok(camera.position.x < real.px - 50 && camera.position.y > VIEW.eyeHeight, 'the camera is behind and above the golem');
  assert.equal(golem.visible, true);
  for (const type in JUNK.types) {
    assert.equal(showing(game, type), LAYOUT.filter((j, i) => j.type === type && real.alive[i] === '1').length, type);
  }
});

test('loading a save shows its junk, helpers and windmills in 3D', () => {
  const game = empty();
  game.run(0.05);
  assert.equal(showing(game, 'can'), 0);
  game.importText(JSON.stringify({ game: 'junk-golem', version: 1, save: makeSave({ helpers: 3, wind: 2 }) }));
  game.run(0.05);
  const { view } = game.see();
  assert.equal(showing(game, 'can'), LAYOUT.filter(j => j.type === 'can').length);
  assert.equal(view.helpers.count, 3);
  assert.equal(view.blades.count, 2);
});

test('PC: W A S D move where the golem looks, at the Wheels speed', () => {
  const walk = (key, turn = 0) => {
    const game = empty();
    game.pointer('pointerdown', 400, 300, { mouse: true }); game.pointer('pointerup', 400, 300, { mouse: true });
    for (let left = Math.round(turn / VIEW.mouseRadiansPerPixel); left > 0; left -= 100) game.mouse(Math.min(100, left), 0);
    game.key(key, true); game.run(1);
    const { px, py } = game.save();
    return [px - MIDDLE.px, py - MIDDLE.py];
  };
  assert.deepEqual(walk('w'), [SPEED, 0]);
  assert.deepEqual(walk('ArrowDown'), [-SPEED, 0]);
  assert.deepEqual(walk('d'), [0, SPEED]);
  assert.deepEqual(walk('a'), [0, -SPEED]);
  const [x, y] = walk('w', Math.PI / 2); // turned right, so forward is now down the map
  assert.ok(Math.abs(x) <= 1 && y === SPEED, `${x}, ${y}`);
});

test('PC: a click captures the mouse, moving it looks, and Esc frees it', () => {
  const game = empty();
  const before = game.see().look;
  game.mouse(50, 0);
  assert.deepEqual(game.see().look, before, 'not captured yet');
  game.pointer('pointerdown', 400, 300, { mouse: true });
  assert.equal(game.isCaptured(), true);
  game.mouse(50, -20);
  assert.ok(Math.abs(game.see().look.yaw - before.yaw - 50 * VIEW.mouseRadiansPerPixel) < 1e-9);
  assert.ok(game.see().look.pitch > before.pitch, 'mouse up looks up');
  game.key('w', true); game.escape();
  assert.equal(game.isCaptured(), false);
  game.run(1);
  assert.deepEqual(place(game.save()), MIDDLE, 'keys do not stay stuck');
});

test('PC: left click collects the junk in front of the golem', () => {
  const game = facing('can');
  game.run(0.1);
  assert.equal(game.has('aim', 'ok'), true);
  game.pointer('pointerdown', 400, 300, { mouse: true }); // captures
  game.pointer('pointerup', 400, 300, { mouse: true });
  game.run(0.1);
  assert.equal(game.text('belly').split('/')[0], '0', 'the click that captures the mouse does not collect');
  game.pointer('pointerdown', 400, 300, { mouse: true });
  game.pointer('pointerup', 400, 300, { mouse: true });
  game.run(0.1);
  assert.equal(game.save().alive[first('can')], '0');
  assert.equal(game.text('belly'), `1/${UPGRADES.belly.capacity[0]}`);
  assert.equal(showing(game, 'can'), 0);
});

test('PC: where the mouse cannot be captured, dragging looks and clicking collects', () => {
  const game = facing('can', {}, { captureWorks: false });
  game.pointer('pointerdown', 400, 300, { mouse: true }); game.pointer('pointerup', 400, 300, { mouse: true });
  game.pointer('pointerdown', 400, 300, { mouse: true });
  game.run(0.05);
  assert.equal(game.save().alive[first('can')], '0');
  const { yaw } = game.see().look;
  game.pointer('pointermove', 450, 300, { mouse: true });
  assert.ok(game.see().look.yaw > yaw);
});

test('PC: E opens and closes the Shop at the base, and nowhere else', () => {
  const game = empty({ save: makeSave({ left: [], px: BASE.x + 50, py: BASE.y }) });
  game.pointer('pointerdown', 400, 300, { mouse: true });
  game.run(0.05);
  assert.equal(game.has('useText', 'on'), true);
  game.key('e', true); game.run(0.05);
  assert.equal(game.isOpen('shop'), true);
  assert.equal(game.isCaptured(), false, 'the mouse is free for the Shop');
  game.key('w', true); game.run(0.5); game.key('w', false);
  assert.equal(game.save().px, BASE.x + 50, 'no walking while the Shop is open');
  game.click('closeShop'); game.clickAnywhere('closeShop');
  assert.equal(game.isCaptured(), true, 'closing it goes straight back to playing');
  game.key('e', true); game.run(0.05); game.key('e', true);
  assert.equal(game.isOpen('shop'), false);

  const away = empty();
  away.run(0.05); away.key('e', true);
  assert.equal(away.isOpen('shop'), false);
});

test('PC: Esc closes the menu on top', () => {
  const game = empty();
  game.click('shopBtn'); game.click('savesBtn');
  game.escape();
  assert.deepEqual([game.isOpen('saves'), game.isOpen('shop')], [false, true]);
  game.escape();
  assert.equal(game.isOpen('shop'), false);
});

test('phone: the left side moves, the right side looks, both at once', () => {
  const game = empty({ touch: true });
  game.pointer('pointerdown', 100, 400, { id: 1 });
  game.pointer('pointermove', 100, 100, { id: 1 }); // push forward
  game.run(1);
  assert.deepEqual(place(game.save()), { px: MIDDLE.px + SPEED, py: MIDDLE.py });
  const quarter = Math.PI / 2 / VIEW.touchRadiansPerPixel;
  game.pointer('pointerdown', 500, 300, { id: 2 });
  game.pointer('pointermove', 500 + quarter, 300, { id: 2 });
  assert.ok(Math.abs(game.see().look.yaw - Math.PI / 2) < 1e-9);
  game.run(1);
  assert.deepEqual(place(game.save()), { px: MIDDLE.px + SPEED, py: MIDDLE.py + SPEED }, 'still walking, now to the right');
  game.pointer('pointerup', 100, 100, { id: 1 });
  game.run(1);
  assert.deepEqual(place(game.save()), { px: MIDDLE.px + SPEED, py: MIDDLE.py + SPEED }, 'letting go stops');
});

test('phone: the Collect button collects what is in front of the golem, and holding keeps collecting', () => {
  const game = facing('can', {}, { touch: true });
  game.run(0.05);
  game.pointer('pointerdown', 700, 500, { on: 'collectBtn' });
  game.pointer('pointerup', 700, 500, { on: 'collectBtn' });
  game.run(0.05);
  assert.equal(game.save().alive[first('can')], '0', 'even a very short tap');

  const held = facing('can', { slots: UPGRADES.belly.capacity[0] }, { touch: true });
  held.pointer('pointerdown', 700, 500, { on: 'collectBtn' });
  held.run(0.05);
  assert.equal(held.save().alive[first('can')], '1', 'the Belly is full');
  assert.equal(held.text('aimText'), 'Belly full');
  held.see().game.save.slots = 0; // room again, with the thumb still down
  held.run(VIEW.collectEverySeconds + 0.1);
  assert.equal(held.save().alive[first('can')], '0');
});

test('junk that is too big says so, when aimed at and when walked into', () => {
  const game = facing('car');
  game.run(0.05);
  assert.equal(game.text('aimText'), 'Too big, upgrade Scoop');
  assert.equal(game.has('aim', 'no'), true);
  game.pointer('pointerdown', 700, 500, { on: 'collectBtn' });
  game.run(0.3);
  assert.equal(game.save().alive[first('car')], '1');
  assert.equal(facing('car', { scoop: JUNK.types.car.tier, belly: top('belly') }).text('aimText'), '');

  const { x, y } = LAYOUT[first('car')], r = JUNK.types.car.radius;
  const past = loadGame({ save: makeSave({ left: [first('car')], px: Math.round(x + r + 20), py: Math.round(y) }) }); // looking away from it
  past.run(0.1);
  assert.equal(past.text('aimText'), 'Too big, upgrade Scoop');
});

test('the home arrow shows only with junk in the Belly, and turns with the view', () => {
  const none = empty(); none.run(0.05);
  assert.equal(none.has('home', 'on'), false);
  const game = empty({ save: makeSave({ left: [], cargo: 3, slots: 3 }), touch: true });
  game.run(0.05);
  assert.equal(game.has('home', 'on'), true);
  assert.equal(Math.abs(parseFloat(game.style('homeArrow').transform.slice(7))).toFixed(2), '3.14', 'home is behind');
  game.pointer('pointerdown', 500, 300); game.pointer('pointermove', 500 + Math.PI / VIEW.touchRadiansPerPixel, 300);
  game.run(0.05);
  assert.equal(Math.abs(parseFloat(game.style('homeArrow').transform.slice(7))).toFixed(2), '0.00', 'home is ahead');
});

test('a cleaned zone turns green in 3D', () => {
  const colors = left => { const g = loadGame({ save: makeSave({ left }) }); g.run(0.05); const { view } = g.see(); return { c: view.ground.geometry.attributes.color, plants: view.sprouts.count + view.trees.count }; };
  const dirty = colors(undefined), clean = colors(LAYOUT.map((_, i) => i).filter(i => LAYOUT[i].zone > 0));
  assert.ok(dirty.c.getX(0) > dirty.c.getY(0), 'brown');
  assert.ok(clean.c.getY(0) > clean.c.getX(0), 'green');
  assert.ok(clean.c.getX(6) > clean.c.getY(6), 'the next zone is still brown');
  assert.equal(dirty.plants, 0);
  assert.ok(clean.plants > 20);
});

test('touch buttons are at least 44 pixels', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const [, width, height] = html.match(/\.touch #collectBtn\{[^}]*width:(\d+)px;height:(\d+)px/);
  assert.ok(width >= 44 && height >= 44);
  const zoom = html.match(/#zoomBtns button\{[^}]*width:(\d+)px;height:(\d+)px/);
  assert.ok(zoom[1] >= 44 && zoom[2] >= 44);
  assert.match(html, /button\{[^}]*min-height:44px/);
});

test('PC: the mouse wheel zooms, all the way in is first person without a body, and all the way out stops', () => {
  const game = empty(), { view } = game.see(), farAway = () => Math.hypot(view.camera.position.x - MIDDLE.px, view.camera.position.z - MIDDLE.py);
  game.run(0.5);
  const before = farAway();
  game.wheel(-100); game.run(1);
  assert.equal(game.save().zoom, ZOOM - 100 * VIEW.camera.wheelZoom, 'away from you is closer');
  assert.ok(farAway() < before);
  for (let i = 0; i < 30; i++) game.wheel(-100);
  game.run(0.05);
  assert.equal(view.golem.visible, true, 'the camera glides in first');
  game.run(2);
  assert.equal(game.save().zoom, 0);
  assert.equal(view.golem.visible, false);
  assert.deepEqual([view.camera.position.x, view.camera.position.y, view.camera.position.z], [MIDDLE.px, VIEW.eyeHeight, MIDDLE.py]);
  for (let i = 0; i < 60; i++) game.wheel(100);
  game.run(2);
  assert.equal(game.save().zoom, 100);
  assert.equal(view.golem.visible, true);
  game.wheel(-3, 1); // a browser that counts in lines
  assert.ok(game.save().zoom < 100);
});

test('the zoom is kept after closing the game, and small wheel steps add up', () => {
  const game = empty();
  for (let i = 0; i < 100; i++) game.wheel(2);
  const { zoom } = game.save();
  assert.equal(zoom, Math.round(ZOOM + 200 * VIEW.camera.wheelZoom));
  const again = loadGame({ save: game.save() });
  again.run(0.05);
  assert.equal(again.save().zoom, zoom);
  game.run(3);
  assert.ok(Math.abs(again.see().view.camera.position.y - game.see().view.camera.position.y) < 0.1, 'and is there from the first picture');
});

test('phone: pinching zooms, on the right side or across the middle, and does not turn or walk', () => {
  for (const [one, two, middle] of [[500, 700, 600], [300, 500, 400]]) {
    const game = empty({ touch: true }), before = game.see().look.yaw;
    game.pointer('pointerdown', one, 300, { id: 1 }); game.pointer('pointerdown', two, 300, { id: 2 });
    for (let i = 1; i <= 8; i++) { game.pointer('pointermove', one + i * 10, 300, { id: 1 }); game.pointer('pointermove', two - i * 10, 300, { id: 2 }); game.run(0.05); }
    const out = game.save().zoom;
    assert.ok(out > ZOOM + 15, `together zooms out, from the middle ${middle}: ${out}`);
    for (let i = 7; i >= -8; i--) { game.pointer('pointermove', one + i * 10, 300, { id: 1 }); game.pointer('pointermove', two - i * 10, 300, { id: 2 }); game.run(0.05); }
    assert.ok(game.save().zoom < ZOOM, 'apart zooms in');
    assert.ok(Math.abs(game.see().look.yaw - before) < 0.1, 'the view does not turn');
    game.pointer('pointerup', one, 300, { id: 1 });
    const { yaw } = game.see().look, { zoom } = game.save(), at = place(game.save());
    assert.ok(Math.abs(at.px - MIDDLE.px) < 12, 'the golem stays');
    game.pointer('pointermove', two + 130, 300, { id: 2 }); game.run(0.5);
    assert.ok(game.see().look.yaw > yaw, 'the finger that stays looks around');
    assert.deepEqual([game.save().zoom, place(game.save())], [zoom, at]);
  }
});

test('phone: walking with one thumb while pinching with the other hand works', () => {
  const game = empty({ touch: true });
  game.pointer('pointerdown', 100, 400, { id: 1 }); game.pointer('pointermove', 100, 100, { id: 1 });
  game.run(1);
  game.pointer('pointerdown', 500, 300, { id: 2 }); game.pointer('pointerdown', 700, 300, { id: 3 });
  game.pointer('pointermove', 600, 300, { id: 2 });
  game.run(1);
  assert.ok(game.save().zoom > ZOOM);
  assert.equal(game.save().px, MIDDLE.px + 2 * SPEED);
});

test('the + and - buttons zoom by a step, and keep going while held', () => {
  const game = empty({ touch: true }), step = VIEW.camera.buttonZoom;
  const press = (on, seconds) => { game.pointer('pointerdown', 700, 300, { on }); game.run(seconds); game.pointer('pointerup', 700, 300, { on }); };
  press('zoomOut', 0.05);
  assert.equal(game.save().zoom, ZOOM + step);
  press('zoomIn', 0.05);
  game.run(1);
  assert.equal(game.save().zoom, ZOOM);
  press('zoomOut', 1);
  assert.ok(game.save().zoom > ZOOM + step + 10);
  press('zoomIn', 5);
  assert.equal(game.save().zoom, 0);
});

test('the golem has a body that turns where it walks, rolls its wheels, and fills up', () => {
  const game = empty({ save: makeSave({ left: [], cargo: 0, slots: 0 }) }), { view } = game.see();
  const shape = () => [...view.golem.instanceMatrix.array];
  game.run(0.5);
  const still = shape();
  game.run(0.5);
  assert.deepEqual(shape(), still, 'quiet while standing');
  game.key('s', true); game.run(1); game.key('s', false); game.run(0.5);
  assert.ok(Math.abs(Math.cos(game.see().game.golem.a) + 1) < 0.01, 'turned to the camera');
  assert.notDeepEqual(shape(), still);
  const fill = slots => { const g = empty({ save: makeSave({ left: [], cargo: 1, slots }) }); g.run(0.05); return g.see().view.golemFill; };
  assert.deepEqual([0, 2, UPGRADES.belly.capacity[0]].map(fill), [0, 2 / UPGRADES.belly.capacity[0], 1]);
});

test('the crosshair sits on the junk in front of the golem at any zoom, and in the middle in first person', () => {
  const where = changes => { // looking up, over the can
    const g = facing('can', changes);
    g.pointer('pointerdown', 400, 300, { mouse: true }); g.pointer('pointerup', 400, 300, { mouse: true }); g.mouse(0, -150);
    g.run(1); return [g.style('aimAt').transform, g.see().target];
  };
  const [first0, target0] = where({ zoom: 0 }), [close] = where({ zoom: 20 }), [far, target] = where({ zoom: 100 });
  assert.match(first0, /^translate\(0(\.0)?px, ?0(\.0)?px\)$/);
  assert.deepEqual([target0, target], [null, first('can')], 'first person needs aiming, third person only needs to face it');
  assert.notEqual(close, far);
  const game = facing('can', { zoom: 35 });
  game.pointer('pointerdown', 400, 300, { mouse: true }); game.pointer('pointerup', 400, 300, { mouse: true });
  game.mouse(200, -150); game.run(1); // the camera turns to the right and up, and the golem still faces the can
  const [x] = game.style('aimAt').transform.match(/-?[\d.]+/).map(Number);
  assert.ok(x < -20, `the can is now on the left: ${x}`);
  game.pointer('pointerdown', 400, 300, { mouse: true });
  game.run(0.1);
  assert.equal(game.save().alive[first('can')], '0', 'collected away from the middle of the screen');
});

test('under the SQUISH roof the camera comes in, so the golem is not hidden at far zoom', () => {
  const game = empty({ save: makeSave({ left: [], px: BASE.x, py: BASE.y, zoom: 100 }) });
  game.run(3);
  const { position } = game.see().view.camera;
  assert.ok(position.y > VIEW.eyeHeight && position.y < 116, `camera at ${position.y}, the roof is at 116`);
  assert.equal(game.see().view.golem.visible, true);
});

test('the words on screen describe the 3D controls, and dragging only in the view from above', () => {
  for (const touch of [true, false]) {
    const game = empty({ touch });
    for (const id of ['hint', 'introControls']) { assert.match(game.text(id), /zoom/i); assert.doesNotMatch(game.text(id), /to drive/); }
    assert.match(game.text('hint'), touch ? /pinch/i : /wheel/i);
  }
  const above = empty({ address: '?2d' });
  assert.match(above.text('hint'), /Drag anywhere to drive/);
  assert.match(above.text('introControls'), /Drag anywhere to drive/);
  assert.doesNotMatch(fs.readFileSync(new URL('../src/index.html', import.meta.url), 'utf8'), /to drive/);
});
