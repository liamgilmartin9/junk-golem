// Tests src/logic/save-format.js and loading a save directly, without a page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadSave, newGame } from '../src/logic/game.js';
import { isFlatRusty } from '../src/logic/flat-rusty.js';
import { canChoose, speciesOpen } from '../src/logic/looks.js';
import { layoutJunk } from '../src/logic/layout.js';
import { seededRandom } from '../src/logic/random.js';
import { SAVE_VERSION, addZoom, describeSave, exportSave, freshSave, hasProgress, migrateSave, packSave, readImport, updateSave, validSave } from '../src/logic/save-format.js';
import { moveFrame, distanceBetween, readPlace } from '../src/logic/planet.js';
import { freeze } from './helpers/freeze.js';
import { isOldRusty } from '../src/logic/old-rusty.js';
import { cubesMissing } from '../src/logic/saving-up.js';
import { takeBites } from '../src/logic/regions.js';
import { DATA, OLD_RUSTY, VIEW, top } from './helpers/data.js';

freeze(DATA);
const OLD = freeze(JSON.parse(fs.readFileSync(new URL('./fixtures/junk-golem-v1-save.json', import.meta.url), 'utf8')));
const NEW = freeze(newGame(DATA, layoutJunk(DATA, seededRandom(DATA.rusty.layout.seed))));
/** The same save in today's format. */
const REAL = freeze(packSave(loadSave(DATA, NEW, OLD)));
/** The same save? Names the fields that differ, because the junk list is long. */
const same = (a, b) => assert.equal([...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k])).join(), '');
const COUNT = NEW.junk.length;
const valid = changes => validSave(DATA, { ...REAL, ...changes }, COUNT);

test('save rule: a real old save loads into the game and packs back the same', () => {
  const g = loadSave(DATA, NEW, REAL);
  same(packSave(g), REAL);
  for (const place of [REAL, { px: 6000, py: 0, pz: -8000 }, { px: 0, py: -10000, pz: 0 }]) assert.ok(distanceBetween(DATA, loadSave(DATA, NEW, { ...REAL, px: place.px, py: place.py, pz: place.pz }).player.at, readPlace(place)) < 1e-4);
  assert.ok(g.regionLeft[0] < g.regionTotal[0] && g.regionLeft[0] > 0);
  assert.equal(validSave(DATA, REAL, COUNT), true);
});

test('save rule: missing fields and missing saves get starting values', () => {
  assert.deepEqual(migrateSave(DATA, null), freshSave(DATA));
  assert.deepEqual(migrateSave(DATA, { cubes: 5, pads: [0, 0, 0, 0, 0] }), { ...freshSave(DATA), cubes: 5 });
  same(migrateSave(DATA, REAL), REAL);
  assert.equal(migrateSave(DATA, { ...OLD, zoom: 0 }).zoom, 0, 'first person is kept');
});

/** What is left of a save when whole regions are clean. */
const cleanRegions = (...regions) => { const g = loadSave(DATA, NEW, REAL), piles = NEW.patches.map((p, k) => regions.includes(p.region) ? [0, 0, 0] : [NEW.piles[k].layers, NEW.piles[k].upper, NEW.piles[k].below]); return { ...packSave(g), piles, bitten: [], alive: NEW.junk.map(j => regions.includes(j.region) ? '0' : '1').join('') }; };

test('save rule: loading replaces the golem and clean regions, and starts nothing twice', () => {
  const far = loadSave(DATA, NEW, { ...REAL, golem: 9, golemUnits: 200 });
  const before = { ...far, companion: { ...far.companion, ...moveFrame(DATA, far.player, 3000, 0), target: 5 }, time: 50, windmillCubes: 0.5, region: 2 };
  const g = loadSave(DATA, before, { ...cleanRegions(1), golem: 1, golemUnits: 0 });
  assert.deepEqual([g.save.golem, g.save.golemUnits, g.companion.target], [1, 0, null]);
  assert.ok(distanceBetween(DATA, g.companion.at, g.player.at) < 100, 'it arrives with the player');
  assert.deepEqual(g.cleared, [0, 1, 0, 0, 0]);
  assert.equal(g.save.boosts[1], DATA.cleaning.milestones.length, 'with its milestones');
  assert.deepEqual([g.region, g.time, g.windmillCubes], [-1, 50, 0.5]);
});

test('save rule: layers, bites, pads and milestones come back exactly', () => {
  let g = loadSave(DATA, NEW, { ...REAL, pads: [0, 1, 0, 1, 0] });
  for (const p of [2, 2, 2, 40]) g = takeBites(DATA, g, g.patches[p].pieces.map(i => ({ i, most: 77 }))).game; // some layers go, others are bitten
  const saved = packSave(g), again = loadSave(DATA, NEW, saved);
  assert.ok(saved.bitten.length > 0);
  for (const key of ['piles', 'patchLeft', 'regionLeft', 'cleared']) assert.deepEqual(again[key], g[key], key);
  assert.ok(again.junk.every((j, i) => j.left === g.junk[i].left && Boolean(j.alive) === Boolean(g.junk[i].alive)));
  assert.deepEqual(again.save.pads, [0, 1, 0, 1, 0]);
  same(packSave(again), saved);
  assert.ok(exportSave(saved).length < 1e6, 'and fits the biggest file that can be loaded');
});

test('save rule: piles that cannot be right are not used, and the junk list decides', () => {
  const g = loadSave(DATA, NEW, { ...REAL, piles: NEW.patches.map(() => [1, 1e15, 0]) });
  assert.ok(g.regionLeft.every((left, z) => left <= g.regionTotal[z]));
});

test('save rule: a junk list that does not match the planet is not used', () => {
  assert.deepEqual(loadSave(DATA, NEW, { ...REAL, alive: '000' }).regionLeft, NEW.regionTotal);
});

test('save rule: only complete saves with possible values are valid', () => {
  assert.equal(valid(), true);
  for (const bad of [{ cubes: -1 }, { cubes: '5' }, { cubes: 1.5 }, { cubes: 1e15 }, { crumbs: 100 }, { scoop: top('scoop') + 1 }, { golem: top('golem') + 1 }, { golemUnits: 1e9 }, { pads: undefined }, { pads: [0, 0, 0, 0, 2] }, { boosts: [0, 0] }, { piles: undefined }, { piles: [[1, 2]] }, { bitten: [[1, -1]] }, { worths: undefined }, { golemCargo: -1 }, { made: undefined }, { look: undefined }, { look: { ...REAL.look, body: 'x' } }, { look: { ...REAL.look, species: 'tinkerkin' } }, { look: { ...REAL.look, visor: undefined } }, { look: { ...REAL.look, primary: 'constructor' } }, { golemLook: null }, { golemLook: { ...REAL.golemLook, extra: 'hat' } }, { slots: 1e9 }, { px: 10001 }, { py: 9000 }, { pz: 0.5 }, { pz: undefined }, { px: 0, py: 0, pz: 0 }, { done: 2 }, { wheels: undefined }, { zoom: undefined }, { zoom: -1 }, { zoom: 101 }, { zoom: 3.5 },
    { alive: '01' }, { alive: 'x'.repeat(COUNT) }, { alive: [...REAL.alive] }]) assert.equal(valid(bad), false, JSON.stringify(bad));
  for (const bad of [null, undefined, 5, 'save']) assert.equal(validSave(DATA, bad, COUNT), false);
});

test('save rule: exported text reads back the same, without extra fields', () => {
  same(readImport(DATA, ` ${exportSave({ ...REAL, extra: 1 })}\n`, COUNT).save, REAL);
  assert.deepEqual(JSON.parse(exportSave(REAL)), { game: 'junk-golem', version: SAVE_VERSION, save: REAL });
});

test('save rule: version 1 saves, from before the camera could zoom, start at the default zoom', () => {
  assert.equal('zoom' in OLD, false);
  const text = JSON.stringify({ game: 'junk-golem', version: 1, save: OLD });
  same(packSave(loadSave(DATA, NEW, readImport(DATA, text, COUNT).save)), REAL);
  assert.deepEqual(addZoom(DATA, { ...OLD, zoom: 80 }), { ...OLD, zoom: 80 });
  assert.equal(addZoom(DATA, null), null);
});

test('save rule: a bad import gives only a problem in plain words', () => {
  const text = changes => JSON.stringify({ game: 'junk-golem', version: SAVE_VERSION, save: REAL, ...changes });
  for (const [bad, message] of [['  ', /Paste/], ['{', /part of it is missing/], ['null', /isn't a Junk Golem save/], [text({ game: 'x' }), /isn't a Junk Golem save/],
    [text({ version: SAVE_VERSION + 1 }), /newer version/], [text({ version: 0 }), /damaged/], [text({ save: { cubes: 1 } }), /damaged/], [text({ save: OLD }), /damaged/], [text({ version: 1, save: { cubes: 1 } }), /damaged/], [text({ version: 1, save: null }), /damaged/]]) {
    const result = readImport(DATA, bad, COUNT);
    assert.deepEqual(Object.keys(result), ['problem'], bad);
    assert.match(result.problem, message);
  }
});

test('save rule: a new game has no progress, and anything cleaned, earned or bought is progress', () => {
  const fresh = packSave(NEW);
  assert.equal(hasProgress(DATA, fresh), false);
  assert.equal(hasProgress(DATA, { ...fresh, seen: 1, px: 5, pz: 9, zoom: 80 }), false, 'driving around and zooming are not progress');
  for (const changes of [{ cubes: 1 }, { wind: 1 }, { cargo: 1 }, { bitten: [[3, 5]] }, { alive: fresh.alive.replace('1', '0') }]) assert.equal(hasProgress(DATA, { ...fresh, ...changes }), true, JSON.stringify(changes));
});

test('save rule: a save is described by its tool and cubes', () => {
  assert.equal(describeSave(DATA, { scoop: 12, cubes: 7200 }), 'Scoop, tool power level 12, 7.2K cubes');
});

// Saves from when Rusty had 158 pieces of junk.
const OLD_LIST = OLD_RUSTY.junk.flatMap((region, z) => region.flatMap(({ type, count }) => Array.from({ length: count }, () => ({ type, region: z }))));
/** An old save. cleared: says of each old piece whether it is gone. */
const old = (cleared, changes) => ({ ...OLD, alive: OLD_LIST.map(j => cleared(j) ? '0' : '1').join(''), ...changes });
const left = (save, test) => NEW.junk.filter((j, i) => test(j) && save.alive[i] === '1').length;

test('old Rusty: the junk of the old save fixture is recognised, and today\'s is not', () => {
  assert.equal(OLD_LIST.length, 158);
  assert.equal(isOldRusty(DATA, OLD), true);
  for (const other of [REAL, null, {}, { alive: '01' }, { alive: 'x'.repeat(158) }]) assert.equal(isOldRusty(DATA, other), false);
  assert.equal(updateSave(DATA, REAL), REAL);
});

test('old Rusty: clean regions stay clean, others keep their share, and nothing else is clean', () => {
  const s = updateSave(DATA, old(j => j.region < 2 || j.region === 2 && j.type === 'box', { scoop: 2 }));
  assert.equal(left(s, j => j.region < 2), 0);
  assert.equal(left(s, j => j.region === 2 && j.type === 'box'), 0);
  const kept = j => j.region === 2 && j.type !== 'box' || j.region > 2;
  assert.equal(left(s, kept), NEW.junk.filter(kept).length);
  const almost = updateSave(DATA, { ...OLD, scoop: 1, alive: OLD_LIST.map((j, i) => j.region > 0 || i === 7 ? '1' : '0').join('') });
  assert.ok(left(almost, j => j.region === 0) > 0, 'one can left is not a clean region');
  const all = updateSave(DATA, old(() => true, { done: 1 }));
  assert.equal(left(all, () => true), 0);
  assert.equal(all.done, 1);
});

const gameOf = save => loadSave(DATA, NEW, save);

test('old Rusty: upgrades never go down, the top stays the top, and a load is paid out', () => {
  const tops = OLD_RUSTY.topLevels, s = packSave(gameOf(old(() => false, { ...tops, helpers: 6, cargo: 300, slots: 150, cubes: 1234 })));
  for (const id of ['belly', 'wheels', 'squish', 'wind', 'magnet', 'golem']) assert.equal(s[id], top(id), id);
  assert.equal(s.scoop, DATA.rusty.regions.at(-1).needsScoop, 'the last tool');
  assert.ok(s.cubes >= 1234 + 300 && s.cargo === 0 && s.slots === 0);
  assert.equal(validSave(DATA, s, COUNT), true);
  const without = packSave(gameOf(old(() => false, { ...tops, helpers: 6, cubes: 1234 })));
  assert.ok(s.cubes > without.cubes, 'what was being carried is sold');
  const low = packSave(gameOf(old(() => false, { belly: 2, squish: 1, wheels: 0 })));
  assert.ok(low.belly >= 2 && low.squish >= 1 && low.wheels === 0);
});

test('old Rusty: nobody is left without the cubes for the next tool', () => {
  // Everything the tool could lift was collected and spent.
  for (let scoop = 0; scoop < 4; scoop++) assert.equal(cubesMissing(DATA, gameOf(old(j => DATA.junk.types[j.type].tier <= scoop, { scoop, belly: 0, cubes: 3 }))), 0);
});

test('old Rusty: save files from versions 1 and 2 are moved over too', () => {
  const file = (version, save) => JSON.stringify({ game: 'junk-golem', version, save }), load = text => packSave(gameOf(readImport(DATA, text, COUNT).save));
  same(load(file(1, OLD)), REAL);
  same(load(file(2, { ...OLD, zoom: 80 })), { ...REAL, zoom: 80 });
});

// Saves from when the Shop sold helper bots and the player was the golem. This one is from that version of the game.
const HELPERS = freeze(JSON.parse(fs.readFileSync(new URL('./fixtures/junk-golem-v4-helpers-save.json', import.meta.url), 'utf8')));
test('old helpers: a real save keeps everything else, and its helpers become Golem power', () => {
  const s = packSave(loadSave(DATA, NEW, HELPERS));
  assert.equal(HELPERS.helpers, 4);
  assert.deepEqual([s.scoop, s.seen, s.zoom, s.px, s.py, s.pz, s.done], [HELPERS.scoop * DATA.tools.levelsEach, HELPERS.seen, HELPERS.zoom, HELPERS.px, HELPERS.py, HELPERS.pz, HELPERS.done]);
  assert.equal(s.golem, Math.ceil(top('golem') * 4 / 6), 'the same share of the ladder');
  assert.equal(validSave(DATA, s, COUNT), true);
  same(packSave(loadSave(DATA, NEW, s)), s); // it is only moved once
  same(packSave(loadSave(DATA, NEW, readImport(DATA, JSON.stringify({ game: 'junk-golem', version: 4, save: HELPERS }), COUNT).save)), s);
  for (const bad of [7, -1, 1.5, '3']) assert.match(readImport(DATA, JSON.stringify({ game: 'junk-golem', version: 4, save: { ...HELPERS, helpers: bad } }), COUNT).problem ?? 'damaged', /damaged/);
  for (let helpers = 0; helpers < 6; helpers++) assert.ok(updateSave(DATA, { ...HELPERS, helpers }).golem < updateSave(DATA, { ...HELPERS, helpers: helpers + 1 }).golem);
});

test('format 8: an old save that says it is new, or the other way round, is refused instead of guessed at', () => {
  const file = (version, save) => JSON.stringify({ game: 'junk-golem', version, save });
  assert.match(readImport(DATA, file(7, REAL), COUNT).problem, /damaged/);
  assert.match(readImport(DATA, file(8, HELPERS), COUNT).problem, /damaged/);
});

test('looks: a look with choices that do not exist or are locked gets the starting ones, and the rest stays', () => {
  const look = { species: 'tinkerkin', body: 'slim', primary: 'toString', helmet: 'crest' }, { start } = DATA.looks.astronaut;
  assert.deepEqual(migrateSave(DATA, { ...REAL, look }).look, { ...start, body: 'slim', helmet: 'crest' });
  assert.deepEqual(migrateSave(DATA, { ...REAL, done: 1, look }).look, { ...start, species: 'tinkerkin', body: 'slim', helmet: 'crest' });
  for (const broken of [null, 5, 'x']) same(migrateSave(DATA, { ...REAL, look: broken, golemLook: broken }), REAL);
});

test('looks: a species is unlocked by restoring its planet, and one is there from the start', () => {
  const open = done => Object.keys(DATA.species).filter(id => speciesOpen(DATA, { done }, id));
  assert.deepEqual([open(0), open(1)], [['nubbin'], ['nubbin', 'tinkerkin']]);
  assert.equal(canChoose(DATA, { done: 0 }, 'astronaut', 'species', 'tinkerkin'), false);
  assert.equal(canChoose(DATA, { done: 0 }, 'golem', 'extra', 'cone'), true);
});

test('looks: dressing up is not progress', () => {
  const fresh = packSave(NEW);
  assert.equal(hasProgress(DATA, { ...fresh, made: 1, look: { ...fresh.look, body: 'slim' }, golemLook: { ...fresh.golemLook, extra: 'flag' } }), false);
  assert.equal(hasProgress(DATA, { ...fresh, golemUnits: 1, golemCargo: 1 }), true);
});
