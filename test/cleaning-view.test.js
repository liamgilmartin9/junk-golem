// Cleaning in the built game: sweeping with every control, patches on the screen, crunched cubes, and the settings.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distanceBetween, frameAt, placeFrom, readPlace, savedPlace } from '../src/logic/planet.js';
import { carryLimit } from '../src/logic/belly.js';
import { LAYOUT, before, loadGame, makeSave } from './helpers/load-game.js';
import { CLEANING, DATA, FEEL, JUNK } from './helpers/data.js';

const fresh = loadGame().see().game, PATCH = fresh.patches[0], ALL = LAYOUT.map((_, i) => i);
/** Right in front of one can, with these pieces left. */
const facing = (i, left, changes, options) => loadGame({ save: makeSave({ left, ...before(LAYOUT[i].at, JUNK.types.can.radius + 50), ...changes }), ...options });
/** Junk in Rust Flats. The golem takes some too, but only after it has walked there. */
const left = game => game.see().game.regionLeft[0];
/** A can with nothing under the feet of a player in front of it, so only sweeping picks things up. */
const clearCan = ALL.find(i => { const at = readPlace(before(LAYOUT[i].at, JUNK.types.can.radius + 50)); return LAYOUT[i].type === 'can' && LAYOUT.every(j => distanceBetween(DATA, j.at, at) > JUNK.types[j.type].radius + 45); });
/** Where junk lies, and which pieces lie somewhere else later. */
const spots = game => game.see().game.junk.map(j => j.alive ? j.at : null), moved = (was, now) => was.flatMap((at, i) => at && now[i] && distanceBetween(DATA, at, now[i]) > 1 ? [i] : []);
const can = PATCH.pieces[0], lonely = [can, ALL.length - 1];

test('PC: holding Space or the left button sweeps, and letting go stops', () => {
  for (const [down, up] of [[g => g.key(' ', true), g => g.key(' ', false)], [g => g.pointer('pointerdown', 400, 300, { mouse: true }), g => g.pointer('pointerup', 400, 300, { mouse: true })]]) {
    const game = facing(clearCan);
    game.pointer('pointerdown', 400, 300, { mouse: true }); game.pointer('pointerup', 400, 300, { mouse: true }); // captures the mouse
    game.run(0.1); const start = left(game);
    const lying = spots(game); down(game); game.run(0.1); assert.equal(start - left(game), 3, 'one bite right away'); assert.equal(game.see().view.fan.visible, false);
    game.run(1.5); assert.ok(start - left(game) > 9, 'and then more'); assert.equal(game.see().view.fan.visible, true); assert.ok(moved(lying, spots(game)).length > 2, 'junk comes closer');
    up(game); game.run(0.3); const now = spots(game); game.run(1);
    assert.equal(game.see().view.fan.visible, false);
    assert.equal(moved(now, spots(game)).length, 0, 'after letting go nothing is pulled any more');
  }
});

test('phone: holding Sweep pulls in junk, also while walking with the other thumb, and not in a menu', () => {
  const game = facing(clearCan, undefined, {}, { touch: true });
  game.run(0.1); const start = left(game);
  game.pointer('pointerdown', 700, 500, { on: 'collectBtn', id: 2 });
  game.pointer('pointerdown', 100, 400, { id: 1 }); game.pointer('pointermove', 100, 360, { id: 1 });
  game.run(1.5);
  assert.ok(start - left(game) > 12);
  game.click('shopBtn'); game.run(0.1); const then = spots(game); game.run(1);
  assert.equal(moved(then, spots(game)).length, 0, 'nothing is pulled any more');
  assert.equal(game.see().view.fan.visible, false);
});

test('phone: a short tap takes one bite', () => {
  const game = facing(clearCan, undefined, {}, { touch: true });
  game.run(0.05); const { cargo } = game.see().game.save;
  game.pointer('pointerdown', 700, 500, { on: 'collectBtn' }); game.run(0.05); game.pointer('pointerup', 700, 500, { on: 'collectBtn' });
  game.run(0.5);
  assert.equal(game.see().game.save.cargo, cargo + 3);
});

test('clearing a patch shows a message, a ring and grass, and it is still green after loading', () => {
  const others = ALL.filter(i => LAYOUT[i].region !== 0 || !PATCH.pieces.includes(i)), game = facing(can, [can, ...others], { slots: 0 });
  game.run(0.1);
  const grass = g => { const { view } = g.see(); return { grown: PATCH.pieces.map(i => view.near.blots.list[i].grown), seen: PATCH.pieces.map(i => view.near.blots.list[i].seen) }; };
  assert.equal(grass(game).seen.filter(Boolean).length, PATCH.pieces.length - 1, 'soil where junk is gone');
  assert.ok(grass(game).grown.every(n => n === 0));
  assert.ok(game.see().view.glow.count >= 1, 'the last piece glows');
  game.key(' ', true); game.run(0.6); game.key(' ', false); game.run(0.1);
  assert.match(game.text('toast'), /^Patch cleared, Rust Flats \d+%$/);
  assert.equal(game.see().view.ring.visible, true);
  game.run(3);
  assert.equal(game.see().view.ring.visible, false);
  assert.ok(grass(game).grown.every(n => n === 1));
  const again = loadGame({ save: game.save() }); again.run(0.1);
  assert.ok(grass(again).grown.every(n => n === 1), 'green right away');
  assert.equal(again.see().view.ring.visible, false, 'without the celebration');
  again.click('reset'); again.click('reset'); again.run(0.1);
  assert.ok(grass(again).grown.every(n => n === 0), 'rust again after starting over');
});

test('a full pack is crunched into a cube that shows on the back and on the screen', () => {
  const full = makeSave({ left: lonely, each: 50 }), limit = carryLimit(DATA, full), one = limit / (1 + CLEANING.pack.cubes);
  const game = facing(can, lonely, { each: 50, cargo: 5, slots: one - 3 });
  game.run(0.1);
  assert.equal(game.html('load').includes('class="f"'), false);
  game.key(' ', true); game.run(0.1); game.key(' ', false); game.run(0.1);
  assert.equal(game.see().game.save.slots, one);
  assert.equal(game.html('load').match(/class="f"/g).length, 1);
  assert.equal(game.html('load').match(/<i/g).length, CLEANING.pack.cubes);
  assert.match(game.text('toast'), /crunched/);
  const { bones } = game.see().view.player;
  assert.deepEqual([0, 1].map(i => bones['cube' + i].scale.x === 1), [true, false]);
});

test('a clean region has thinner haze and a bluer sky', () => {
  const at = PATCH.at, air = clean => { const g = loadGame({ save: makeSave({ clean, ...savedPlace(placeFrom(DATA, frameAt(at), 0, 0)) }) }); g.run(0.1); const { fog, background } = g.see().view.scene; return { far: fog.far, blue: background.b - background.r }; };
  const dusty = air([]), clean = air([0]);
  assert.ok(clean.far > dusty.far * 1.3 && clean.blue > 0 && dusty.blue < 0, JSON.stringify([dusty, clean]));
});

test('settings: the sliders and the switch change how it feels, and reduced motion stops the shaking', () => {
  const game = facing(can, lonely); game.run(0.1);
  const shakes = () => { const { view } = game.see(); let most = 0; for (let i = 0; i < 6; i++) { game.run(0.05); most = Math.max(most, Math.abs(view.camera.rotation.z)); } return most; };
  game.click('settingsBtn');
  assert.equal(game.isOpen('settings'), true);
  game.change('shakeSlider', { value: '100' }); assert.ok(shakes() > 0);
  game.run(2);
  game.tick('calmBox', true);
  assert.equal(game.has('body', 'calm'), true);
  assert.equal(game.isDisabled('shakeSlider'), true);
  game.change('shakeSlider', { value: '100' }); assert.equal(shakes(), 0);
  game.change('volumeSlider', { value: '0' });
  assert.equal(game.text('volumeText'), 'Off');
  assert.deepEqual(game.storedFeel(), { ...FEEL.settings, shake: 1, volume: 0, calm: true });
  game.key('Escape', true);
  assert.equal(game.isOpen('settings'), false);
});

test('sound starts with the first tap, not before, and never at volume 0', () => {
  const game = facing(can, lonely, {}, { sound: true }); game.run(0.2);
  assert.equal(game.sounds.contexts, 0);
  game.pointer('pointerdown', 400, 300, { mouse: true }); game.pointer('pointerup', 400, 300, { mouse: true });
  assert.equal(game.sounds.contexts, 1);
  game.key(' ', true); game.run(0.1); game.key(' ', false);
  const heard = game.sounds.played; assert.ok(heard > 0);
  game.change('volumeSlider', { value: '0' }); const quiet = game.sounds.played;
  game.change('volumeSlider', { value: '0' });
  assert.equal(game.sounds.played, quiet);
});
