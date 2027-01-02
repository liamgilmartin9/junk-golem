// The character creator, the golem's looks, and how both figures change with upgrades, in the built game.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadGame, makeSave, on, LAYOUT, START } from './helpers/load-game.js';
import { DATA, LOOKS, SPECIES, top } from './helpers/data.js';
import { golemRoom } from '../src/logic/ladder.js';
import { localSpot } from '../src/logic/planet.js';

const V4 = JSON.parse(fs.readFileSync(new URL('./fixtures/junk-golem-v4-helpers-save.json', import.meta.url), 'utf8'));
const atBase = (changes, options) => loadGame({ save: makeSave({ left: [], ...START, ...changes }), ...options });
/** How many corners a figure has, and its colors: enough to see that it changed. */
const shape = mesh => `${mesh.geometry.attributes.position.array.join().length} ${mesh.geometry.attributes.color.array.join().length} ${mesh.geometry.attributes.position.array.slice().reduce((a, n) => a + Math.abs(n), 0).toFixed(1)}`;
const colors = mesh => mesh.geometry.attributes.color.array.join();

test('creator: a new astronaut is kept in the save with every choice', () => {
  const game = loadGame();
  const look = { species: 'nubbin', body: 'sturdy', primary: 'dusk', secondary: 'cocoa', accent: 'rose', helmet: 'porthole', visor: 'blue', backpack: 'trunk' };
  for (const [part, pick] of Object.entries(look)) {
    if (LOOKS.colors[pick]) { game.choose({ color: part }); assert.ok(game.html('creatorParts').includes(`data-part="${part}" data-pick="${pick}"`), part); }
    game.choose({ part, pick });
  }
  assert.equal(game.see().game.save.made, 0, 'nothing is kept before Done');
  game.run(1);
  game.click('creatorDone');
  assert.deepEqual([game.stored().look, game.stored().made], [look, 1]);
  assert.deepEqual(loadGame({ save: game.stored() }).save().look, look, 'also after closing the game');
  assert.equal(loadGame({ save: game.stored() }).isOpen('creator'), false, 'it opens by itself only once');
});

test('creator: an old save goes through it once, with the starting choices', () => {
  const game = loadGame({ save: V4 });
  assert.equal(game.isOpen('creator'), true);
  assert.equal(game.has('creatorCancel', 'hidden'), true, 'there is nothing to go back to');
  game.click('creatorDone');
  assert.deepEqual([game.isOpen('intro'), game.stored().cubes, game.stored().look], [false, game.see().game.save.cubes, LOOKS.astronaut.start]);
  assert.equal(loadGame({ save: game.stored() }).isOpen('creator'), false);
});

test('creator: an old save file that is loaded goes through it when the save menu closes', () => {
  const game = loadGame({ save: makeSave() });
  game.importText(JSON.stringify({ game: 'junk-golem', version: 4, save: V4 }));
  assert.equal(game.isOpen('creator'), false, 'the message can be read first');
  game.click('closeSaves');
  assert.equal(game.isOpen('creator'), true);
});

test('creator: a species opens when its planet is restored', () => {
  const [id] = Object.entries(SPECIES).find(([, s]) => s.home), button = game => game.html('creatorParts').match(new RegExp(`data-pick="${id}"[^>]*>.*?</button>`))[0];
  for (const done of [0, 1]) {
    const game = atBase({ done });
    game.restyle('astronaut');
    assert.equal(/disabled/.test(button(game)), !done);
    assert.equal(button(game).includes('Restore Rusty to unlock'), !done);
    game.choose({ part: 'species', pick: id });
    game.click('creatorDone');
    assert.equal(game.stored().look.species, done ? id : 'nubbin');
  }
  const last = loadGame({ save: makeSave({ left: [0], ...on(LAYOUT[0].at) }) });
  last.run(5); // the party comes first
  assert.equal(last.isOpen('win'), true);
  assert.ok(last.text('winSpecies').includes(SPECIES[id].name), last.text('winSpecies'));
});

test('creator: both can be restyled at the base, and only there', () => {
  const game = atBase();
  game.click('shopBtn');
  game.restyle('golem');
  assert.deepEqual([game.isOpen('shop'), game.isOpen('creator')], [false, true]);
  for (const [part, pick] of Object.entries({ body: 'telly', paint: 'plum', eyes: 'pink', extra: 'cone' })) game.choose({ part, pick });
  game.choose({ color: 'trim' }); game.choose({ part: 'trim', pick: 'bone' });
  game.click('creatorDone');
  const golemLook = { body: 'telly', paint: 'plum', trim: 'bone', eyes: 'pink', extra: 'cone' };
  assert.deepEqual([game.stored().golemLook, game.stored().look], [golemLook, LOOKS.astronaut.start]);
  game.restyle('golem'); game.choose({ part: 'extra', pick: 'flag' }); game.click('creatorCancel');
  assert.deepEqual([game.isOpen('creator'), game.save().golemLook], [false, golemLook], 'Cancel changes nothing');
  const away = loadGame({ save: makeSave({ left: [] }) });
  away.restyle('golem');
  assert.equal(away.isOpen('creator'), false);
  away.click('shopBtn');
  assert.ok(/data-make="golem" disabled/.test(away.html('rows')));
});

test('creator: Surprise me only picks what can be chosen', () => {
  const game = loadGame();
  game.click('creatorRandom'); game.click('creatorDone');
  const { look } = game.stored();
  assert.notDeepEqual(look, LOOKS.astronaut.start);
  assert.deepEqual(loadGame({ save: game.stored() }).save().look, look);
  assert.equal(look.species, 'nubbin');
});

test('creator: the game waits while it is open', () => {
  const game = atBase({ wind: 3 });
  game.restyle('astronaut');
  game.key('w', true); game.run(5);
  assert.deepEqual([game.save().cubes, game.save().px], [0, START.px]);
  game.click('creatorDone'); game.run(5);
  assert.ok(game.save().cubes > 0);
});

test('creator: the preview shows the figure with its choices, and turns by itself or by dragging', () => {
  const game = atBase();
  game.restyle('astronaut'); game.run(0.1);
  const { studio } = game.see().view, was = { shape: shape(studio.mesh), colors: colors(studio.mesh), turn: studio.mesh.rotation.y };
  game.run(1);
  assert.ok(studio.mesh.rotation.y > was.turn + 0.1, 'it turns');
  game.choose({ part: 'primary', pick: 'plum' }); game.run(0.05);
  assert.notEqual(colors(studio.mesh), was.colors);
  game.choose({ part: 'helmet', pick: 'crest' }); game.run(0.05);
  assert.notEqual(shape(studio.mesh), was.shape);
  const turn = studio.mesh.rotation.y;
  game.pointer('pointerdown', 400, 100, { on: 'creator' });
  game.movePointer(500, 100); game.run(0.05);
  assert.ok(studio.mesh.rotation.y > turn + 1, 'dragging turns it');
});

test('every tool, and every big level of the other upgrades, changes the figure that shows it', () => {
  const figures = changes => { const game = atBase(changes); game.run(0.05); const { player, golem } = game.see().view; return { player: shape(player), golem: shape(golem) }; };
  const big = id => Array.from({ length: Math.floor(top(id) / 10) + 1 }, (_, i) => i * 10);
  for (const [id, who, levels] of [['scoop', 'player', big('scoop')], ['belly', 'player', big('belly')], ['wheels', 'player', [0, 4, 8]], ['magnet', 'player', [0, 1]], ['golem', 'golem', big('golem')]]) {
    assert.equal(new Set(levels.map(level => figures({ [id]: level })[who])).size, levels.length, `${id}: every one of ${levels} looks different`);
  }
});

test('buying a new tool or a big golem upgrade changes the figures right away', () => {
  const game = atBase({ cubes: 1e12, scoop: 9, golem: 9 });
  game.run(0.05);
  const { player, golem } = game.see().view, was = [shape(player), shape(golem)];
  game.buy('scoop'); game.buy('golem'); game.run(0.05);
  assert.notEqual(shape(game.see().view.player), was[0]);
  assert.notEqual(shape(game.see().view.golem), was[1]);
});

test('the golem is drawn where the rules say, and its bin shows what it carries', () => {
  const empty = makeSave({ left: [] }), game = loadGame({ save: { ...empty, golemUnits: Math.round(golemRoom(DATA, empty) * 0.4), golemCargo: 75 } });
  game.run(0.5);
  const { view, game: g } = game.see(), { bones, matrixWorld } = view.golem, at = matrixWorld.elements.slice(12, 15), { radius } = DATA.rusty;
  assert.ok(Math.abs(Math.hypot(...at) - radius) < 2, 'on the ground');
  const from = view.here.matrixWorld.elements.slice(12, 15), { x, y } = localSpot(DATA, g.player, g.companion.at);
  assert.ok(Math.abs(Math.hypot(...at.map((n, i) => n - from[i])) - Math.hypot(x, y)) < 2, 'beside the player');
  assert.deepEqual(['load0', 'load1', 'load2'].map(b => bones[b].scale.x > 0.5), [true, true, false]);
});
