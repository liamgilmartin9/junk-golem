import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE_FRAME, frameTowards, savedPlace } from '../src/logic/planet.js';
import { carryLimit } from '../src/logic/belly.js';
import { golemRoom } from '../src/logic/ladder.js';
import { shortNumber } from '../src/logic/numbers.js';
import { inFormat4, loadGame, makeOldSave, makeSave, on, LAYOUT, MIDDLE } from './helpers/load-game.js';
import { SAVE_VERSION } from '../src/logic/save-format.js';
import { DATA, TOTAL_JUNK, VIEW, top } from './helpers/data.js';

const PARTS = Object.keys(DATA.vehicles.parts); // their regions are clean, so loading gives the parts
const MINE = makeSave({ cubes: 50, scoop: 1, left: [5, 6, 7], parts: PARTS });
const OTHER = makeSave({ parts: PARTS,
  left: [TOTAL_JUNK - 8, TOTAL_JUNK - 1], cubes: 4321, scoop: top('scoop'), belly: top('belly'), wheels: top('wheels'),
  squish: top('squish'), golem: 11, golemCargo: 90, golemUnits: 9, pads: [0, 1, 1, 0, 1], look: { species: 'tinkerkin', body: 'slim', primary: 'plum', secondary: 'sand', accent: 'bone', helmet: 'crest', visor: 'pink', backpack: 'trunk' },
  golemLook: { body: 'telly', paint: 'lagoon', trim: 'coal', eyes: 'blue', extra: 'cone' }, done: 1, wind: top('wind'), magnet: top('magnet'), cargo: 97, slots: 96, ...savedPlace(frameTowards(DATA, BASE_FRAME, { away: 100, bearing: 50 }).at),
});
const asText = (save, extra) => JSON.stringify({ game: 'junk-golem', version: SAVE_VERSION, save, ...extra });

test('Save to file downloads a file that loads on another device', async () => {
  const from = loadGame({ save: OTHER });
  from.click('exportFile');
  assert.equal(from.downloads.length, 1);
  assert.match(from.downloads[0].name, /^junk-golem-save-\d{4}-\d\d-\d\d\.json$/);
  const to = loadGame();
  await to.importFile(from.downloads[0].text);
  assert.deepEqual(to.stored(), OTHER);
  assert.deepEqual(to.save(), OTHER);
});

test('Copy as text copies a save that loads on another device', async () => {
  const from = loadGame({ save: OTHER });
  await from.click('copyText');
  assert.equal(from.copied.length, 1);
  const to = loadGame();
  to.importText(`\n  ${from.copied[0]}  \n`);
  assert.deepEqual(to.stored(), OTHER);
});

test('if copying is blocked, the text appears in the box to copy by hand', async () => {
  const game = loadGame({ save: OTHER, clipboardWorks: false });
  await game.click('copyText');
  assert.deepEqual(JSON.parse(game.fieldText('saveText')), JSON.parse(asText(OTHER)));
  assert.match(game.text('saveMsg'), /copy/i);
});

test('importing updates the running game right away', () => {
  const game = loadGame({ save: makeSave({ cubes: 1 }) });
  game.importText(asText(OTHER));
  assert.equal(game.text('cubes'), shortNumber(4321));
  assert.match(game.text('belly'), /^96\//);
  assert.equal(game.text('pct'), '99%');
  assert.equal(game.shopButton('scoop').label, 'Maxed');
  assert.match(game.text('saveMsg'), /Vacuum, tool power level 44, 4.32K cubes/);
});

test('regions already clean in the imported save count towards finishing Rusty', () => {
  const game = loadGame(); // no region is clean yet
  game.click('creatorDone'); game.click('go');
  game.importText(asText(makeSave({ left: [0], ...on(LAYOUT[0].at) })));
  game.run(0.05); // picks up the last piece
  assert.equal(game.save().done, 1);
});

test('the golem of the old game does not stay after importing', () => {
  const game = loadGame({ save: makeSave({ golem: 3, golemUnits: 200, golemCargo: 600, left: [] }) });
  game.importText(asText(makeSave({ left: [] })));
  game.run(30);
  assert.equal(game.save().cubes, 0, 'nothing in its bin to bring home');
});

test('importing keeps the current progress in the backup slot first', () => {
  const game = loadGame({ save: MINE });
  game.importText(asText(OTHER));
  assert.deepEqual(game.storedBackup().save, MINE);
});

const BAD = {
  'nothing pasted': ['', /paste/i],
  'random words': ['hello there', /isn't a Junk Golem save|part of it is missing/],
  'text cut off half way': [asText(OTHER).slice(0, 200), /part of it is missing/],
  'other JSON': ['{"cubes":5}', /isn't a Junk Golem save/],
  'null': ['null', /isn't a Junk Golem save/],
  'a save from a newer game': [asText(OTHER, { version: SAVE_VERSION + 1 }), /newer version/],
  'a missing version': [asText(OTHER, { version: undefined }), /damaged/],
  'no save inside': [asText(null), /damaged/],
  'a missing field': [asText({ ...OTHER, wheels: undefined }), /damaged/],
  'cubes as text': [asText({ ...OTHER, cubes: '5' }), /damaged/],
  'negative cubes': [asText({ ...OTHER, cubes: -1 }), /damaged/],
  'half a level': [asText({ ...OTHER, belly: 1.5 }), /damaged/],
  'a Scoop level that does not exist': [asText({ ...OTHER, scoop: top('scoop') + 1 }), /damaged/],
  'a golem level that does not exist': [asText({ ...OTHER, golem: top('golem') + 1 }), /damaged/],
  'an overfull golem': [asText({ ...OTHER, golemUnits: golemRoom(DATA, OTHER) + 1 }), /damaged/],
  'a look that does not exist': [asText({ ...OTHER, look: { ...OTHER.look, helmet: 'crown' } }), /damaged/],
  'a species that is still locked': [asText({ ...OTHER, done: 0 }), /damaged/],
  'an overfull Belly': [asText({ ...OTHER, belly: 0, slots: carryLimit(DATA, { ...OTHER, belly: 0 }) + 1 }), /damaged/],
  'a spot off the planet': [asText({ ...OTHER, px: OTHER.px + 300 }), /damaged/],
  'a place in only two numbers': [asText({ ...OTHER, pz: undefined }), /damaged/],
  'a sell pad that does not exist': [asText({ ...OTHER, pads: [0, 1, 1, 0, 1, 1] }), /damaged/],
  'more milestones than there are': [asText({ ...OTHER, boosts: [8, 0, 0, 0, 0] }), /damaged/],
  'piles that make no sense': [asText({ ...OTHER, piles: [[1, -5, 0]] }), /damaged/],
  'more cubes than the game can count': [asText({ ...OTHER, cubes: 1e15 }), /damaged/],
  'a junk list that is too short': [asText({ ...OTHER, alive: '01' }), /damaged/],
  'a junk list with odd characters': [asText({ ...OTHER, alive: 'x'.repeat(TOTAL_JUNK) }), /damaged/],
};
for (const [name, [text, message]] of Object.entries(BAD)) {
  test(`bad import (${name}) changes nothing and explains why`, () => {
    const oldBackup = { why: 'importing', at: 1, save: OTHER };
    const game = loadGame({ save: MINE, backup: oldBackup });
    game.importText(text);
    assert.match(game.text('saveMsg'), message);
    assert.deepEqual(game.save(), MINE);
    assert.deepEqual(game.storedBackup(), oldBackup);
  });
}

test('a file that is huge or cannot be opened changes nothing and explains why', async () => {
  const game = loadGame({ save: MINE });
  await game.importFile(asText(OTHER) + ' '.repeat(2000000));
  assert.match(game.text('saveMsg'), /too big/);
  await game.importFile(asText(OTHER), async () => { throw new Error('gone'); });
  assert.match(game.text('saveMsg'), /couldn't be opened/);
  assert.deepEqual(game.save(), MINE);
  assert.equal(game.storedBackup(), null);
});

test('unknown extra fields in an import are left out', () => {
  const game = loadGame();
  game.importText(asText({ ...OTHER, surprise: 1 }));
  assert.deepEqual(game.save(), OTHER);
});

test('Start over keeps the old progress in the backup slot, and Restore brings it back', () => {
  const game = loadGame({ save: MINE });
  game.click('reset');
  assert.equal(game.storedBackup(), null, 'the first tap does nothing yet');
  game.click('reset');
  assert.deepEqual(game.storedBackup().save, MINE);
  game.click('restore');
  assert.deepEqual(game.stored(), MINE);
  assert.deepEqual(game.save(), MINE);
});

test('Restore swaps, so restoring twice gets back to where you were', () => {
  const game = loadGame({ save: MINE });
  game.importText(asText(OTHER));
  game.click('restore');
  assert.deepEqual(game.save(), MINE);
  assert.deepEqual(game.storedBackup().save, OTHER);
  game.click('restore');
  assert.deepEqual(game.save(), OTHER);
});

test('an empty new game never replaces a backup that has progress', () => {
  const game = loadGame({ save: MINE });
  for (let i = 0; i < 4; i++) game.click('reset'); // starts over twice
  assert.deepEqual(game.storedBackup().save, MINE);
  game.importText(asText(OTHER));
  assert.deepEqual(game.storedBackup().save, MINE);
});

test('the backup is still there after closing and reopening the game', () => {
  const game = loadGame({ save: OTHER, backup: { why: 'importing', at: 1, save: MINE } });
  game.click('savesBtn');
  assert.equal(game.isOpen('saves'), true);
  assert.equal(game.isDisabled('restore'), false);
  assert.ok(game.text('backupInfo').includes('Your hands, tool power level 1, 50 cubes'));
  game.click('restore');
  assert.deepEqual(game.save(), MINE);
});

test('with no backup, or an unreadable one, Restore is off and does nothing', () => {
  for (const backup of [undefined, '{oops', 'null', { save: { cubes: 5 } }]) {
    const game = loadGame({ save: MINE, backup });
    game.click('savesBtn');
    assert.equal(game.isDisabled('restore'), true);
    game.click('restore');
    assert.deepEqual(game.save(), MINE);
  }
});

test("the backup travels in Claude's snapshot when browser storage is blocked", () => {
  const game = loadGame({ hot: { state: MINE }, storageWorks: false });
  game.importText(asText(OTHER));
  const shot = game.snapshot();
  assert.deepEqual(shot.state, OTHER);
  assert.deepEqual(shot.backup.save, MINE);
  const later = loadGame({ hot: shot, storageWorks: false });
  later.click('restore');
  assert.deepEqual(later.snapshot().state, MINE);
});

test('if nothing can be stored, importing says the backup will not last', () => {
  const game = loadGame({ storageWorks: false });
  game.importText(asText(MINE)); // nothing to back up yet
  assert.doesNotMatch(game.text('saveMsg'), /until you close/);
  game.importText(asText(OTHER));
  assert.match(game.text('saveMsg'), /until you close/);
  game.click('restore');
  assert.equal(game.text('cubes'), '50');
});

test('typing in the save box does not drive the player', () => {
  const game = loadGame({ save: makeSave({ left: [] }) });
  game.key('d', true, 'TEXTAREA');
  game.key('w', true, 'TEXTAREA');
  game.run(1);
  const { px, py, pz } = game.save();
  assert.deepEqual({ px, py, pz }, MIDDLE);
});

test('backups and save files from before the camera could zoom still load, at the default zoom', () => {
  const { zoom, ...old } = inFormat4(makeOldSave({ cubes: 77, scoop: 2, belly: 3 }), 2);
  const game = loadGame({ save: MINE, backup: { why: 'importing', at: 1, save: old } });
  game.click('savesBtn');
  assert.equal(game.isDisabled('restore'), false);
  game.click('restore');
  const other = loadGame();
  other.importText(asText(old, { version: 1 }));
  for (const s of [game.stored(), other.stored()]) assert.deepEqual([s.zoom, s.scoop, s.pads], [VIEW.camera.defaultZoom, 20, [0, 0, 0, 0, 0]]);
});
