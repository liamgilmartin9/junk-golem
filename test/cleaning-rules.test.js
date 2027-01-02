// Tests the rules of cleaning directly: sweeping, crunching, patches, the chain of pickup sounds, and the settings.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canCarry, carriedValue, carry } from '../src/logic/belly.js';
import { chainPitch, nextInChain } from '../src/logic/chain.js';
import { collectJunk } from '../src/logic/collecting.js';
import { runGolem } from '../src/logic/companion.js';
import { STEPS, loadSave, newGame, startOver } from '../src/logic/game.js';
import { layoutJunk } from '../src/logic/layout.js';
import { turnToHome } from '../src/logic/looking.js';
import { layoutPatches, lastPieces } from '../src/logic/patches.js';
import { BASE_FRAME, distanceBetween, frameTowards, localSpot, placeFrom } from '../src/logic/planet.js';
import { seededRandom } from '../src/logic/random.js';
import { takeJunk, takeMany } from '../src/logic/regions.js';
import { SAVE_VERSION, exportSave, hasProgress, packSave, readImport, updateSave, validSave } from '../src/logic/save-format.js';
import { readSettings, shakeAmount } from '../src/logic/settings.js';
import { squishAtBase } from '../src/logic/squish.js';
import { sweepJunk, sweepPower } from '../src/logic/sweeping.js';
import { freeze } from './helpers/freeze.js';
import { CLEANING, DATA, FEEL, JUNK, UPGRADES, levels, top } from './helpers/data.js';

const LAYOUT = layoutJunk(DATA, seededRandom(DATA.rusty.layout.seed)), NEW = newGame(DATA, LAYOUT);
const AT = frameTowards(DATA, BASE_FRAME, { away: 70, bearing: 130 }), LIMIT = CLEANING.pack.cubes, STILL = { x: 0, y: 0 };
const piece = (type, ahead, right = 0) => ({ type, region: 1, at: placeFrom(DATA, AT, ahead, right), r: JUNK.types[type].radius, rot: 0, alive: 1 });
const turned = (type, away, degrees) => piece(type, away * Math.cos(degrees * Math.PI / 180), away * Math.sin(degrees * Math.PI / 180));
function game(junk, { a = 0, ...save } = {}) {
  const g = loadSave(DATA, newGame(DATA, junk), save);
  return freeze({ ...g, player: { ...AT, a } });
}
const sweep = (g, { yaw = 0, free = false, move = STILL, dt = 0.05 } = {}) => sweepJunk(DATA, g, { move, dt, sweep: { yaw, free } });
const ahead = (g, i = 0) => localSpot(DATA, AT, g.junk[i].at);
const moved = (g, i = 0) => distanceBetween(DATA, g.junk[i].at, AT.at);

test('sweep: pulls junk in front closer, and nothing beside, behind, too far or too big', () => {
  const { degrees, range } = sweepPower(DATA, { scoop: 0 }), r = JUNK.types.can.radius, half = degrees / 2;
  const pulls = (one, changes) => { const g = game([one], changes); return moved(sweep(g).game) < moved(g) - 1; };
  assert.equal(pulls(piece('can', 60)), true);
  assert.equal(pulls(turned('can', 60, half - 2)), true);
  assert.equal(pulls(turned('can', 60, -half + 2)), true);
  assert.equal(pulls(turned('can', 60, half + 2)), false, 'beside');
  assert.equal(pulls(piece('can', -60)), false, 'behind');
  assert.equal(pulls(piece('can', range + r - 1)), true);
  assert.equal(pulls(piece('can', range + r + 1)), false, 'too far');
  assert.equal(pulls(piece('box', 60)), false, 'needs a better Scoop');
  assert.equal(pulls(piece('box', 60), { scoop: 1 }), true, 'also what is not metal');
  const g = game([piece('can', 60)]);
  assert.deepEqual(sweepJunk(DATA, g, { move: STILL, dt: 0.05, sweep: null }), { game: g, events: [] }, 'only while sweeping');
});

test('sweep: what is pulled in ends up in the Belly, and never flies past the player', () => {
  let g = game([piece('can', 80), piece('can', 70, 20), piece('can', 900)]); const events = [];
  for (let i = 0; i < 40; i++) for (const step of [sweepJunk, collectJunk]) { const r = step(DATA, g, { move: STILL, dt: 0.05, sweep: { yaw: 0, free: false } }); g = freeze(r.game); events.push(...r.events); assert.ok(ahead(g).x > 0); }
  assert.deepEqual([g.junk.map(j => j.alive), g.save.cargo], [[0, 0, 1], 2]);
  assert.equal(events.filter(e => e.type === 'collected').length, 2);
  const strong = sweep(game([piece('can', 40)], { scoop: top('scoop') })).game;
  assert.ok(ahead(strong).x > 15 && ahead(strong).x < 40, `with the best Scoop it stops at ${ahead(strong).x}`);
});

test('sweep: works with bare hands, and every Scoop level is clearly wider, longer, faster and takes more at once', () => {
  assert.equal(CLEANING.sweep.levels.length, top('scoop') + 1);
  for (const scoop of levels('scoop').slice(1)) {
    const now = sweepPower(DATA, { scoop }), before = sweepPower(DATA, { scoop: scoop - 1 });
    for (const key of ['degrees', 'range', 'speed', 'atOnce']) assert.ok(now[key] >= before[key] * 1.15, `${key} at Scoop level ${scoop}`);
  }
  const taken = scoop => { const g = game(Array.from({ length: 30 }, (_, i) => piece('can', 50 + i, i - 15)), { scoop }), after = sweep(g).game; return after.junk.filter((j, i) => j !== g.junk[i]).length; };
  assert.deepEqual(levels('scoop').map(taken), CLEANING.sweep.levels.map(l => l.atOnce));
});

test('sweep: with full cubes and a full Belly nothing moves, and it says so', () => {
  const g = game([piece('can', 60)], { cargo: 6, slots: UPGRADES.belly.capacity[0], crunched: Array(LIMIT).fill(6) });
  const { events, game: after } = sweep(g);
  assert.deepEqual([events, moved(after)], [[{ type: 'bellyFull' }], moved(g)]);
});

test('sweep: on a phone walking steers it, and standing still it goes where the camera looks, or to the nearest junk when nothing is there', () => {
  const g = game([turned('can', 60, 150)]), a = (more, from = g) => sweep(from, { free: true, ...more }).game.player.a;
  assert.ok(a() > 0.1 && a() < 2.5, 'turns towards it, step by step');
  assert.equal(a({ move: { x: 1, y: 0 }, yaw: 2 }), 0, 'but not while walking');
  assert.equal(a({ yaw: 2.5 }), 2.5, 'the camera looks at it');
  assert.equal(a({}, game([turned('can', 60, 150), piece('can', 80)], { a: 2 })), 0, 'and that beats what is nearer');
  assert.equal(sweep(g, { yaw: 1 }).game.player.a, 1, 'with a mouse it always goes where the camera looks');
});

test('sweep: junk that was pulled but not picked up is back in its place in a new game and a loaded save', () => {
  const g = game([piece('can', 80), piece('can', 900)]), after = sweep(g).game;
  assert.notDeepEqual(after.junk[0].at, g.junk[0].at);
  assert.deepEqual(startOver(DATA, after).junk[0].at, g.junk[0].at);
  assert.deepEqual(loadSave(DATA, after, { ...packSave(after) }).junk[0].at, g.junk[0].at);
});

test('many at once: taking a list of junk gives the same game as taking it one by one', () => {
  const numbers = NEW.patches[0].pieces.concat(NEW.patches[40].pieces.slice(3)), before = freeze(NEW);
  const many = takeMany(DATA, before, numbers);
  let one = before; const events = [];
  for (const i of numbers) { const r = takeJunk(DATA, one, i); one = r.game; events.push(...r.events); }
  assert.deepEqual([many.game.junk, many.game.regionLeft, many.game.patchLeft], [one.junk, one.regionLeft, one.patchLeft]);
  assert.deepEqual(many.events.map(e => [e.type, e.patch]), events.map(e => [e.type, e.patch]));
  assert.deepEqual(takeMany(DATA, many.game, numbers).game.regionLeft, many.game.regionLeft, 'what is gone is not counted twice');
});

test('crunch: a full Belly becomes one cube with the same value, and is empty again', () => {
  const capacity = UPGRADES.belly.capacity[0], { value } = JUNK.types.can;
  const { save, events } = carry(DATA, { ...NEW.save, cargo: 9, slots: capacity - 1 }, 'can');
  assert.deepEqual([save.cargo, save.slots, save.crunched], [0, 0, [9 + value]]);
  assert.deepEqual(events, [{ type: 'crunched', cubes: 1 }]);
  assert.deepEqual(carry(DATA, { ...NEW.save, cargo: 2, slots: 2 }, 'can').events, []);
});

test('crunch: a piece that does not fit crunches what is there first', () => {
  const { save, events } = carry(DATA, { ...NEW.save, belly: 1, cargo: 5, slots: 5 }, 'tire');
  assert.deepEqual([save.cargo, save.slots, save.crunched], [JUNK.types.tire.value, JUNK.types.tire.space, [5]]);
  assert.equal(events.length, 1);
  assert.equal(canCarry(DATA, { ...NEW.save, cargo: 1, slots: 1 }, 'tire'), false, 'an empty Belly would be too small for it');
});

test('crunch: the player carries the cubes of the limit plus one full Belly, and then no more', () => {
  const capacity = UPGRADES.belly.capacity[0]; let { save } = NEW, taken = 0;
  while (canCarry(DATA, save, 'can') && taken < 999) { ({ save } = carry(DATA, save, 'can')); taken++; }
  assert.deepEqual([taken, save.crunched.length, save.slots], [(LIMIT + 1) * capacity, LIMIT, capacity]);
  assert.equal(carriedValue(save), taken * JUNK.types.can.value);
});

test('crunch: SQUISH pays for cubes and loose junk together, with the multiplier, and the arrow points home for cubes alone', () => {
  const at = (away, save) => freeze({ ...NEW, player: { ...placeFrame(away), a: 0 }, save: { ...NEW.save, ...save } });
  const placeFrame = away => frameTowards(DATA, BASE_FRAME, { away, bearing: 0 });
  const squish = 2, { events, game: after } = squishAtBase(DATA, at(0, { squish, cargo: 3, slots: 3, crunched: [10, 20] }));
  assert.deepEqual(events, [{ type: 'squished', cubes: Math.round(33 * UPGRADES.squish.multiplier[squish]) }]);
  assert.deepEqual([after.save.cargo, after.save.slots, after.save.crunched], [0, 0, []]);
  assert.equal(squishAtBase(DATA, at(0, { crunched: [7] })).events[0].cubes, 7);
  assert.notEqual(turnToHome(DATA, at(10, { crunched: [7] }), 0), null);
  assert.equal(turnToHome(DATA, at(10, {}), 0), null);
});

test('crunch: cubes are saved, and saves from before format 7 get none', () => {
  assert.equal(SAVE_VERSION, 7);
  const saved = packSave({ ...NEW, save: { ...NEW.save, crunched: [6, 12] } }), { crunched, ...old } = saved, count = LAYOUT.length;
  assert.deepEqual(crunched, [6, 12]);
  assert.deepEqual(readImport(DATA, exportSave(saved), count), { save: saved });
  assert.deepEqual(loadSave(DATA, NEW, saved).save.crunched, [6, 12]);
  assert.deepEqual(updateSave(DATA, old), { ...old, crunched: [] });
  assert.deepEqual(readImport(DATA, JSON.stringify({ game: 'junk-golem', version: 6, save: old }), count), { save: { ...old, crunched: [] } });
  assert.equal(hasProgress(DATA, saved), true);
  for (const bad of [[-1], [1.5], ['6'], 6, Array(100).fill(1)]) {
    assert.equal(validSave(DATA, { ...saved, crunched: bad }, count), false);
    assert.deepEqual(loadSave(DATA, NEW, { ...saved, crunched: bad }).save.crunched, []);
  }
});

test('patches: every piece of junk is in exactly one, none is empty, and each region has the number in the data', () => {
  const { patches } = NEW, { perRegion } = CLEANING.patches;
  assert.ok(perRegion >= 20 && perRegion <= 40);
  assert.deepEqual(patches.flatMap(p => p.pieces).sort((a, b) => a - b), LAYOUT.map((_, i) => i));
  DATA.rusty.regions.forEach((_, region) => assert.equal(patches.filter(p => p.region === region).length, perRegion));
  patches.forEach(({ at, pieces, r, region }, p) => {
    assert.ok(pieces.length >= 5, `patch ${p} has ${pieces.length}`);
    for (const i of pieces) { assert.equal(LAYOUT[i].region, region); assert.equal(NEW.junk[i].patch, p); assert.ok(distanceBetween(DATA, at, LAYOUT[i].at) <= r); }
    assert.ok(r < 330, `patch ${p} reaches ${r}`);
  });
  assert.deepEqual(layoutPatches(DATA, LAYOUT), patches, 'the same every time');
  assert.deepEqual(layoutPatches(DATA, LAYOUT.slice(0, 7)).map(p => p.pieces.length).reduce((a, b) => a + b), 7, 'with less junk than patches too');
});

test('patches: clearing one is announced once, with how clean the region is, and a clean region instead of its last patch', () => {
  const { at, pieces, region } = NEW.patches[3], almost = takeMany(DATA, NEW, pieces.slice(1));
  assert.deepEqual(almost.events, []);
  const { events, game: after } = takeJunk(DATA, almost.game, pieces[0]), inRegion = LAYOUT.filter(j => j.region === region).length;
  assert.deepEqual(events, [{ type: 'patchCleared', patch: 3, region, at, percent: Math.floor(100 * pieces.length / inRegion) }]);
  assert.equal(after.patchLeft[3], 0);
  const all = takeMany(DATA, NEW, LAYOUT.flatMap((j, i) => j.region === 0 ? [i] : []));
  const names = all.events.filter(e => e.type !== 'patchCleared').map(e => e.type);
  assert.deepEqual(names, ['regionCleaned']);
  assert.deepEqual(takeMany(DATA, { ...NEW, ...takeMany(DATA, NEW, LAYOUT.flatMap((j, i) => j.region === 0 && i !== pieces[0] ? [i] : [])).game }, [pieces[0]]).events.map(e => e.type), ['regionCleaned']);
});

test('patches: what the golem takes counts too', () => {
  const { pieces } = NEW.patches[0], g = takeMany(DATA, NEW, pieces.slice(1)).game, last = g.junk[pieces[0]];
  const there = { ...g, player: { ...g.player, ...frameTowards(DATA, BASE_FRAME, { away: 2, bearing: 0 }) }, companion: { ...g.companion, at: last.at, target: pieces[0] } };
  let now = { ...there, player: { ...there.player, at: placeFrom(DATA, { ...BASE_FRAME, at: last.at }, 150, 0) } }; const types = [];
  for (let i = 0; i < 40 && !types.includes('patchCleared'); i++) { const r = runGolem(DATA, now, { move: STILL, dt: 0.05 }); now = r.game; types.push(...r.events.map(e => e.type)); }
  assert.ok(types.includes('golemCollected') && types.includes('patchCleared'), types.join());
});

test('patches: which are clear follows from the junk in the save, so nothing more is saved', () => {
  const g = takeMany(DATA, NEW, [...NEW.patches[5].pieces, ...NEW.patches[9].pieces.slice(2)]).game, saved = packSave(g);
  assert.equal(Object.keys(saved).some(key => /patch/i.test(key)), false);
  const again = loadSave(DATA, NEW, saved);
  assert.deepEqual(again.patchLeft, g.patchLeft);
  assert.deepEqual([again.patchLeft[5], again.patchLeft[9]], [0, 2]);
  assert.deepEqual(startOver(DATA, again).patchLeft, NEW.patchLeft);
});

test('patches: only the last few pieces glow', () => {
  const { lastPieces: few } = CLEANING.patches, { pieces } = NEW.patches[2], glow = left => lastPieces(DATA, takeMany(DATA, NEW, pieces.slice(left)).game);
  assert.equal(few, 3);
  assert.deepEqual(glow(few + 1), []);
  assert.deepEqual(glow(few), pieces.slice(0, few));
  assert.deepEqual(glow(0), []);
});

test('pickup sounds: each quick pickup sounds higher, and after a pause it starts again', () => {
  const { pauseSeconds } = CLEANING.chain; let chain = null; const pitches = [];
  for (let i = 0; i < 20; i++) { chain = nextInChain(DATA, chain, i * pauseSeconds * 0.9); pitches.push(chainPitch(DATA, chain)); }
  assert.equal(pitches[0], 1);
  for (let i = 1; i < CLEANING.chain.pitchSteps.length; i++) assert.ok(pitches[i] > pitches[i - 1]);
  assert.ok(pitches.at(-1) <= 4, 'and never gets shrill');
  assert.equal(nextInChain(DATA, chain, chain.at + pauseSeconds + 0.01).count, 0);
});

test('settings: sliders are kept, nonsense is not, and reduced motion stops all shaking', () => {
  assert.deepEqual(readSettings(DATA, null), { ...FEEL.settings, calm: false });
  assert.deepEqual(readSettings(DATA, { shake: 0.2, volume: 0, calm: false }, true), { shake: 0.2, volume: 0, calm: false });
  assert.equal(readSettings(DATA, null, true).calm, true, 'until the player chooses, the device decides');
  assert.deepEqual(readSettings(DATA, { shake: 7, volume: 'loud', calm: 1 }), { ...FEEL.settings, calm: false });
  assert.deepEqual([shakeAmount({ shake: 0.5, calm: false }), shakeAmount({ shake: 0.5, calm: true })], [0.5, 0]);
});

test('sweep: is part of every frame', () => assert.ok(STEPS.includes(sweepJunk) && STEPS.indexOf(sweepJunk) < STEPS.indexOf(collectJunk)));
