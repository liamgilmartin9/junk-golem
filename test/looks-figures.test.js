// The look ladder on the astronaut, the golem, the rover and the windmills, in the running game.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { garagePlace } from '../src/logic/garage-place.js';
import { BASE_FRAME, moveFrame, savedPlace } from '../src/logic/planet.js';
import { before, loadGame, makeSave, on } from './helpers/load-game.js';
import { DATA, LADDER, LADDER_LEVELS, costs } from './helpers/data.js';

const { items, particles, tierUp, tiers } = LADDER, near = before(BASE_FRAME.at, 330), TRACKS = ['speed', 'cargo', 'power'], ids = Object.keys(DATA.vehicles.parts);
const card = game => game.isOpen('newLook') ? [game.text('newLookItem').split(',')[0], game.text('newLookName')].join(': ') : null;
const print = ({ geometry: { attributes: { color, position } } }) => position.array.reduce((a, n, i) => a + Math.abs(n) * (1 + i % 7), 0).toFixed(1) + color.array.reduce((a, n) => a + n, 0).toFixed(1);
/** How many pieces' corners wait to fly in */
const flying = ({ geometry: { attributes: { trait } } }) => { let n = 0; for (let i = 3; i < trait.array.length; i += 4) n += trait.array[i] >= 0; return n / (trait.array.length / 4); };
const rover = (levels, place = near) => ({ parts: ids, last: 'rover', vehicles: { rover: { speed: 0, cargo: 0, power: 0, ...levels, look: { ...DATA.looks.rover.start }, ...place } } });
const load = (changes, options) => { const game = loadGame({ save: makeSave({ ...near, ...changes }), ...options }); game.run(0.1); return game; };
const MAX = { scoop: 44, belly: 40, squish: 31, golem: 40, wheels: 8, wind: 3, magnet: 1, pads: [0, 1, 1, 1, 1], ...rover(Object.fromEntries(TRACKS.map(track => [track, LADDER_LEVELS['rover.' + track]])), savedPlace(moveFrame(DATA, { at: [near.px, near.py, near.pz], east: BASE_FRAME.at }, 60, 60).at)) };

test('looks: every look of every upgrade has its own shape', () => {
  const see = { scoop: v => v.player, belly: v => v.player, wheels: v => v.player, magnet: v => v.player, golem: v => v.golem, squish: v => v.squisher, wind: v => v.poles };
  for (const id in LADDER_LEVELS) {
    const starts = Object.values(items[id]), [vehicle, track] = id.split('.');
    const shapes = starts.map(level => (track ? v => v.vehicles[vehicle] : see[id])(load(track ? rover({ [track]: level }) : { [id]: level }).see().view).geometry.attributes.position.count);
    assert.equal(new Set(shapes).size, starts.length, `${id}: every look has other parts, not only other sizes: ${shapes}`);
  }
});

test('looks: each figure stays one piece, and not too heavy', () => {
  const { golem, player, vehicles } = load(MAX).see().view;
  for (const [name, mesh] of Object.entries({ golem, player, rover: vehicles.rover })) {
    const { pivot, position, skinIndex, trait } = mesh.geometry.attributes;
    assert.deepEqual([pivot.count, skinIndex.count, trait.count], [position.count, position.count, position.count], name);
    assert.ok(position.count / 3 < 9000, `${name}: ${position.count / 3} triangles`);
  }
});

for (const [who, press] of [['PC', game => game.key('q', true)], ['phone', game => game.act('buyBtn')]]) test(`new look: the Backpack's new parts fly on while walking goes on (${who})`, () => {
  const game = load({ belly: 9, scoop: 13, golem: 8, wheels: 3, squish: 9, cubes: costs('belly')[9] }, { touch: who === 'phone' }), { player } = game.see().view, was = print(player), from = game.see().game.player.at;
  if (who === 'phone') game.tick('calmBox', false); // the pretend phone asks for reduced motion
  assert.equal(game.text('buyName').startsWith('Backpack'), true, game.text('buyName'));
  press(game); game.key('w', true); game.run(0.3);
  assert.equal(card(game), 'Backpack: Salvaged');
  const { value } = player.material.now.uBuild;
  assert.ok(value > 0 && value < 1 && print(player) !== was);
  assert.ok(flying(player) > 0 && flying(player) < 0.5, `only the new parts fly, not ${flying(player)} of everything`);
  assert.notDeepEqual(game.see().game.player.at, from);
  game.run(tierUp.seconds); assert.equal(player.material.now.uBuild.value, 1);
});

test('new look: two at once wait for each other', () => {
  const game = load({ belly: 9, wheels: 1, cubes: 1e12, scoop: 20, clean: [0, 1] });
  game.buy('belly'); game.buy('wheels'); game.run(0.2);
  assert.equal(card(game), 'Backpack: Salvaged');
  game.run(tierUp.nameSeconds + 0.1); assert.equal(card(game), 'Boots: Salvaged');
  game.run(tierUp.nameSeconds + 0.1); assert.equal(card(game), null);
});

test('new look: in first person it waits, and a message says to zoom out', () => {
  const game = load({ belly: 9, cubes: 1e12, scoop: 20, zoom: 0 }); game.run(2);
  game.buy('belly'); game.run(1);
  assert.match(game.text('toast'), /Backpack level 10. Zoom out to see it: Salvaged!/);
  assert.equal(card(game), null);
  game.pointer('pointerdown', 700, 300, { on: 'zoomOut' }); game.run(0.6); game.pointer('pointerup', 700, 300, { on: 'zoomOut' });
  for (let i = 0; i < 20 && !card(game); i++) game.run(0.1);
  assert.equal(card(game), 'Backpack: Salvaged');
});

test('new look: a new tool only has its own moment, and its extra part comes without a name', () => {
  const game = load({ scoop: 9, cubes: 1e12 });
  game.buy('scoop'); game.run(0.3);
  assert.deepEqual([game.isOpen('unlock'), card(game)], [true, null]);
  const other = load({ scoop: 14, cubes: 1e12 }), { player } = other.see().view, was = print(player);
  other.buy('scoop'); other.run(0.2);
  assert.match(other.text('toast'), /A new part for your Scoop!/);
  assert.ok(print(player) !== was && player.material.now.uBuild.value < 1);
  assert.deepEqual([other.isOpen('unlock'), card(other)], [false, null]);
});

test('new look: the golem gets its one once the player can see it', () => {
  const game = load({ golem: 9, cubes: 1e12, scoop: 20 }), { golem } = game.see().view, was = print(golem);
  game.buy('golem');
  let seconds = 0; for (; seconds < 20 && !card(game); seconds += 0.1) game.run(0.1);
  assert.equal(card(game), 'Golem: Salvaged'); assert.notEqual(print(golem), was);
});

test('new look: a rover track plays its own after the Garage is closed, and the Garage shows the looks', () => {
  const place = on(garagePlace(DATA).at), beside = savedPlace(moveFrame(DATA, garagePlace(DATA), 90, 0).at);
  const game = load({ ...place, scoop: 44, cubes: 1e30, ...rover({ cargo: 3 }, beside) }), mesh = game.see().view.vehicles.rover, was = print(mesh);
  game.key('e', true); assert.ok(game.isOpen('garage'));
  const words = game.html('garageRows').replace(/<br>/g, ' ').replace(/<[^>]*>/g, '');
  for (const line of ['Rover engine look: Scrap Next: Salvaged in 4 levels', 'Rover cargo bed look: Scrap Next: Salvaged in 1 level', 'Rover boost look: Scrap']) assert.ok(words.includes(line), line);
  game.garage({ vehicle: 'rover', track: 'cargo' }); game.run(1);
  assert.deepEqual([card(game), print(mesh)], [null, was], 'not behind the open Garage');
  game.click('closeGarage'); game.key('w', true); let seconds = 0; for (; seconds < 12 && !card(game); seconds += 0.1) { game.run(0.1); game.key('w', seconds < 1); }
  assert.equal(card(game), 'Rover cargo bed: Salvaged'); assert.notEqual(print(mesh), was);
});

test('new look: loading a save with everything maxed plays none', () => {
  const game = load(MAX); game.run(2); assert.equal(card(game), null);
  const { golem, player, vehicles } = game.see().view; for (const mesh of [golem, player, vehicles.rover]) assert.equal(mesh.material.now.uBuild.value, 1);
});

test('looks: with everything at Legendary there are never too many particles', () => {
  for (const calm of [false, true]) {
    const game = load(MAX); game.tick('calmBox', calm);
    let most = 0; for (let i = 0; i < 40; i++) { game.run(0.05); most = Math.max(most, game.see().view.haze.count); }
    assert.ok(most > 3 && most <= (calm ? 12 : particles.most + 12), `${most}`);
  }
  assert.equal(tiers.length, 5);
});

test('Shop: everything shows its look, also what was not bought yet', () => {
  const game = load({ wind: 0, magnet: 0 }); game.click('shopBtn');
  const words = game.html('rows').replace(/<br>/g, ' ').replace(/<[^>]*>/g, '');
  for (const line of ['Tool look: Scrap Next: Salvaged in 10 levels', 'Backpack look: Scrap', 'Boots look: Scrap Next: Salvaged in 2 levels', 'Golem look: Scrap', 'Windmill look: None yet Next: Scrap in 1 level', 'Magnet Arm look: None yet Next: Refined in 1 level']) assert.ok(words.includes(line), line);
});
