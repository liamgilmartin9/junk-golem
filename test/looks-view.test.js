// The look ladder in the running game: the squishers, the moment of a new look, and the line in the Shop.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { padSpot } from '../src/logic/pads.js';
import { BASE_FRAME } from '../src/logic/planet.js';
import { before, loadGame, makeSave } from './helpers/load-game.js';
import { DATA, LADDER, costs } from './helpers/data.js';

const { items, particles, tierUp, tiers } = LADDER, starts = Object.values(items.squish), near = before(BASE_FRAME.at, 330), far = before(BASE_FRAME.at, 1500);
/** squish one level before a new look, with just enough cubes, and everything else too dear for the buy button to matter */
const ready = (tier, more, options) => { const game = loadGame({ save: makeSave({ ...near, squish: starts[tier] - 1, cubes: costs('squish')[starts[tier] - 1], ...more }), ...options }); game.run(0.2); return game; };
const building = game => game.see().view.squishPaint.now.uBuild.value, card = game => game.isOpen('newLook') ? game.text('newLookName') : null;
const shape = game => game.see().view.squisher.geometry;

test('squisher: each look is another shape, in one piece, with the roof at the same height for the camera and the sign', () => {
  const seen = new Set();
  starts.forEach((squish, tier) => {
    const game = loadGame({ save: makeSave({ ...near, squish, pads: [0, 1, 1, 1, 1] }) }); game.run(0.1);
    const { pads, squisher } = game.see().view, { attributes } = squisher.geometry;
    assert.ok(attributes.position.count / 3 < 6000, `${tiers[tier].name}: ${attributes.position.count / 3} triangles`);
    assert.deepEqual([attributes.trait.count, attributes.pivot.count, squisher.count], [attributes.position.count, attributes.position.count, 1]);
    squisher.geometry.computeBoundingBox(); pads.geometry.computeBoundingBox();
    const big = squisher.geometry.boundingBox, small = pads.geometry.boundingBox;
    assert.ok(small.max.x < big.max.x && small.max.y < big.max.y, 'the ones in the regions are smaller');
    seen.add([big.min.x, big.max.x, big.max.y, big.max.z].map(n => n.toFixed()).join());
  });
  assert.equal(seen.size, tiers.length);
});

test('squisher: every pad has the look of the Sell value', () => {
  const at = { ...before(padSpot(DATA, 1).at, 300), clean: [0], scoop: 10, pads: [0, 1, 0, 0, 0] }, shapes = starts.map(squish => { const game = loadGame({ save: makeSave({ ...at, squish }) }); game.run(0.1); assert.ok(game.see().view.pads.count >= 1); return game.see().view.pads.geometry.attributes.position.count; });
  assert.equal(new Set(shapes).size, tiers.length);
});

for (const [who, press] of [['PC', game => game.key('q', true)], ['phone', game => game.act('buyBtn')]]) test(`new look: seen from close by it plays for a second, and walking goes on (${who})`, () => {
  const game = ready(1, { scoop: 13, belly: 13, golem: 8, wheels: 3 }, { touch: who === 'phone' }), old = shape(game);
  if (who === 'phone') game.tick('calmBox', false); // the pretend phone asks for reduced motion
  assert.equal(game.text('buyName'), 'Sell value 4');
  const from = game.see().game.player.at;
  press(game); game.key('w', true); game.run(0.3);
  assert.equal(card(game), 'Salvaged');
  assert.ok(building(game) > 0 && building(game) < 1 && shape(game) !== old);
  assert.notDeepEqual(game.see().game.player.at, from);
  game.key('w', false); game.run(tierUp.seconds);
  assert.equal(building(game), 1);
  game.run(tierUp.nameSeconds); assert.equal(card(game), null);
});

test('new look: bought in the Shop it waits until the Shop is closed, and Buy max plays one moment for the best look', () => {
  const game = ready(1, { cubes: costs('squish').slice(0, 20).reduce((a, b) => a + b), scoop: 20, clean: [0, 1] }), old = shape(game);
  game.click('shopBtn'); game.buyMax('squish'); game.run(2);
  assert.ok(game.see().game.save.squish >= starts[3]);
  assert.deepEqual([card(game), shape(game) === old], [null, true]);
  game.click('closeShop'); game.run(0.1);
  assert.equal(card(game), 'Advanced');
  game.run(4); assert.deepEqual([card(game), building(game)], [null, 1], 'and no second one');
});

test('new look: far away the old look stays, a message says so, and it plays when the player comes close', () => {
  const game = ready(2, far), old = shape(game);
  game.buy('squish'); game.run(1);
  assert.deepEqual([card(game), shape(game) === old], [null, true]);
  assert.match(game.text('toast'), /Go and see your squisher: Refined!/);
  game.key('w', true);
  let seconds = 0; for (; seconds < 15 && !card(game); seconds += 0.1) game.run(0.1);
  assert.ok(seconds > 2, 'not before');
  assert.deepEqual([card(game), shape(game) === old], ['Refined', false]);
});

test('new look: a tap on its name or Enter goes straight to the end', () => {
  for (const skip of [game => game.key('Enter', true), game => game.see() && game.press('newLook')]) {
    const game = ready(2); game.buy('squish'); game.run(0.2);
    assert.ok(building(game) < 1);
    skip(game); game.run(0.05);
    assert.deepEqual([building(game), card(game)], [1, null]);
  }
});

test('new look: loading a save or starting over never plays it', () => {
  const game = loadGame({ save: makeSave({ ...near, squish: 31 }) });
  game.run(0.2); assert.deepEqual([card(game), building(game)], [null, 1]);
  const other = loadGame({ save: makeSave({ ...near }) }); other.run(0.2);
  const first = shape(other); game.click('exportFile');
  return Promise.resolve().then(() => { other.importText(game.downloads[0].text); other.run(0.2); assert.deepEqual([card(other), building(other)], [null, 1]); assert.notEqual(shape(other), first); });
});

test('new look: reduced motion swaps it at once and only shows the name', () => {
  const game = ready(1); game.tick('calmBox', true); game.buy('squish'); game.run(0.05);
  assert.deepEqual([card(game), building(game)], ['Salvaged', 1]);
});

test('looks: glow and particles stay within their limit, and reduced motion has no particles', () => {
  for (const calm of [false, true]) starts.forEach((squish, tier) => {
    const game = loadGame({ save: makeSave({ ...near, squish }) }); game.tick('calmBox', calm);
    let most = 0; for (let i = 0; i < 40; i++) { game.run(0.05); most = Math.max(most, game.see().view.haze.count); }
    const halo = tiers[tier].halo ? 1 : 0, { motes, sparks, steam } = tiers[tier], others = 2 * tiers[0].sparks; // the Scrap things of the astronaut and the golem spark too
    assert.ok(motes + sparks + steam <= particles.most);
    if (calm) assert.equal(most, halo); else assert.ok(most <= halo + motes + sparks + steam + others && (most > halo || !(motes + sparks + steam)), `${tiers[tier].name}: ${most}`);
  });
});

test('Shop: shows the look now, the next one, and how many levels it takes', () => {
  const line = squish => { const game = loadGame({ save: makeSave({ ...near, squish }) }); game.click('shopBtn'); return game.html('rows').match(/<div class="look"><(?:(?!<\/div>).)*Squisher look.*?<\/div>/)[0].replace(/<br>/g, ' ').replace(/<[^>]*>/g, ''); };
  assert.equal(line(0), 'Squisher look: Scrap Next: Salvaged in 4 levels');
  assert.equal(line(17), 'Squisher look: Refined Next: Advanced in 1 level');
  assert.equal(line(31), 'Squisher look: Legendary The best look there is');
});
