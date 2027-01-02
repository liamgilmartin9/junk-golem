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
import { DATA, OLD_RUSTY, UPGRADES, VIEW, top } from './helpers/data.js';

freeze(DATA);
const OLD = freeze(JSON.parse(fs.readFileSync(new URL('./fixtures/junk-golem-v1-save.json', import.meta.url), 'utf8')));
/** The same save in today's format. */
const REAL = freeze(updateSave(DATA, OLD));
const NEW = freeze(newGame(DATA, layoutJunk(DATA, seededRandom(DATA.rusty.layout.seed))));
const COUNT = NEW.junk.length;
const valid = changes => validSave(DATA, { ...REAL, ...changes }, COUNT);

test('save rule: a real old save loads into the game and packs back the same', () => {
  const g = loadSave(DATA, NEW, OLD);
  assert.deepEqual(packSave(g), REAL);
  for (const place of [REAL, { px: 6000, py: 0, pz: -8000 }, { px: 0, py: -10000, pz: 0 }]) assert.ok(distanceBetween(DATA, loadSave(DATA, NEW, { ...REAL, px: place.px, py: place.py, pz: place.pz }).player.at, readPlace(place)) < 1e-4);
  assert.equal(g.regionLeft.reduce((a, b) => a + b), REAL.alive.replaceAll('0', '').length);
});

test('save rule: missing fields and missing saves get starting values', () => {
  assert.deepEqual(migrateSave(DATA, null), freshSave(DATA));
  assert.deepEqual(migrateSave(DATA, { cubes: 5 }), { ...freshSave(DATA), cubes: 5 });
  assert.deepEqual(migrateSave(DATA, REAL), REAL);
  assert.deepEqual(migrateSave(DATA, { ...OLD, zoom: 0 }), { ...REAL, zoom: 0 }, 'first person is kept');
});

test('save rule: loading replaces the golem and clean regions, and starts nothing twice', () => {
  const far = loadSave(DATA, NEW, { ...REAL, golemTier: 2, golemPieces: 2 });
  const before = { ...far, companion: { ...far.companion, ...moveFrame(DATA, far.player, 3000, 0), target: 5 }, time: 50, windmillCubes: 0.5, region: 2 };
  const alive = NEW.junk.map(j => j.region === 1 ? '0' : '1').join('');
  const g = loadSave(DATA, before, { ...REAL, golemTier: 1, alive });
  assert.deepEqual([g.save.golemTier, g.save.golemPieces, g.companion.target], [1, 0, null]);
  assert.ok(distanceBetween(DATA, g.companion.at, g.player.at) < 100, 'it arrives with the player');
  assert.deepEqual(g.cleared, [0, 1, 0, 0, 0]);
  assert.deepEqual([g.region, g.time, g.windmillCubes], [-1, 50, 0.5]);
});

test('save rule: a junk list that does not match the planet is not used', () => {
  assert.equal(loadSave(DATA, NEW, { ...REAL, alive: '000' }).junk, NEW.junk);
});

test('save rule: only complete saves with possible values are valid', () => {
  assert.equal(valid(), true);
  for (const bad of [{ cubes: -1 }, { cubes: '5' }, { cubes: 1.5 }, { scoop: 5 }, { golemTier: 3 }, { golemPieces: 3 }, { golemCargo: -1 }, { made: undefined }, { look: undefined }, { look: { ...REAL.look, body: 'x' } }, { look: { ...REAL.look, species: 'tinkerkin' } }, { look: { ...REAL.look, visor: undefined } }, { look: { ...REAL.look, primary: 'constructor' } }, { golemLook: null }, { golemLook: { ...REAL.golemLook, extra: 'hat' } }, { slots: 31 }, { px: 10001 }, { py: 9000 }, { pz: 0.5 }, { pz: undefined }, { px: 0, py: 0, pz: 0 }, { done: 2 }, { wheels: undefined }, { zoom: undefined }, { zoom: -1 }, { zoom: 101 }, { zoom: 3.5 },
    { alive: '01' }, { alive: 'x'.repeat(COUNT) }, { alive: [...REAL.alive] }]) assert.equal(valid(bad), false, JSON.stringify(bad));
  for (const bad of [null, undefined, 5, 'save']) assert.equal(validSave(DATA, bad, COUNT), false);
});

test('save rule: exported text reads back the same, without extra fields', () => {
  assert.deepEqual(readImport(DATA, ` ${exportSave({ ...REAL, extra: 1 })}\n`, COUNT), { save: REAL });
  assert.deepEqual(JSON.parse(exportSave(REAL)), { game: 'junk-golem', version: SAVE_VERSION, save: REAL });
});

test('save rule: version 1 saves, from before the camera could zoom, start at the default zoom', () => {
  assert.equal('zoom' in OLD, false);
  const text = JSON.stringify({ game: 'junk-golem', version: 1, save: OLD });
  assert.deepEqual(readImport(DATA, text, COUNT), { save: REAL });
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
  for (const changes of [{ cubes: 1 }, { wind: 1 }, { cargo: 1 }, { alive: fresh.alive.replace('1', '0') }]) assert.equal(hasProgress(DATA, { ...fresh, ...changes }), true, JSON.stringify(changes));
});

test('save rule: a save is described by its percent, rounded down, and cubes', () => {
  assert.equal(describeSave({ alive: '110', cubes: 7 }), '33% green, 7 cubes');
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

test('old Rusty: upgrades never go down, the top stays the top, and a load that is too big is cut to fit', () => {
  const tops = OLD_RUSTY.topLevels, s = updateSave(DATA, old(() => false, { ...tops, helpers: 6, cargo: 300, slots: 150, cubes: 1234 }));
  for (const [id, name] of [['scoop', 'scoop'], ['belly', 'belly'], ['wheels', 'wheels'], ['squish', 'squish'], ['wind', 'wind'], ['magnet', 'magnet']]) assert.equal(s[id], top(name), id);
  assert.deepEqual([s.golemTier, s.golemCarry, s.golemSpeed, s.helpers], [top('golemTier'), top('golemCarry'), top('golemSpeed'), undefined], 'all six helpers');
  assert.deepEqual([s.cubes, s.cargo, s.slots], [1234, 300, UPGRADES.belly.capacity.at(-1)]);
  assert.equal(validSave(DATA, s, COUNT), true);
  const low = updateSave(DATA, old(() => false, { belly: 2, squish: 1, wheels: 0 }));
  assert.ok(low.belly >= 2 && low.squish >= 1 && low.wheels === 0);
});

test('old Rusty: nobody is left without the cubes for the next Scoop', () => {
  // Everything the Scoop could lift was collected and spent.
  for (let scoop = 0; scoop < 4; scoop++) {
    const s = updateSave(DATA, old(j => DATA.junk.types[j.type].tier <= scoop, { scoop, belly: 0, cubes: 3 }));
    assert.ok(s.cubes >= UPGRADES.scoop.costs[scoop], `Scoop level ${scoop}`);
    assert.equal(cubesMissing(DATA, s, NEW.junk.map((j, i) => ({ ...j, alive: Number(s.alive[i]) }))), 0);
  }
});

test('old Rusty: save files from versions 1 and 2 are moved over too', () => {
  const file = (version, save) => JSON.stringify({ game: 'junk-golem', version, save });
  assert.deepEqual(readImport(DATA, file(1, OLD), COUNT), { save: REAL });
  assert.deepEqual(readImport(DATA, file(2, { ...OLD, zoom: 80 }), COUNT), { save: { ...REAL, zoom: 80 } });
});

// Saves from when the Shop sold helper bots and the player was the golem. This one is from that version of the game.
const HELPERS = freeze(JSON.parse(fs.readFileSync(new URL('./fixtures/junk-golem-v4-helpers-save.json', import.meta.url), 'utf8')));
const GOLEM_IDS = ['golemTier', 'golemCarry', 'golemSpeed'];

test('old helpers: a real save keeps everything else, and its helpers become golem upgrades', () => {
  const s = updateSave(DATA, HELPERS), { helpers, ...rest } = HELPERS;
  assert.equal(helpers, 4);
  assert.deepEqual(s, { ...rest, golemTier: 2, golemCarry: 2, golemSpeed: 0, golemCargo: 0, golemPieces: 0, made: 0, look: DATA.looks.astronaut.start, golemLook: DATA.looks.golem.start, built: [], carried: [], tripped: 0, crunched: [] });
  assert.equal(validSave(DATA, s, COUNT), true);
  assert.deepEqual(packSave(loadSave(DATA, NEW, HELPERS)), s);
  assert.equal(updateSave(DATA, s), s, 'and it is only moved once');
  assert.deepEqual(readImport(DATA, JSON.stringify({ game: 'junk-golem', version: 4, save: HELPERS }), COUNT), { save: s });
  for (const bad of [7, -1, 1.5, '3']) assert.match(readImport(DATA, JSON.stringify({ game: 'junk-golem', version: 4, save: { ...HELPERS, helpers: bad } }), COUNT).problem, /damaged/);
  assert.equal('helpers' in migrateSave(DATA, { ...HELPERS, helpers: 99 }), false, 'a number of helpers that is not possible is dropped');
});

test('old helpers: every helper is worth exactly the cubes it cost', () => {
  const paidThen = [9000, 16000, 28000, 45000, 70000, 100000]; // what helpers cost
  for (let helpers = 0; helpers <= 6; helpers++) {
    const s = updateSave(DATA, { ...HELPERS, helpers });
    const worth = GOLEM_IDS.flatMap(id => UPGRADES[id].costs.slice(0, s[id])).reduce((a, b) => a + b, 0);
    assert.equal(worth, paidThen.slice(0, helpers).reduce((a, b) => a + b, 0), `${helpers} helpers`);
  }
});

test('looks: a look with choices that do not exist or are locked gets the starting ones, and the rest stays', () => {
  const look = { species: 'tinkerkin', body: 'slim', primary: 'toString', helmet: 'crest' }, { start } = DATA.looks.astronaut;
  assert.deepEqual(migrateSave(DATA, { ...REAL, look }).look, { ...start, body: 'slim', helmet: 'crest' });
  assert.deepEqual(migrateSave(DATA, { ...REAL, done: 1, look }).look, { ...start, species: 'tinkerkin', body: 'slim', helmet: 'crest' });
  for (const broken of [null, 5, 'x']) assert.deepEqual(migrateSave(DATA, { ...REAL, look: broken, golemLook: broken }), { ...REAL });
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
  assert.equal(hasProgress(DATA, { ...fresh, golemPieces: 1, golemCargo: 1 }), true);
});
