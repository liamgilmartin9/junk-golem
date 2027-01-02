// Plays the built game in 3D, with a pretend graphics card (see helpers/load-game.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BASE_FRAME, distanceBetween, frameTowards, placeFrom, readPlace, savedPlace } from '../src/logic/planet.js';
import { before, closeTo, inFormat4, loadGame, makeOldSave, makeSave, movedFrom, on, LAYOUT, MIDDLE, START } from './helpers/load-game.js';
import { carryLimit } from '../src/logic/belly.js';
import { FEEL, DATA, JUNK, RUSTY, TOTAL_JUNK, UPGRADES, VIEW, top } from './helpers/data.js';

const SPEED = UPGRADES.wheels.start;
const RAW = fs.readFileSync(new URL('./fixtures/junk-golem-v1-save.json', import.meta.url), 'utf8');
const ZOOM = VIEW.camera.defaultZoom;
const place = ({ px, py, pz }) => ({ px, py, pz });
const first = type => LAYOUT.findIndex(j => j.type === type);
const empty = options => loadGame({ save: makeSave({ left: [] }), ...options });
/** How far a player went from MIDDLE: [ahead, right], as it looked when it was loaded. */
const AHEAD = empty().see().look.yaw;
function went(save) { const [x, y] = movedFrom(MIDDLE, save), c = Math.cos(AHEAD), s = Math.sin(AHEAD); return [x * c + y * s, y * c - x * s]; }
const hasGone = (save, ahead, right, why) => assert.ok(closeTo(went(save), [ahead, right], 2), `${why ?? 'went'} ${went(save)}, not ${[ahead, right]}`);

/** One piece of junk, ahead of a player that looks at it from outside its walking reach. */
function facing(type, changes, options) {
  const i = first(type), away = JUNK.types[type].radius + VIEW.aimReach - 10;
  return loadGame({ save: makeSave({ left: [i, TOTAL_JUNK - 1], ...before(LAYOUT[i].at, away), ...changes }), ...options });
}
const FULL = carryLimit(DATA, makeSave({ left: [] }));
/** How many pieces of a kind are drawn. Only what is near the player is. */
const showing = (game, type) => game.see().view.junk[type].count;
/** How many pieces of this kind should be in sight from here, at the least. */
const near = (type, save, range = 1000) => LAYOUT.filter((j, i) => j.type === type && save.alive[i] === '1' && distanceBetween(DATA, j.at, readPlace(save)) < range).length;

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
  assert.ok(closeTo(movedFrom(MIDDLE, game.save()), [SPEED, 0]));
});

test('an old save opens in 3D with its progress and junk', () => {
  const real = loadGame({ save: RAW }).save(), game = loadGame({ save: RAW });
  game.run(0.05);
  assert.ok(JSON.stringify({ ...game.save(), seen: 0 }) === JSON.stringify({ ...real, seen: 0 }));
  game.click('creatorDone');
  assert.equal(game.isOpen('intro'), !real.seen);
  game.run(1); // the camera comes out from under the roof of the base
  const { camera, player } = game.see().view;
  assert.ok(camera.position.x < -50 && camera.position.y > VIEW.eyeHeight, 'the camera is behind and above the player');
  assert.equal(player.visible, true);
  const now = game.save(); // the golem may have picked something up already
  for (const type in JUNK.types) {
    const all = LAYOUT.filter((j, i) => j.type === type && now.alive[i] === '1').length;
    assert.ok(showing(game, type) >= near(type, now) && showing(game, type) <= all, type);
  }
});

test('loading a save shows its junk, golem and windmills in 3D', () => {
  const game = empty();
  game.run(0.05);
  assert.equal(showing(game, 'can'), 0);
  game.importText(JSON.stringify({ game: 'junk-golem', version: 1, save: inFormat4(makeOldSave({ wind: 2, ...START, pz: undefined, px: 5 }), 3) }));
  game.run(0.05);
  const { view } = game.see();
  assert.ok(showing(game, 'can') >= near('can', makeSave(START)) && showing(game, 'can') > 300, `${showing(game, 'can')}`);
  assert.equal(showing(game, 'chunk'), 0, 'the far side is hidden behind the planet');
  assert.equal(game.save().golem, top('golem') / 2, 'three of six helpers became half of the Golem power levels');
  assert.equal(view.golem.visible, true);
  assert.equal(view.blades.count, 2);
});

test('PC: W A S D move where the player looks, at the Wheels speed', () => {
  const walk = (key, turn = 0) => {
    const game = empty(); game.tick('followBox', false); // so a walk to the side is a straight line
    game.pointer('pointerdown', 400, 300, { mouse: true }); game.pointer('pointerup', 400, 300, { mouse: true });
    for (let left = Math.round(turn / VIEW.mouseRadiansPerPixel); left > 0; left -= 100) game.mouse(Math.min(100, left), 0);
    game.key(key, true); game.run(1);
    return went(game.save());
  };
  const is = (way, expected) => assert.ok(closeTo(way, expected), `${way}`);
  is(walk('w'), [SPEED, 0]);
  is(walk('ArrowDown'), [-SPEED, 0]);
  is(walk('d'), [0, SPEED]);
  is(walk('a'), [0, -SPEED]);
  is(walk('w', Math.PI / 2), [0, SPEED]); // turned right, so that is now forward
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

test('PC: left click collects the junk in front of the player', () => {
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
  assert.match(game.text('belly'), /^1\//);
  game.run(FEEL.pickup.flySeconds + 0.1); // it flies into the backpack first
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
  const atBase = savedPlace(placeFrom(DATA, BASE_FRAME, 50, 0)), game = empty({ save: makeSave({ left: [], ...atBase }) });
  game.pointer('pointerdown', 400, 300, { mouse: true });
  game.run(0.05);
  assert.equal(game.has('useText', 'on'), true);
  game.key('e', true); game.run(0.05);
  assert.equal(game.isOpen('shop'), true);
  assert.equal(game.isCaptured(), false, 'the mouse is free for the Shop');
  game.key('w', true); game.run(0.5); game.key('w', false);
  assert.deepEqual(place(game.save()), atBase, 'no walking while the Shop is open');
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
  hasGone(game.save(), SPEED, 0);
  const quarter = Math.PI / 2 / VIEW.touchRadiansPerPixel;
  game.pointer('pointerdown', 500, 300, { id: 2 });
  game.pointer('pointermove', 500 + quarter, 300, { id: 2 });
  assert.ok(Math.abs(game.see().look.yaw - AHEAD - Math.PI / 2) < 1e-9);
  game.run(1);
  hasGone(game.save(), SPEED, SPEED, 'still walking, now to the right:');
  game.pointer('pointerup', 100, 100, { id: 1 });
  game.run(1);
  hasGone(game.save(), SPEED, SPEED, 'letting go stops:');
});

test('phone: tapping Sweep collects what is in front of the player, and holding keeps sweeping', () => {
  const game = facing('can', {}, { touch: true });
  game.run(0.05);
  game.pointer('pointerdown', 700, 500, { on: 'collectBtn' });
  game.pointer('pointerup', 700, 500, { on: 'collectBtn' });
  game.run(0.05);
  assert.equal(game.save().alive[first('can')], '0', 'even a very short tap');

  const held = facing('can', { slots: FULL, cargo: 6 }, { touch: true });
  held.pointer('pointerdown', 700, 500, { on: 'collectBtn' });
  held.run(0.05);
  assert.equal(held.save().alive[first('can')], '1', 'the Belly is full');
  assert.equal(held.text('aimText'), 'Backpack full');
  held.see().game.save.slots = 0; // room again, with the thumb still down
  held.run(1);
  assert.equal(held.save().alive[first('can')], '0');
});

test('junk that is too big says so, when aimed at and when walked into', () => {
  const game = facing('car');
  game.run(0.05);
  assert.equal(game.text('aimText'), 'Too big for this tool');
  assert.equal(game.has('aim', 'no'), true);
  game.pointer('pointerdown', 700, 500, { on: 'collectBtn' });
  game.run(0.3);
  assert.equal(game.save().alive[first('car')], '1');
  assert.equal(facing('car', { scoop: JUNK.types.car.tier * 10, belly: top('belly') }).text('aimText'), '');

  const r = JUNK.types.car.radius;
  const past = loadGame({ save: makeSave({ left: [first('car')], ...before(LAYOUT[first('car')].at, -r - 20) }) }); // looking away from it
  past.run(0.1);
  assert.equal(past.text('aimText'), 'Too big for this tool');
});

test('the home arrow shows away from a pad, smaller with an empty pack, with the time to get there, and turns with the view', () => {
  const none = empty(); none.run(0.05);
  assert.deepEqual([none.has('home', 'on'), none.has('home', 'small')], [true, true]);
  const onPad = empty({ save: makeSave({ left: [], ...on(BASE_FRAME.at) }) }); onPad.run(0.05);
  assert.equal(onPad.has('home', 'on'), false);
  const beyond = savedPlace(frameTowards(DATA, BASE_FRAME, { away: 10, bearing: 0 }).at); // between the base and the ship
  const game = empty({ save: makeSave({ left: [], cargo: 3, slots: 3, ...beyond }), touch: true });
  game.run(0.05);
  assert.deepEqual([game.has('home', 'on'), game.has('home', 'small')], [true, false]);
  assert.match(game.text('homeTime'), /^\d+ s$/);
  assert.equal(Math.abs(parseFloat(game.style('homeArrow').transform.slice(7))).toFixed(2), '3.14', 'home is behind');
  game.pointer('pointerdown', 500, 300); game.pointer('pointermove', 500 + Math.PI / VIEW.touchRadiansPerPixel, 300);
  game.run(0.05);
  assert.equal(Math.abs(parseFloat(game.style('homeArrow').transform.slice(7))).toFixed(2), '0.00', 'home is ahead');
});

test('a cleaned region turns green in 3D, and the others keep their own colors', () => {
  const look = clean => {
    const g = loadGame({ save: makeSave({ clean }) }); g.run(0.05);
    const { view } = g.see(), { color } = view.ground.geometry.attributes;
    return { at: z => { const [i] = view.corners[z][0]; return [color.getX(i), color.getY(i), color.getZ(i)]; }, plants: view.sprouts.count + view.trees.count };
  };
  const dirty = look(undefined), clean = look([0]);
  assert.ok(dirty.at(0)[0] > dirty.at(0)[1], 'rust');
  assert.ok(clean.at(0)[1] > clean.at(0)[0], 'green');
  assert.deepEqual([1, 2, 3, 4].map(clean.at), [1, 2, 3, 4].map(dirty.at), 'the other regions are as they were');
  // Corners are a bit lighter or darker, but red and green compared with blue stay the same.
  assert.equal(new Set([0, 1, 2, 3, 4].map(z => { const [red, green, blue] = dirty.at(z); return `${(red / blue).toFixed(2)} ${(green / blue).toFixed(2)}`; })).size, 5, 'every region has its own color');
  assert.equal(dirty.plants, 0);
  assert.ok(clean.plants > 20);
});

test('the meter and the map follow the regions', () => {
  const swamp = savedPlace(frameTowards(DATA, BASE_FRAME, { away: 40, bearing: 120 }).at);
  const game = loadGame({ save: makeSave({ clean: [1], scoop: 10, ...swamp }) });
  game.run(0.05);
  assert.deepEqual([game.text('whereName'), game.text('wherePct')], ['Tire Swamp', '100%']);
  const { top: up, left } = game.style('dot');
  assert.ok(parseFloat(left) > 55 && parseFloat(up) > 52, `right of the base and below it: ${left}, ${up}`);
  assert.ok(parseFloat(game.style('shipDot').top) < 15, 'the ship is at the top');
  const segments = game.segments();
  assert.deepEqual(segments.map(s => s.className), ['', ' here', 'closed', 'closed', 'closed']);
  assert.match(segments[1].style.background, /#74c650 100%/);
  assert.match(segments[0].style.background, /#74c650 0%/);
});

test('a closed region stops the player and says which Scoop it needs, and its ridge goes away when it opens', () => {
  const edge = RUSTY.regions[0].land.radius, at = savedPlace(frameTowards(DATA, BASE_FRAME, { away: edge - 5, bearing: 0 }).at);
  const walk = scoop => { const g = loadGame({ save: makeSave({ left: [], scoop, ...at }) }); g.key('w', true); g.run(11); return g; };
  const closed = walk(29), open = walk(30);
  assert.equal(closed.text('toast'), `Car Graveyard needs the ${DATA.tools.tiers[3].name}`);
  assert.equal(closed.see().game.region, 0);
  assert.equal(open.see().game.region, 3);
  assert.equal(open.text('toast'), 'Car Graveyard');
  const stands = game => { const { near } = game.see().view; return near.ridges.list.filter(near.ridges.shows).map(r => r.region); };
  assert.ok(stands(closed).includes(3) && !stands(open).includes(3) && stands(open).includes(4));
});

test('the camera stays upright everywhere: up is away from the middle of the planet, on the far side too', () => {
  for (const [away, bearing] of [[0, 0], [90, 200], [180, 0], [140, 75]]) {
    const { at } = frameTowards(DATA, BASE_FRAME, { away, bearing }), game = loadGame({ save: makeSave({ left: [], scoop: top('scoop'), ...savedPlace(at) }) });
    game.key('w', true); game.run(1);
    const { view, game: now } = game.see(), m = view.camera.matrixWorld.elements, cam = view.camera.position, { at: up } = now.player;
    assert.ok(m[4] * up[0] + m[5] * up[1] + m[6] * up[2] > 0.5, 'its top points up');
    assert.ok(Math.abs(m[0] * up[0] + m[1] * up[1] + m[2] * up[2]) < 1e-6, 'it does not lean sideways');
    assert.ok(Math.hypot(m[12], m[13], m[14]) > RUSTY.radius + cam.y * 0.9, 'and it is above the ground');
  }
});

test('the crashed ship is on screen from the base, higher than the horizon', () => {
  const game = loadGame({ save: makeSave(START) }); game.run(2);
  const { view } = game.see(), { lamp, camera } = view, tip = lamp.getWorldPosition(camera.position.clone()).project(camera);
  assert.ok(tip.z < 1 && Math.abs(tip.x) < 0.5 && tip.y > 0 && tip.y < 1, `${tip.toArray()}`);
});

test('touch buttons are at least 44 pixels', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const [, width, height] = html.match(/\.touch #collectBtn\{[^}]*width:(\d+)px;height:(\d+)px/);
  assert.ok(width >= 44 && height >= 44);
  const zoom = html.match(/#zoomBtns button\{[^}]*width:(\d+)px;height:(\d+)px/);
  assert.ok(zoom[1] >= 44 && zoom[2] >= 44);
  const swatch = html.match(/\.swatch\{width:(\d+)px;height:(\d+)px/);
  assert.ok(swatch[1] >= 44 && swatch[2] >= 44);
  assert.match(html, /button\{[^}]*min-height:44px/);
});

test('PC: the mouse wheel zooms, all the way in is first person without a body, and all the way out stops', () => {
  const game = empty(), { view } = game.see(), farAway = () => Math.hypot(view.camera.position.x, view.camera.position.z);
  game.run(0.5);
  const before = farAway();
  game.wheel(-100); game.run(1);
  assert.equal(game.save().zoom, ZOOM - 100 * VIEW.camera.wheelZoom, 'away from you is closer');
  assert.ok(farAway() < before);
  for (let i = 0; i < 30; i++) game.wheel(-100);
  game.run(0.05);
  assert.equal(view.player.visible, true, 'the camera glides in first');
  game.run(2);
  assert.equal(game.save().zoom, 0);
  assert.equal(view.player.visible, false);
  assert.ok(closeTo(view.camera.position.toArray(), [0, VIEW.eyeHeight, 0], 1e-6));
  for (let i = 0; i < 60; i++) game.wheel(100);
  game.run(2);
  assert.equal(game.save().zoom, 100);
  assert.equal(view.player.visible, true);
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
    assert.ok(Math.hypot(...went(game.save())) < 12, 'the player stays');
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
  hasGone(game.save(), 2 * SPEED, 0);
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

test('the player has a body that turns where it walks, swings its legs, and its backpack fills up', () => {
  const game = empty({ save: makeSave({ left: [], cargo: 0, slots: 0 }) }), { view } = game.see();
  const shape = () => Object.values(view.player.bones).flatMap(b => b.matrixWorld.toArray().concat(b.rotation.z)).slice(0);
  game.run(0.5);
  const still = shape();
  game.run(0.5);
  assert.deepEqual(shape(), still, 'quiet while standing');
  game.key('s', true); game.run(1); game.key('s', false); game.run(0.5);
  assert.ok(Math.abs(Math.cos(game.see().game.player.a - AHEAD) + 1) < 0.01, 'turned to the camera');
  assert.notDeepEqual(shape(), still);
  const fill = slots => { const g = empty({ save: makeSave({ left: [], cargo: 1, slots }) }); g.run(0.05); return g.see().view.playerFill; };
  const one = FULL / 4; // the pack itself, without the cubes on the back
  assert.deepEqual([0, 20, FULL].map(fill), [0, 20 / one, 1]);
});

test('the crosshair sits on the junk in front of the player at any zoom, and in the middle in first person', () => {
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
  game.mouse(200, -150); game.run(1); // the camera turns to the right and up, and the player still faces the can
  const [x] = game.style('aimAt').transform.match(/-?[\d.]+/).map(Number);
  assert.ok(x < -20, `the can is now on the left: ${x}`);
  game.pointer('pointerdown', 400, 300, { mouse: true });
  game.run(0.1);
  assert.equal(game.save().alive[first('can')], '0', 'collected away from the middle of the screen');
});

test('under the SQUISH roof the camera comes in, so the player is not hidden at far zoom', () => {
  const game = empty({ save: makeSave({ left: [], ...on(BASE_FRAME.at), zoom: 100 }) });
  game.run(3);
  const { position } = game.see().view.camera;
  assert.ok(position.y > VIEW.eyeHeight && position.y < 116, `camera at ${position.y}, the roof is at 116`);
  assert.equal(game.see().view.player.visible, true);
});

test('the words on screen describe the 3D controls, and dragging only in the view from above', () => {
  for (const touch of [true, false]) {
    const game = empty({ touch });
    for (const id of ['hint', 'introControls']) { assert.match(game.text(id), /zoom/i); assert.doesNotMatch(game.text(id), /to walk/); }
    assert.match(game.text('hint'), touch ? /pinch/i : /wheel/i);
  }
  const above = empty({ address: '?2d' });
  assert.match(above.text('hint'), /Drag anywhere to walk/);
  assert.match(above.text('introControls'), /Drag anywhere to walk/);
  assert.doesNotMatch(fs.readFileSync(new URL('../src/index.html', import.meta.url), 'utf8'), /to walk/);
});
