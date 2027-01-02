import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { loadSave, newGame } from '../src/logic/game.js';
import { carryLimit } from '../src/logic/belly.js';
import { golemRoom } from '../src/logic/ladder.js';
import { packSave } from '../src/logic/save-format.js';
import { BASE_FRAME, frameTowards, savedPlace } from '../src/logic/planet.js';
import { loadGame, makeOldSave, makeSave, LAYOUT, START } from './helpers/load-game.js';
import { CLEANING, DATA, FEEL, RUSTY, TOOLS, TOTAL_JUNK, costs, top } from './helpers/data.js';

// A real save, written by the unchanged prototype while it was played in Chromium.
const RAW = fs.readFileSync(new URL('./fixtures/junk-golem-v1-save.json', import.meta.url), 'utf8');
const REAL = JSON.parse(RAW);
const PARTS = Object.keys(DATA.vehicles.parts); // a save with their regions clean has them

/** The same save? Names the fields that differ, because the junk list is long. */
const same = (a, b) => assert.equal([...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k])).join(), '');

test('a real junk-golem-v1 save loads with its progress moved to today\'s Rusty, and keeps a copy', () => {
  const game = loadGame({ save: RAW }), s = game.save(), first = game.see().game;
  assert.deepEqual(Object.keys(s).sort(), Object.keys(makeSave()).sort());
  assert.equal(s.alive.length, TOTAL_JUNK);
  assert.ok(s.cubes >= REAL.cubes && s.belly >= REAL.belly && s.wheels >= REAL.wheels);
  const share = REAL.alive.slice(0, 40).split('0').length - 1;
  assert.ok(Math.abs(1 - first.regionLeft[0] / first.regionTotal[0] - share / 40) < 0.02, 'the same share of Rust Flats is clean');
  assert.equal(game.isOpen('intro'), false);
  assert.deepEqual(game.storedOld(), REAL);
  same(loadGame({ save: s }).save(), s); // it is only moved once
  assert.equal(loadGame({ save: s }).storedOld(), null);
});

test('format 7 to 8: everyone keeps their tool, their region, their share of every pile, and is richer, with a copy of the old save', () => {
  const flats = LAYOUT.map((_, i) => i).filter(i => LAYOUT[i].region > 0), half = flats.filter((i, k) => LAYOUT[i].region > 1 || k % 2);
  for (const scoop of [0, 1, 2, 3, 4]) {
    const old = makeOldSave({ scoop, belly: 5, squish: 4, wheels: 2, golemTier: 1, golemCarry: 1, cubes: 120, cargo: 6, slots: 6, crunched: [5, 5], left: scoop ? half : undefined, zoom: 70 });
    const game = loadGame({ save: old }), s = game.save(), { cleared, regionLeft, regionTotal } = game.see().game;
    assert.equal(s.scoop, scoop * TOOLS.levelsEach);
    RUSTY.regions.forEach(({ needsScoop }, z) => assert.equal(s.scoop >= needsScoop, scoop >= z, `region ${z}`));
    for (const [id, was] of [['belly', 5], ['squish', 4], ['wheels', 2], ['golem', 2]]) assert.ok(s[id] >= was && s[id] <= top(id), id);
    assert.ok(s.cubes >= 120 + 16 && s.cubes <= CLEANING.mostCubes);
    assert.deepEqual([s.cargo, s.slots, s.zoom], [0, 0, 70]);
    if (scoop) { assert.deepEqual([...cleared], [1, 0, 0, 0, 0]); assert.ok(Math.abs(regionLeft[1] / regionTotal[1] - .5) < .03); assert.equal(s.boosts[0], CLEANING.milestones.length); }
    for (const gone of ['crunched', 'golemTier', 'golemCarry', 'golemSpeed', 'golemPieces']) assert.equal(gone in s, false, gone);
    assert.deepEqual(game.storedBeforeLayers(), old);
    same(loadGame({ save: s }).save(), s);
    assert.equal(loadGame({ save: s }).storedBeforeLayers(), null);
  }
  const top7 = loadGame({ save: makeOldSave({ scoop: 4, belly: 11, squish: 11, wheels: 5, golemTier: 2, golemCarry: 2, golemSpeed: 2, cubes: 1e7 }) }).save();
  for (const id of ['belly', 'squish', 'wheels', 'golem']) assert.equal(top7[id], top(id), `the top ${id} stays the top`);
  assert.ok(top7.cubes <= CLEANING.mostCubes);
});

test('format 7 to 8: saves with machines keep every one of them', () => {
  const built = [{ kind: 'compactor', square: 1234, dir: 0 }, { kind: 'belt', square: 1235, dir: 2 }, { kind: 'windmill', square: 1300, dir: 0 }];
  const s = loadGame({ save: makeOldSave({ scoop: 3, built, carried: ['tire', 'car', ''] }) }).save();
  assert.deepEqual(s.built, built);
  assert.deepEqual([s.carried, s.worths], [['', '', ''], [0, 0, 0]], 'what was on them is paid out');
  assert.ok(s.cubes > 0);
});

test('format 7 to 8: nobody is left too poor for the next tool', () => {
  for (const scoop of [0, 1, 2, 3]) {
    const game = loadGame({ save: makeOldSave({ scoop, left: LAYOUT.map((_, i) => i).filter(i => LAYOUT[i].region > scoop) }) });
    assert.ok(game.save().cubes >= costs('scoop').slice(scoop * TOOLS.levelsEach, (scoop + 1) * TOOLS.levelsEach).reduce((a, b) => a + b), `tool ${scoop}`);
  }
});

test('every field of a late-game save survives loading and saving', () => {
  const late = makeSave({
    left: [TOTAL_JUNK - 8, TOTAL_JUNK - 1], cubes: 4321, crumbs: 37, scoop: top('scoop'), belly: top('belly'), wheels: 3, squish: 2, golem: 12, golemCargo: 51, golemUnits: 4, pads: [0, 1, 0, 1, 0], golemLook: { body: 'drum', paint: 'rose', trim: 'bone', eyes: 'lilac', extra: 'flag' },
    wind: 2, magnet: 1, cargo: 97, slots: 13, ...savedPlace(frameTowards(DATA, BASE_FRAME, { away: 77, bearing: 200 }).at), done: 1, zoom: 80, parts: PARTS, last: 'rover', driving: 'rover',
    vehicles: { rover: { speed: 3, cargo: 1, power: 2, look: { ...DATA.looks.rover.start, decal: 'star' }, ...savedPlace(frameTowards(DATA, BASE_FRAME, { away: 77, bearing: 200 }).at) } },
  });
  same(loadGame({ save: late }).save(), late);
  const g = loadSave(DATA, newGame(DATA, LAYOUT.map(j => ({ ...j, r: 10 }))), late);
  same(packSave(g), late);
  assert.ok(late.slots < carryLimit(DATA, late) && late.golemUnits < golemRoom(DATA, late));
});

test('the junk list matches old saves, which list junk by position in this order', () => {
  // Saves store only a 1 or 0 per piece. If the order or places change,
  // old saves would bring back the wrong junk. So these are NOT read from
  // data/: changing Rusty's junk counts or layout there must fail here. Then saves
  // from before have to be moved over, as src/logic/old-rusty.js does.
  const hashOf = text => createHash('sha256').update(text).digest('hex').slice(0, 16);
  // This one is from the flat map with five zones, so those saves list exactly the same pieces.
  assert.equal(hashOf(LAYOUT.map(j => `${j.type},${j.region}`).join(';')), '3543c064861933f8');
  const hash = hashOf(LAYOUT.map(j => `${j.type},${j.region},${j.at.map(n => Math.round(n * 10000) + 0)}`).join(';'));
  assert.equal(hash, 'bd46b9c29746ad10');
});

test('with no save, a new game starts from zero and shows the character creator, then the intro', () => {
  const game = loadGame();
  assert.deepEqual([game.isOpen('creator'), game.isOpen('intro')], [true, false], 'first the character creator');
  same(game.save(), makeSave({ ...START, seen: 0, made: 0 }));
  game.click('creatorDone');
  assert.deepEqual([game.isOpen('creator'), game.isOpen('intro'), game.stored().made], [false, true, 1]);
});

test('an unreadable save starts a new game instead of crashing', () => {
  assert.deepEqual(loadGame({ save: '{oops' }).save(), loadGame().save());
});

test('a save with missing fields gets starting values for them', () => {
  const s = loadGame({ save: { cubes: 42, scoop: 2, pads: [0, 0, 0, 0, 0] } }).save();
  same(s, { ...makeSave({ cubes: 42, scoop: 2 }), ...START, seen: 0, made: 0 });
});

test('a junk list of the wrong length is ignored, and the rest still loads', () => {
  const s = loadGame({ save: makeSave({ cubes: 42, alive: '000' }) }).save();
  same(s, makeSave({ cubes: 42 }));
});

test("Claude's snapshot is used before the browser save, and round-trips", () => {
  const state = makeSave({ cubes: 99, left: [3], parts: PARTS });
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
  const save = makeSave({ cubes: 500, scoop: 3, golem: 2, golemUnits: 1, golemCargo: 1, pads: [0, 1, 0, 0, 0], cargo: 4, slots: 4, left: [1, 2], done: 1, zoom: 70, parts: PARTS, vehicles: { rover: { speed: 0, cargo: 0, power: 0, look: DATA.looks.rover.start, ...savedPlace(frameTowards(DATA, BASE_FRAME, { away: 20, bearing: 50 }).at) } }, last: 'rover' });
  const game = loadGame({ save });
  game.click('reset');
  same(game.save(), save);
  game.run(FEEL.startOverConfirmSeconds + 0.1); // too slow: the first tap is forgotten
  const before = game.save();
  game.click('reset');
  same(game.save(), before);
  game.click('reset');
  same(game.stored(), makeSave({ ...START, zoom: 70, made: 0 })); // the zoom is how you like to play, not progress
  assert.equal(game.text('pct'), '0%');
});
