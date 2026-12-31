// Tests src/logic/save-format.js and loading a save directly, without a page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadSave, newGame } from '../src/logic/game.js';
import { layoutJunk } from '../src/logic/layout.js';
import { seededRandom } from '../src/logic/random.js';
import { describeSave, exportSave, freshSave, hasProgress, migrateSave, packSave, readImport, validSave } from '../src/logic/save-format.js';
import { freeze } from './helpers/freeze.js';
import { DATA } from './helpers/data.js';

freeze(DATA);
const REAL = freeze(JSON.parse(fs.readFileSync(new URL('./fixtures/junk-golem-v1-save.json', import.meta.url), 'utf8')));
const NEW = freeze(newGame(DATA, layoutJunk(DATA, seededRandom(DATA.rusty.layout.seed))));
const COUNT = NEW.junk.length;
const valid = changes => validSave(DATA, { ...REAL, ...changes }, COUNT);

test('save rule: a real old save loads into the game and packs back the same', () => {
  const g = loadSave(DATA, NEW, REAL);
  assert.deepEqual(packSave(g), REAL);
  assert.deepEqual(g.golem, { x: REAL.px, y: REAL.py, a: 0 });
  assert.equal(g.zoneLeft.reduce((a, b) => a + b), REAL.alive.replaceAll('0', '').length);
});

test('save rule: missing fields and missing saves get starting values', () => {
  assert.deepEqual(migrateSave(DATA, null), freshSave(DATA));
  assert.deepEqual(migrateSave(DATA, { cubes: 5 }), { ...freshSave(DATA), cubes: 5 });
  assert.deepEqual(migrateSave(DATA, REAL), REAL);
});

test('save rule: loading replaces helpers and clean zones, and starts nothing twice', () => {
  const before = { ...loadSave(DATA, NEW, { ...REAL, helpers: 3 }), time: 50, windmillCubes: 0.5, zone: 2 };
  const alive = NEW.junk.map(j => j.zone === 1 ? '0' : '1').join('');
  const g = loadSave(DATA, before, { ...REAL, helpers: 1, alive });
  assert.equal(g.helpers.length, 1);
  assert.deepEqual(g.cleared, [0, 1, 0, 0, 0]);
  assert.deepEqual([g.zone, g.time, g.windmillCubes], [-1, 50, 0.5]);
});

test('save rule: a junk list that does not match the planet is not used', () => {
  assert.equal(loadSave(DATA, NEW, { ...REAL, alive: '000' }).junk, NEW.junk);
});

test('save rule: only complete saves with possible values are valid', () => {
  assert.equal(valid(), true);
  for (const bad of [{ cubes: -1 }, { cubes: '5' }, { cubes: 1.5 }, { scoop: 5 }, { helpers: 7 }, { slots: 11 }, { px: 3001 }, { py: 901 }, { done: 2 }, { wheels: undefined },
    { alive: '01' }, { alive: 'x'.repeat(COUNT) }, { alive: [...REAL.alive] }]) assert.equal(valid(bad), false, JSON.stringify(bad));
  for (const bad of [null, undefined, 5, 'save']) assert.equal(validSave(DATA, bad, COUNT), false);
});

test('save rule: exported text reads back the same, without extra fields', () => {
  assert.deepEqual(readImport(DATA, ` ${exportSave({ ...REAL, extra: 1 })}\n`, COUNT), { save: REAL });
  assert.deepEqual(JSON.parse(exportSave(REAL)), { game: 'junk-golem', version: 1, save: REAL });
});

test('save rule: a bad import gives only a problem in plain words', () => {
  const text = changes => JSON.stringify({ game: 'junk-golem', version: 1, save: REAL, ...changes });
  for (const [bad, message] of [['  ', /Paste/], ['{', /part of it is missing/], ['null', /isn't a Junk Golem save/], [text({ game: 'x' }), /isn't a Junk Golem save/],
    [text({ version: 2 }), /newer version/], [text({ version: 0 }), /damaged/], [text({ save: { cubes: 1 } }), /damaged/]]) {
    const result = readImport(DATA, bad, COUNT);
    assert.deepEqual(Object.keys(result), ['problem'], bad);
    assert.match(result.problem, message);
  }
});

test('save rule: a new game has no progress, and anything cleaned, earned or bought is progress', () => {
  const fresh = packSave(NEW);
  assert.equal(hasProgress(DATA, fresh), false);
  assert.equal(hasProgress(DATA, { ...fresh, seen: 1, px: 5 }), false, 'driving around is not progress');
  for (const changes of [{ cubes: 1 }, { wind: 1 }, { cargo: 1 }, { alive: fresh.alive.replace('1', '0') }]) assert.equal(hasProgress(DATA, { ...fresh, ...changes }), true, JSON.stringify(changes));
});

test('save rule: a save is described by its percent, rounded down, and cubes', () => {
  assert.equal(describeSave({ alive: '110', cubes: 7 }), '33% green, 7 cubes');
});
