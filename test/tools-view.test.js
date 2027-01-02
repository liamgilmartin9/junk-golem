// The new things on the screen: the tool and income in the HUD, the unlock moment, and the buttons for buying, hauling and sell pads, with fingers and keys.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { carryLimit } from '../src/logic/belly.js';
import { shortNumber } from '../src/logic/numbers.js';
import { padSpot } from '../src/logic/pads.js';
import { savedPlace } from '../src/logic/planet.js';
import { LAYOUT, before, loadGame, makeSave } from './helpers/load-game.js';
import { CLEANING, DATA, FEEL, JUNK, RUSTY, TOOLS, costs } from './helpers/data.js';

const load = (changes, options) => { const game = loadGame({ save: makeSave(changes), ...options }); game.run(0.1); return game; };
const FULL = changes => { const save = makeSave(changes); return { ...changes, slots: carryLimit(DATA, save), cargo: carryLimit(DATA, save) }; };
const click = { PC: key => game => game.key(key, true), phone: id => game => game.act(id) };

test('the HUD shows the tool in hand with its picture, tier and level', () => {
  const pictures = TOOLS.tiers.map(({ color, short }, tier) => {
    const game = load({ scoop: tier * 10 + 3 });
    assert.deepEqual([game.text('toolName'), game.text('toolLevel')], [short, `Tier ${tier + 1} · Lv ${tier * 10 + 3}`]);
    assert.equal(game.style('tool')['--tool'], color);
    return game.html('toolIcon');
  });
  assert.equal(new Set(pictures).size, TOOLS.tiers.length, 'every tool has its own picture');
});

test('the HUD shows cubes a minute, and it climbs while sweeping', () => {
  const can = LAYOUT.findIndex(j => j.type === 'can'), game = load({ belly: 20, ...before(LAYOUT[can].at, JUNK.types.can.radius + 50) });
  game.run(0.6);
  assert.equal(game.text('income'), '+0');
  game.key(' ', true); game.run(15);
  const early = game.see().game.gathered;
  assert.ok(early > 0 && game.text('income') !== '+0', game.text('income'));
});

test('the region percent is the big one and the planet percent the small one', () => {
  const css = fs.readFileSync(new URL('../src/style.css', import.meta.url), 'utf8'), size = id => Number(css.match(new RegExp(`${id}\\{[^}]*font-size:([\\d.]+)px`))?.[1]);
  const game = load({ clean: [0] });
  assert.equal(game.text('wherePct'), '100%');
  assert.match(game.text('pct'), /^0\.0000\d+%$/, 'Rust Flats is tiny next to Junk Mountain, and both count junk');
  assert.ok(size('#wherePct') > 1.5 * size('#where small'), `${size('#wherePct')} and ${size('#where small')}`);
});

for (const [who, press] of [['PC (Q)', click.PC('q')], ['phone', click.phone('buyBtn')]]) {
  test(`${who}: one tap buys what is offered, without opening the Shop`, () => {
    const game = load({ cubes: 1 }, { touch: who === 'phone' });
    assert.equal(game.isOpen('buyBtn'), true);
    assert.deepEqual([game.text('buyName'), game.text('buyCost')], ['Backpack 1', '1']);
    press(game); game.run(0.1);
    assert.deepEqual([game.see().game.save.belly, game.see().game.save.cubes, game.isOpen('buyBtn'), game.isOpen('shop')], [1, 0, false, false]);
  });

  test(`${who}: a new tool is a moment of its own, with the new numbers next to the old ones`, () => {
    for (let tier = 1; tier < TOOLS.tiers.length; tier++) {
      const now = TOOLS.tiers[tier], was = TOOLS.tiers[tier - 1], game = load({ scoop: tier * 10 - 1, cubes: costs('scoop')[tier * 10 - 1] + 1 }, { touch: who === 'phone' });
      assert.equal(game.text('buyName'), 'New: ' + now.name);
      press(game); game.run(0.3);
      assert.deepEqual([game.isOpen('unlock'), game.has('app', 'unlocking')], [true, true], 'and nothing lies over it');
      assert.deepEqual([game.text('unlockName'), game.text('unlockOpens').startsWith(RUSTY.regions[tier].name + ' is open now!')], [now.name, true]);
      const stats = [...game.html('unlockStats').matchAll(/<span>([^<]*)<\/span><i>([^<]*)<\/i><b>([^<]*)<\/b>/g)].map(m => m.slice(1));
      assert.deepEqual(stats.slice(1), [['Width', `${was.degrees}°`, `${now.degrees}°`], ['Reach', `${was.range}`, `${now.range}`], ['Bites a second', `${was.bites}`, `${now.bites}`]]);
      const { trophy } = game.see().view, turn = trophy?.rotation.y;
      assert.equal(trophy.visible, true, 'it turns in front of the player');
      game.run(0.3); if (who !== 'phone') assert.ok(Math.abs(trophy.rotation.y - turn) > 0.1); // the pretend phone asks for reduced motion
      assert.equal(game.text('toolName'), now.short);
      game.run(FEEL.unlock.seconds); assert.deepEqual([game.isOpen('unlock'), game.has('app', 'unlocking'), trophy.visible], [false, false, false], 'and then play goes on');
    }
  });
}

for (const [who, press] of [['PC (G)', click.PC('g')], ['phone', click.phone('golemBtn')]]) test(`${who}: a full load can be given to the golem, which sells it`, () => {
  const game = load(FULL({ clean: [0], golem: 5 }), { touch: who === 'phone' });
  assert.equal(load({ clean: [0], slots: 1, cargo: 1 }).isOpen('golemBtn'), false, 'only a full one');
  game.run(1); // it comes over
  assert.equal(game.isOpen('golemBtn'), true);
  press(game); game.run(0.1);
  assert.ok(game.see().game.save.golemUnits > 0 && game.see().game.earned.hand === 0);
  assert.match(game.text('toast'), /Golem takes/);
  game.run(40);
  assert.ok(game.see().game.save.golemUnits === 0 && game.see().game.save.cubes > 0);
});

for (const [who, press] of [['PC (E)', click.PC('e')], ['phone', click.phone('padBtn')]]) test(`${who}: a sell pad is built at its spot and works at once`, () => {
  const z = 1, save = { clean: [0, 1], scoop: 10, cubes: 1e9, slots: 5, cargo: 1000, ...savedPlace(padSpot(DATA, z).at) }, game = load(save, { touch: who === 'phone' });
  assert.deepEqual([game.isOpen('padBtn'), game.isDisabled('padBtn'), game.text('padCost')], [true, false, shortNumber(RUSTY.regions[z].pad.cost) + ' cubes']);
  game.run(0.5); assert.equal(game.see().game.save.slots, 5, 'nothing is sold before it stands');
  press(game); game.run(0.3);
  const { save: now } = game.see().game;
  assert.deepEqual([now.pads[z], now.slots, game.isOpen('padBtn')], [1, 0, false]);
  assert.ok(now.cubes >= 1e9 - RUSTY.regions[z].pad.cost + 10);
  assert.deepEqual(game.stored().pads, [0, 1, 0, 0, 0], 'saved at once');
  const poor = load({ ...save, cubes: 5 }, { touch: who === 'phone' });
  assert.equal(poor.isDisabled('padBtn'), true);
  press(poor); assert.equal(poor.see().game.save.pads[z], 0);
});

test('clearing the first patch of a region says that its sell pad can be built', () => {
  const region = 1, patches = loadGame().see().game.patches, patch = [...patches].find(p => p.region === region), last = patch.pieces[0];
  const game = load({ scoop: 10, ...before(LAYOUT[last].at, JUNK.types[LAYOUT[last].type].radius + 40) });
  const { game: G } = game.see(), p = patches.indexOf(patch);
  for (const i of patch.pieces) if (i !== last) Object.assign(G.junk[i], { alive: 0, left: 0 });
  Object.assign(G.junk[last], { left: 1 }); Object.assign(G.piles[p], { layers: 1, upper: 1, below: 0 }); G.patchLeft[p] = 1;
  game.key(' ', true); game.run(0.5);
  assert.equal(game.text('toast'), 'You can build a sell pad in Tire Swamp now!');
});

test('every tool has its own model, fan, bits and sound', () => {
  const seen = TOOLS.tiers.map((_, tier) => {
    const can = LAYOUT.findIndex(j => j.type === 'can'), game = load({ scoop: tier * 10, ...before(LAYOUT[can].at, 60) }, { sound: true });
    game.pointer('pointerdown', 400, 300, { mouse: true }); game.pointer('pointerup', 400, 300, { mouse: true });
    game.key(' ', true); game.run(0.8);
    const { view } = game.see();
    assert.equal(view.fan.visible, true);
    return view.fan.geometry.attributes.position.array.join().length + ' ' + view.fan.geometry.boundingSphere?.radius + ' ' + view.fan.scale.toArray() + view.fan.material.color?.getHexString();
  });
  assert.equal(new Set(seen).size, TOOLS.tiers.length, seen.join(' | '));
  for (const part of ['bits', 'color']) assert.equal(new Set(TOOLS.tiers.map(t => t[part])).size, 5, part);
  assert.equal(new Set(TOOLS.tiers.map(t => JSON.stringify(t.hum))).size, 5);
});

test('the first bite already shows a number: how much junk went into the Backpack', () => {
  const can = LAYOUT.findIndex(j => j.type === 'can'), game = load(before(LAYOUT[can].at, JUNK.types.can.radius + 30));
  game.key(' ', true);
  for (let i = 0; i < 40 && !game.see().game.save.slots; i++) game.run(0.05);
  game.run(0.05);
  assert.ok(game.see().game.save.slots > 0);
  assert.ok(game.pops().includes('+' + game.see().game.save.slots), `${game.pops()} for ${game.see().game.save.slots}`);
});

test('a tool is held out to the side, where the back and the helmet do not hide it', () => {
  for (let tier = 1; tier < TOOLS.tiers.length; tier++) {
    const { bones, rest } = load({ scoop: tier * 10 }).see().view.player;
    assert.ok(rest.tool[2] > rest.armR[2] + 8 && rest.tool[3] === 'body', `tier ${tier}`);
    assert.ok(bones.tool.scale.x > 1.2, `tier ${tier} is big enough to see`);
  }
});

test('the new buttons are big enough for a thumb', () => {
  const css = fs.readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
  assert.match(css, /button\{[^}]*min-height:44px/);
  assert.ok(CLEANING.pads.buildWithin > CLEANING.pads.radius);
});
