// The shared look ladder: which look belongs to which level, and the moment something gets a new one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calmLook, lookProgress, lookTier, looksOf, nextLook, stepLook, turnSpeed } from '../src/logic/look-ladder.js';
import { toolHasPart } from '../src/logic/ladder.js';
import { DATA, LADDER, LADDER_LEVELS, TOOLS } from './helpers/data.js';
import { freeze } from './helpers/freeze.js';

const { items, tiers, tierUp } = LADDER;

test('look ladder: five looks, from Scrap to Legendary, and every upgrade has its place on it', () => {
  assert.deepEqual(tiers.map(t => t.name), ['Scrap', 'Salvaged', 'Refined', 'Advanced', 'Legendary']);
  assert.deepEqual(Object.keys(items).sort(), Object.keys(LADDER_LEVELS).sort(), 'everything new that can be upgraded needs its looks in data/lookladder.json');
  for (const id in LADDER_LEVELS) {
    const looks = looksOf(DATA, id);
    assert.equal(looks.length, Object.keys(items[id]).length, `${id} has a look that doesn't exist`);
    looks.forEach(({ level }, i) => assert.ok(Number.isInteger(level) && level <= LADDER_LEVELS[id] && (i === 0 || level > looks[i - 1].level), `${id}: look ${i} at level ${level}`));
  }
});

test('look ladder: each look starts at its level and stays until the next one', () => {
  for (const id in LADDER_LEVELS) for (let level = 0; level <= LADDER_LEVELS[id]; level++) {
    const right = tiers.findLastIndex(t => items[id][t.id] <= level);
    assert.equal(lookTier(DATA, id, level), right < 0 ? null : right, `${id} level ${level}`);
  }
  assert.deepEqual([3, 4, 9, 10, 18, 26, 31].map(level => lookTier(DATA, 'squish', level)), [0, 1, 1, 2, 3, 4, 4]);
  assert.deepEqual([0, 1, 2, 3].map(level => lookTier(DATA, 'wind', level)), [null, 0, 2, 4], 'a short ladder skips some');
});

test('look ladder: the next look, and how many levels are left', () => {
  assert.deepEqual(nextLook(DATA, 'squish', 0), { tier: 1, level: 4, levelsLeft: 4 });
  assert.deepEqual(nextLook(DATA, 'squish', 4), { tier: 2, level: 10, levelsLeft: 6 });
  for (const id in LADDER_LEVELS) assert.equal(nextLook(DATA, id, LADDER_LEVELS[id]), null, id);
});

test('look ladder: every tool is one look', () => {
  TOOLS.tiers.forEach((_, tier) => assert.equal(lookTier(DATA, 'scoop', tier * TOOLS.levelsEach), tier));
});

test('look ladder: a tool gets one more part halfway to the next tool, and the last tool none', () => {
  const has = [...Array(45).keys()].filter(scoop => toolHasPart(DATA, { scoop }));
  assert.deepEqual(has, [0, 10, 20, 30].flatMap(from => [5, 6, 7, 8, 9].map(n => from + n)));
});

const step = (state, more) => stepLook(DATA, freeze(state), { dt: 0.1, goal: state.tier, near: true, ...more });
test('new look: it waits until the player is near, then plays once for about a second', () => {
  let state = calmLook(0), started = 0;
  for (let i = 0; i < 50; i++) { const next = step(state, { goal: 1, near: false }); state = next.state; started += next.started; }
  assert.deepEqual([state, started], [calmLook(0), 0], 'the old look stays while nobody is there');
  ({ state } = step(state, { goal: 1 }));
  assert.deepEqual(state, { tier: 1, from: 0, age: 0 });
  assert.equal(lookProgress(DATA, state), 0);
  let seconds = 0, last = 0;
  for (let ended = false; !ended;) { const next = step(state, { goal: 1, near: false }); ({ ended, state } = next); seconds += 0.1; assert.equal(next.started, false); assert.ok(lookProgress(DATA, state) > last); last = lookProgress(DATA, state); }
  assert.ok(seconds > 0.7 && seconds < 1.3 && Math.abs(seconds - tierUp.seconds) < 0.11, `${seconds} seconds`);
  assert.deepEqual(state, calmLook(1));
  assert.equal(step(state).started, false, 'and not again');
});

test('new look: several at once are one moment, for the last one', () => {
  const { started, state } = step(calmLook(0), { goal: 4 });
  assert.deepEqual([started, state.tier, state.from], [true, 4, 0]);
});

test('new look: it can be skipped, and reduced motion just swaps it', () => {
  assert.deepEqual(step({ tier: 2, from: 1, age: 0.2 }, { skip: true }), { state: calmLook(2), started: false, ended: true });
  assert.deepEqual(step(calmLook(1), { goal: 2, calm: true }), { state: calmLook(2), started: true, ended: true });
  assert.deepEqual(step(calmLook(3), { goal: 0, near: false }), { state: calmLook(0), started: false, ended: false }, 'going back, after starting over, is no moment');
});

test('looks: motion goes from clunky to smooth, and reduced motion is slow and even', () => {
  const range = (tier, calm) => { const all = Array.from({ length: 200 }, (_, i) => turnSpeed(DATA, tier, i / 20, calm)); return [Math.min(...all), Math.max(...all)]; };
  assert.ok(range(0, false)[0] < 0.01 && range(0, false)[1] > 0.3, 'Scrap stops and goes');
  for (const tier of [2, 3, 4]) { const [least, most] = range(tier, false); assert.equal(least, most, tiers[tier].name); }
  tiers.forEach((t, tier) => { const [least, most] = range(tier, true); assert.ok(least === most && most < t.turnsPerSecond / 2); });
});
