import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGame, makeSave, LAYOUT } from './helpers/load-game.js';

const numbers = LAYOUT.map((_, i) => i);

test('Rusty starts with 158 pieces: 40, 40, 34, 26 and 18 per zone', () => {
  const perZone = [0, 0, 0, 0, 0];
  LAYOUT.forEach(j => perZone[j.zone]++);
  assert.deepEqual(perZone, [40, 40, 34, 26, 18]);
});

test('cleaned percent rounds down and shows 100% only when nothing is left', () => {
  const EXPECTED = [[0, 0], [1, 0], [2, 1], [78, 49], [79, 50], [157, 99], [158, 100]];
  for (const [cleaned, percent] of EXPECTED) {
    const game = loadGame({ save: makeSave({ left: numbers.slice(cleaned) }) });
    assert.equal(game.text('pct'), `${percent}%`, `${cleaned} of 158 cleaned`);
  }
});

test('junk counts as cleaned when picked up, before it is squished', () => {
  const [a] = numbers;
  // Picking one up moves 78 of 158 cleaned (49%) to 79 (50%).
  const left = [a, ...numbers.slice(-79)];
  const game = loadGame({ save: makeSave({ left, px: LAYOUT[a].x, py: LAYOUT[a].y }) });
  assert.equal(game.text('pct'), '49%');
  game.run(0.05);
  assert.equal(game.text('pct'), '50%');
  assert.equal(game.save().cubes, 0);
});

test('a zone is announced clean only when its last piece is gone', () => {
  const [a] = numbers;
  const other = numbers.findLast(i => LAYOUT[i].zone === 0);
  const at = { px: LAYOUT[a].x, py: LAYOUT[a].y };
  const notYet = loadGame({ save: makeSave({ left: [a, other, 157], ...at }) });
  notYet.run(0.05);
  assert.equal(notYet.save().alive[a], '0');
  assert.notEqual(notYet.text('toast'), 'Can Pile is clean!');
  const clean = loadGame({ save: makeSave({ left: [a, 157], ...at }) });
  clean.run(0.05);
  assert.equal(clean.text('toast'), 'Can Pile is clean!');
  assert.equal(clean.save().done, 0, 'the planet is not finished yet');
});

test('cleaning the last piece on the planet finishes Rusty and shows the win message', () => {
  const [a] = numbers;
  const game = loadGame({ save: makeSave({ left: [a], px: LAYOUT[a].x, py: LAYOUT[a].y }) });
  game.run(0.05);
  assert.equal(game.save().done, 1);
  assert.equal(game.isOpen('win'), false);
  game.run(3);
  assert.equal(game.isOpen('win'), true);
});
