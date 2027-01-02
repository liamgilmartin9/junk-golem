// Cleaning in the built game: sweeping with every control, patches on the screen, crunched cubes, and the settings.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distanceBetween, frameAt, placeFrom, savedPlace } from '../src/logic/planet.js';
import { LAYOUT, before, loadGame, makeSave } from './helpers/load-game.js';
import { CLEANING, DATA, JUNK, UPGRADES } from './helpers/data.js';

const fresh = loadGame().see().game, PATCH = fresh.patches[0], ALL = LAYOUT.map((_, i) => i);
/** Right in front of one can, with these pieces left. */
const facing = (i, left, changes, options) => loadGame({ save: makeSave({ left, ...before(LAYOUT[i].at, JUNK.types.can.radius + 50), ...changes }), ...options });
const left = game => [...game.save().alive].filter(c => c === '1').length;
const can = PATCH.pieces[0], lonely = [can, ALL.length - 1];

test('PC: holding Space or the left button sweeps, and letting go stops', () => {
  for (const [down, up] of [[g => g.key(' ', true), g => g.key(' ', false)], [g => g.pointer('pointerdown', 400, 300, { mouse: true }), g => g.pointer('pointerup', 400, 300, { mouse: true })]]) {
    const game = facing(can, ALL);
    game.pointer('pointerdown', 400, 300, { mouse: true }); game.pointer('pointerup', 400, 300, { mouse: true }); // captures the mouse
    game.run(0.1); const start = left(game);
    down(game); game.run(0.1); assert.equal(left(game), start - 1, 'one right away'); assert.equal(game.see().view.fan.visible, false);
    game.run(1.5); assert.ok(left(game) < start - 3, 'and then more'); assert.equal(game.see().view.fan.visible, true);
    up(game); game.run(0.3); const now = game.see().game.save; game.run(0.5);
    assert.equal(game.see().view.fan.visible, false);
    assert.equal(game.see().game.save.cargo, now.cargo, 'nothing more after letting go');
  }
});

test('phone: holding Sweep pulls in junk, also while walking with the other thumb, and not in a menu', () => {
  const game = facing(can, ALL, {}, { touch: true });
  game.run(0.1); const start = left(game);
  game.pointer('pointerdown', 700, 500, { on: 'collectBtn', id: 2 });
  game.pointer('pointerdown', 100, 400, { id: 1 }); game.pointer('pointermove', 100, 360, { id: 1 });
  game.run(1.5);
  assert.ok(left(game) < start - 5);
  game.click('shopBtn'); const then = left(game); game.run(1);
  assert.ok(left(game) >= then - 2, 'only the golem goes on');
  assert.equal(game.see().view.fan.visible, false);
});

test('phone: a short tap takes one piece', () => {
  const game = facing(can, ALL, {}, { touch: true });
  game.run(0.05); const { cargo } = game.see().game.save;
  game.pointer('pointerdown', 700, 500, { on: 'collectBtn' }); game.run(0.05); game.pointer('pointerup', 700, 500, { on: 'collectBtn' });
  game.run(0.5);
  assert.equal(game.see().game.save.cargo, cargo + JUNK.types.can.value);
});

test('clearing a patch shows a message, a ring and grass, and it is still green after loading', () => {
  const others = ALL.filter(i => LAYOUT[i].region !== 0 || !PATCH.pieces.includes(i)), game = facing(can, [can, ...others], { slots: 0 });
  game.run(0.1);
  const spots = g => { const { view } = g.see(); return { grown: PATCH.pieces.map(i => view.near.blots.list[i].grown), seen: PATCH.pieces.map(i => view.near.blots.list[i].seen) }; };
  assert.equal(spots(game).seen.filter(Boolean).length, PATCH.pieces.length - 1, 'soil where junk is gone');
  assert.ok(spots(game).grown.every(n => n === 0));
  assert.ok(game.see().view.glow.count >= 1, 'the last piece glows');
  game.key(' ', true); game.run(0.1); game.key(' ', false); game.run(0.1);
  assert.match(game.text('toast'), /^Patch cleared, Rust Flats \d+%$/);
  assert.equal(game.see().view.ring.visible, true);
  game.run(3);
  assert.equal(game.see().view.ring.visible, false);
  assert.ok(spots(game).grown.every(n => n === 1));
  const again = loadGame({ save: game.save() }); again.run(0.1);
  assert.ok(spots(again).grown.every(n => n === 1), 'green right away');
  assert.equal(again.see().view.ring.visible, false, 'without the celebration');
  again.click('reset'); again.click('reset'); again.run(0.1);
  assert.ok(spots(again).grown.every(n => n === 0), 'rust again after starting over');
});

test('a full pack is crunched into a cube that shows, and only then is there nothing more to carry', () => {
  const far = PATCH.pieces.toSorted((a, b) => distanceBetween(DATA, LAYOUT[b].at, LAYOUT[can].at) - distanceBetween(DATA, LAYOUT[a].at, LAYOUT[can].at))[0]; // so that the patch isn't clear yet
  const capacity = UPGRADES.belly.capacity[0], game = facing(can, [can, far, ALL.length - 1], { cargo: 5, slots: capacity - 1 });
  game.run(0.1); game.key(' ', true); game.run(0.1); game.key(' ', false); game.run(0.1);
  assert.deepEqual(game.save().crunched, [6]);
  assert.equal(game.text('belly'), `0/${capacity}`);
  assert.equal(game.html('load').match(/class="f"/g).length, 1);
  assert.equal(game.html('load').match(/<i/g).length, CLEANING.pack.cubes);
  assert.match(game.text('toast'), /crunched/);
  const { bones } = game.see().view.player;
  assert.deepEqual([0, 1].map(i => bones['cube' + i].scale.x === 1), [true, false]);
});

test('a clean region has thinner haze and a bluer sky', () => {
  const at = PATCH.at, air = left => { const g = loadGame({ save: makeSave({ left, ...savedPlace(placeFrom(DATA, frameAt(at), 0, 0)) }) }); g.run(0.1); const { fog, background } = g.see().view.scene; return { far: fog.far, blue: background.b - background.r }; };
  const dusty = air(ALL), clean = air(ALL.filter(i => LAYOUT[i].region !== 0));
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
  assert.deepEqual(game.storedFeel(), { shake: 1, volume: 0, calm: true });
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
