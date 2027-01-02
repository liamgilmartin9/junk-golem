import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGame, makeSave, on, LAYOUT, REGION_JUNK } from './helpers/load-game.js';
import { FEEL, RUSTY, TOTAL_JUNK } from './helpers/data.js';

const numbers = LAYOUT.map((_, i) => i);

const last = TOTAL_JUNK - 1;

test(`Rusty starts with all ${TOTAL_JUNK} pieces, each type in its own region`, () => {
  RUSTY.regions.forEach((region, z) => {
    const placed = {};
    LAYOUT.filter(j => j.region === z).forEach(j => { placed[j.type] = (placed[j.type] ?? 0) + 1; });
    assert.deepEqual(placed, Object.fromEntries(region.junk.map(({ type, count }) => [type, count])), region.name);
  });
  assert.equal(LAYOUT.length, TOTAL_JUNK);
});

test('the percents count junk, not pieces, and show 100% only when nothing is left', () => {
  const show = save => { const game = loadGame({ save: makeSave(save) }); game.run(0.05); return [game.text('whereName'), game.text('wherePct'), game.text('pct')]; };
  assert.deepEqual(show({}), ['Rust Flats', '0%', '0%']);
  const flats = numbers.filter(i => LAYOUT[i].region === 0), others = numbers.filter(i => LAYOUT[i].region !== 0), many = 50, planet = REGION_JUNK.reduce((a, b) => a + b);
  // 100 pieces with 50 junk each. On the planet Junk Mountain counts most, because it has most junk.
  const [name, region] = show({ left: [...flats.slice(0, 100), last], each: many });
  assert.equal(name, 'Rust Flats');
  const sure = Math.floor(100 * (1 - 100 * many / REGION_JUNK[0]));
  assert.equal(region, `${sure}%`);
  assert.deepEqual(show({ left: others }), ['Rust Flats', '100%', '99%']);
  assert.deepEqual(show({ left: [last] })[2], '99%');
  assert.deepEqual(show({ left: [] }), ['Rust Flats', '100%', '100%']);
  assert.ok(planet > 1e11 * .9);
});

test('region sizes: from tens of thousands in Rust Flats to tens of billions in Junk Mountain', () => {
  assert.ok(REGION_JUNK[0] >= 1e4 && REGION_JUNK[0] < 1e5 && REGION_JUNK[4] >= 1e10 && REGION_JUNK[4] < 1e11, `${REGION_JUNK}`);
  REGION_JUNK.slice(1).forEach((n, i) => assert.ok(n > 2 * REGION_JUNK[i]));
});

test('junk counts as cleaned when picked up, before it is sold', () => {
  const [a] = numbers, game = loadGame({ save: makeSave({ left: [a, last], ...on(LAYOUT[a].at) }) });
  game.run(0.05);
  assert.equal(game.text('wherePct'), '100%');
  assert.deepEqual([game.save().cubes, game.save().slots], [0, 1]);
});

test('a region is announced clean only when its last piece is gone', () => {
  const [a] = numbers;
  const other = numbers.findLast(i => LAYOUT[i].region === 0);
  const at = { ...on(LAYOUT[a].at) };
  const notYet = loadGame({ save: makeSave({ left: [a, other, last], ...at }) });
  notYet.run(0.05);
  assert.equal(notYet.save().alive[a], '0');
  assert.notEqual(notYet.text('toast'), `${RUSTY.regions[0].name} is clean!`);
  const clean = loadGame({ save: makeSave({ left: [a, last], ...at }) });
  clean.run(0.05);
  assert.equal(clean.text('toast'), `${RUSTY.regions[0].name} is clean!`);
  assert.equal(clean.save().done, 0, 'the planet is not finished yet');
});

test('cleaning the last piece on the planet finishes Rusty and shows the win message', () => {
  const [a] = numbers;
  const game = loadGame({ save: makeSave({ left: [a], ...on(LAYOUT[a].at) }) });
  game.run(0.05);
  assert.equal(game.save().done, 1);
  assert.equal(game.isOpen('win'), false);
  game.run(FEEL.winMessageDelaySeconds + 0.5);
  assert.equal(game.isOpen('win'), true);
});
