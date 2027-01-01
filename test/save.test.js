import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { updateSave } from '../src/logic/save-format.js';
import { loadGame, makeSave, LAYOUT, START } from './helpers/load-game.js';
import { DATA, FEEL, HEIGHT, TOTAL_JUNK, UPGRADES, WIDTH, top } from './helpers/data.js';

// A real save, written by the unchanged prototype while it was played in Chromium.
const RAW = fs.readFileSync(new URL('./fixtures/junk-golem-v1-save.json', import.meta.url), 'utf8');
const REAL = JSON.parse(RAW);

test('a real junk-golem-v1 save loads with its progress moved to today\'s Rusty, and keeps a copy', () => {
  const game = loadGame({ save: RAW }), now = updateSave(DATA, REAL);
  const s = game.save();
  assert.deepEqual(s, now);
  assert.equal(s.alive.length, TOTAL_JUNK);
  assert.ok(s.cubes >= REAL.cubes && s.belly >= REAL.belly && s.wheels >= REAL.wheels);
  const canShare = text => text.split('0').length - 1;
  assert.equal(canShare(s.alive.slice(0, 800)), Math.floor(800 * canShare(REAL.alive.slice(0, 40)) / 40), 'the same share of Can Pile is clean');
  assert.equal(game.text('belly'), `0/${UPGRADES.belly.capacity[s.belly]}`);
  assert.equal(game.isOpen('intro'), false);
  assert.deepEqual(game.storedOld(), REAL);
  assert.deepEqual(loadGame({ save: s }).save(), s, 'and it is only moved once');
  assert.equal(loadGame({ save: s }).storedOld(), null);
});

test('every field of a late-game save survives loading and saving', () => {
  const late = makeSave({
    left: [TOTAL_JUNK - 8, TOTAL_JUNK - 1], cubes: 4321, scoop: top('scoop'), belly: top('belly'), wheels: 3, squish: 2, helpers: top('helper'),
    wind: 2, magnet: 1, cargo: 97, slots: 13, px: WIDTH - 1766, py: HEIGHT - 333, done: 1, zoom: 80,
  });
  assert.deepEqual(loadGame({ save: late }).save(), late);
});

test('the junk layout matches old saves, which list junk by position in this order', () => {
  // Saves store only a 1 or 0 per piece. If the order or places change,
  // old saves would bring back the wrong junk. So this one is NOT read from
  // data/: changing Rusty's junk counts or layout there must fail here. Then saves
  // from before have to be moved over, as src/logic/old-rusty.js does.
  const text = LAYOUT.map(j => `${j.type},${j.zone},${Math.round(j.x)},${Math.round(j.y)}`).join(';');
  const hash = createHash('sha256').update(text).digest('hex').slice(0, 16);
  assert.equal(hash, '74a558556210d692');
});

test('with no save, a new game starts from zero and shows the intro', () => {
  const game = loadGame();
  assert.equal(game.isOpen('intro'), true);
  assert.deepEqual(game.save(), makeSave({ ...START, seen: 0 }));
});

test('an unreadable save starts a new game instead of crashing', () => {
  assert.deepEqual(loadGame({ save: '{oops' }).save(), loadGame().save());
});

test('a save with missing fields gets starting values for them', () => {
  const s = loadGame({ save: { cubes: 42, scoop: 2 } }).save();
  assert.deepEqual(s, makeSave({ cubes: 42, scoop: 2, ...START, seen: 0 }));
});

test('a junk list of the wrong length is ignored, and the rest still loads', () => {
  const s = loadGame({ save: makeSave({ cubes: 42, alive: '000' }) }).save();
  assert.deepEqual(s, makeSave({ cubes: 42 }));
});

test("Claude's snapshot is used before the browser save, and round-trips", () => {
  const state = makeSave({ cubes: 99, left: [3] });
  const game = loadGame({ save: makeSave({ cubes: 1 }), hot: { state } });
  assert.deepEqual(game.snapshot(), { state });
  assert.equal(loadGame({ save: makeSave({ cubes: 1 }), hot: {} }).text('cubes'), '1');
});

test(`the game saves by itself about every ${FEEL.autosaveSeconds} seconds`, () => {
  const game = loadGame();
  game.run(FEEL.autosaveSeconds - 0.1);
  assert.equal(game.stored(), null);
  game.run(0.3);
  assert.notEqual(game.stored(), null);
});

test('Start over needs a second tap, then clears all progress', () => {
  const save = makeSave({ cubes: 500, scoop: 3, helpers: 2, cargo: 4, slots: 4, left: [1, 2], done: 1, zoom: 70 });
  const game = loadGame({ save });
  game.click('reset');
  assert.deepEqual(game.save(), save);
  game.run(FEEL.startOverConfirmSeconds + 0.1); // too slow: the first tap is forgotten
  const before = game.save();
  game.click('reset');
  assert.deepEqual(game.save(), before);
  game.click('reset');
  assert.deepEqual(game.stored(), makeSave({ ...START, zoom: 70 }), 'the zoom is how you like to play, not progress');
  assert.equal(game.text('pct'), '0%');
});
