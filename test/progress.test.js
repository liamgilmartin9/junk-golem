import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGame, makeSave, on, LAYOUT } from './helpers/load-game.js';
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

test('cleaned percent rounds down and shows 100% only when nothing is left', () => {
  const half = Math.ceil(TOTAL_JUNK / 2);
  for (const cleaned of [0, 1, 2, half - 1, half, last, TOTAL_JUNK]) {
    const percent = Math.floor(100 * cleaned / TOTAL_JUNK);
    const game = loadGame({ save: makeSave({ left: numbers.slice(cleaned) }) });
    assert.equal(game.text('pct'), `${percent}%`, `${cleaned} of ${TOTAL_JUNK} cleaned`);
  }
});

test('junk counts as cleaned when picked up, before it is squished', () => {
  const [a] = numbers;
  // Picking one up moves the planet from just under half clean to half clean.
  const left = [a, ...numbers.slice(-Math.floor(TOTAL_JUNK / 2))]; // one more than half
  const game = loadGame({ save: makeSave({ left, ...on(LAYOUT[a].at) }) });
  assert.equal(game.text('pct'), '49%');
  game.run(0.05);
  assert.equal(game.text('pct'), '50%');
  assert.equal(game.save().cubes, 0);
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
