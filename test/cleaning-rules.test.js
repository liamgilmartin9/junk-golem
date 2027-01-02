// Tests the rules of cleaning directly: sweeping, crunching, patches, the chain of pickup sounds, and the settings.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bellyCapacity, canCarry, carry, carryLimit, cubesOnBack, looseJunk } from '../src/logic/belly.js';
import { chainPitch, nextInChain } from '../src/logic/chain.js';
import { collectJunk } from '../src/logic/collecting.js';
import { runGolem } from '../src/logic/companion.js';
import { STEPS, loadSave, newGame, startOver } from '../src/logic/game.js';
import { layoutJunk } from '../src/logic/layout.js';
import { turnToHome } from '../src/logic/looking.js';
import { layoutPatches, lastPieces } from '../src/logic/patches.js';
import { BASE_FRAME, distanceBetween, frameTowards, localSpot, moveFrame, placeFrom } from '../src/logic/planet.js';
import { seededRandom } from '../src/logic/random.js';
import { takeBites } from '../src/logic/regions.js';
import { packSave } from '../src/logic/save-format.js';
import { toolOf } from '../src/logic/ladder.js';
import { readSettings, shakeAmount } from '../src/logic/settings.js';
import { squishAtPad } from '../src/logic/squish.js';
import { sweepJunk } from '../src/logic/sweeping.js';
import { freeze } from './helpers/freeze.js';
import { CLEANING, DATA, FEEL, JUNK, TOOLS, top } from './helpers/data.js';

const LAYOUT = layoutJunk(DATA, seededRandom(DATA.rusty.layout.seed)), NEW = newGame(DATA, LAYOUT);
const AT = frameTowards(DATA, BASE_FRAME, { away: 70, bearing: 130 }), LIMIT = CLEANING.pack.cubes, STILL = { x: 0, y: 0 };
const piece = (type, ahead, right = 0) => ({ type, region: 1, at: placeFrom(DATA, AT, ahead, right), r: JUNK.types[type].radius, rot: 0, alive: 1 });
const turned = (type, away, degrees) => piece(type, away * Math.cos(degrees * Math.PI / 180), away * Math.sin(degrees * Math.PI / 180));
function game(junk, { a = 0, ...save } = {}) {
  const fresh = newGame(DATA, junk), g = loadSave(DATA, fresh, { ...packSave(fresh), ...save });
  return freeze({ ...g, save: { ...g.save, boosts: fresh.save.boosts }, player: { ...AT, a } }); // regions without junk count as clean, with all their milestones
}
/** The tool power that opens region z, and with that the tool for it. */
const OPENS = DATA.rusty.regions.map(r => r.needsScoop);
/** Takes all junk out of these pieces, down to the ground. */
const clear = (g, patches) => { const events = []; for (const p of patches) while (g.patchLeft[p]) { const t = takeBites(DATA, g, g.patches[p].pieces.map(i => ({ i, most: 1e15 }))); g = t.game; events.push(...t.events); } return { game: g, events }; };
const patchesOf = region => NEW.patches.flatMap((p, k) => p.region === region ? [k] : []);
const sweep = (g, { yaw = 0, free = false, move = STILL, dt = 0.05 } = {}) => sweepJunk(DATA, g, { move, dt, sweep: { yaw, free } });
const ahead = (g, i = 0) => localSpot(DATA, AT, g.junk[i].at);
const moved = (g, i = 0) => distanceBetween(DATA, g.junk[i].at, AT.at);

test('sweep: pulls junk in front closer, and nothing beside, behind, too far or too big', () => {
  const { degrees, range } = TOOLS.tiers[0], r = JUNK.types.can.radius, half = degrees / 2;
  const pulls = (one, changes) => { const g = game([one], changes); return moved(sweep(g).game) < moved(g) - 1; };
  assert.equal(pulls(piece('can', 60)), true);
  assert.equal(pulls(turned('can', 60, half - 2)), true);
  assert.equal(pulls(turned('can', 60, -half + 2)), true);
  assert.equal(pulls(turned('can', 60, half + 2)), false, 'beside');
  assert.equal(pulls(piece('can', -60)), false, 'behind');
  assert.equal(pulls(piece('can', range + r - 1)), true);
  assert.equal(pulls(piece('can', range + r + 1)), false, 'too far');
  assert.equal(pulls(piece('box', 60)), false, 'needs a better Scoop');
  assert.equal(pulls(piece('box', 60), { scoop: OPENS[1] }), true, 'also what is not metal');
  const g = game([piece('can', 60)]);
  assert.deepEqual(sweepJunk(DATA, g, { move: STILL, dt: 0.05, sweep: null }), { game: g, events: [] }, 'only while sweeping');
});

test('sweep: what is pulled in ends up in the Backpack bite by bite, and never flies past the player', () => {
  let g = game([piece('can', 80), piece('can', 70, 20), piece('can', 900)]); const events = [];
  for (let i = 0; i < 60; i++) for (const step of [sweepJunk, collectJunk]) { const r = step(DATA, g, { move: STILL, dt: 0.05, sweep: { yaw: 0, free: false } }); g = freeze(r.game); events.push(...r.events); assert.ok(ahead(g).x > 0); }
  const bites = events.filter(e => e.type === 'collected');
  assert.ok(bites.length >= 8 && bites.length <= 3 * TOOLS.tiers[0].bites + 1, `${bites.length} bites in 3 seconds`);
  assert.equal(g.save.slots, bites.reduce((sum, e) => sum + e.units, 0));
  assert.equal(g.junk[2].home, undefined, 'the far one stays');
  const strong = sweep(game([piece('can', 40)], { scoop: top('scoop') })).game;
  assert.ok(ahead(strong).x > 15 && ahead(strong).x < 40, `with the best tool it stops at ${ahead(strong).x}`);
});

test('sweep: every new tool is clearly wider, longer, faster and takes more at once, and levels in between only make bites bigger', () => {
  const keys = ['degrees', 'range', 'speed', 'atOnce'];
  TOOLS.tiers.slice(1).forEach((now, i) => { for (const key of keys) assert.ok(now[key] >= TOOLS.tiers[i][key] * 1.1, `${key} of the ${now.name}`); });
  for (let scoop = 0; scoop <= top('scoop'); scoop++) assert.equal(toolOf(DATA, { scoop }), TOOLS.tiers[Math.min(TOOLS.tiers.length - 1, Math.floor(scoop / TOOLS.levelsEach))]);
  const taken = scoop => { const g = game(Array.from({ length: 30 }, (_, i) => piece('can', 50 + i, i - 15)), { scoop }), after = sweep(g).game; return after.junk.filter((j, i) => j !== g.junk[i]).length; };
  assert.deepEqual(OPENS.map(taken), TOOLS.tiers.map(t => t.atOnce));
});

test('sweep: with a full Backpack nothing moves, and it says so', () => {
  const g = game([piece('can', 60)], { cargo: 6, slots: carryLimit(DATA, NEW.save) });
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

test('sweep: junk never leaves its pile far behind', () => {
  let g = game([piece('can', 80)]);
  for (let k = 0; k < 400; k++) { // the player stays 60 away, whatever happens
    g = sweep(g).game;
    const { x, y } = localSpot(DATA, g.player, g.junk[0].at), d = Math.hypot(x, y);
    g = { ...g, player: { ...g.player, ...moveFrame(DATA, g.player, x * (1 - 60 / d), y * (1 - 60 / d)) } };
  }
  assert.ok(distanceBetween(DATA, g.junk[0].at, g.junk[0].home) > CLEANING.sweep.farthestFromHome / 2, 'it really was dragged');
  assert.ok(distanceBetween(DATA, g.junk[0].at, g.junk[0].home) <= CLEANING.sweep.farthestFromHome);
});

test('crunch: every full Backpack becomes one cube on the back, and there is room again', () => {
  const one = bellyCapacity(DATA, NEW.save), at = (slots, units) => carry(DATA, { ...NEW.save, slots, cargo: slots }, units, 0);
  assert.deepEqual(at(one - 1, 1).events, [{ type: 'crunched', cubes: 1 }]);
  assert.deepEqual(at(one - 2, 1).events, []);
  assert.deepEqual(at(0, 2 * one + 3).events, [{ type: 'crunched', cubes: 2 }]);
  const { save } = at(0, 2 * one + 3);
  assert.deepEqual([cubesOnBack(DATA, save), looseJunk(DATA, save), save.slots], [2, 3, 2 * one + 3]);
  const all = at(0, carryLimit(DATA, NEW.save)).save;
  assert.deepEqual([cubesOnBack(DATA, all), looseJunk(DATA, all), canCarry(DATA, all)], [LIMIT, one, false], 'the last load stays loose');
  assert.equal(all.slots, one * (LIMIT + 1));
  assert.equal(canCarry(DATA, { ...all, slots: all.slots - 1 }), true);
});

test('crunch: SQUISH pays for everything that is carried, and the arrow points to the pad with a load or without', () => {
  const at = (away, save) => freeze({ ...NEW, player: { ...frameTowards(DATA, BASE_FRAME, { away, bearing: 0 }), a: 0 }, save: { ...NEW.save, ...save } });
  const { events, game: after } = squishAtPad(DATA, at(0, { cargo: 700, slots: 130 }));
  assert.deepEqual([events[0].type, events[0].cubes], ['squished', 700 / CLEANING.worth.junkPerCube]);
  assert.deepEqual([after.save.cargo, after.save.slots], [0, 0]);
  assert.notEqual(turnToHome(DATA, at(10, { cargo: 7, slots: 7 }), 0), null);
  assert.notEqual(turnToHome(DATA, at(10, {}), 0), null);
  assert.equal(turnToHome(DATA, at(0, {}), 0), null);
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
  const { at, region } = NEW.patches[3], { events, game: after } = clear(NEW, [3]), all = patchesOf(region);
  const cleared = events.filter(e => e.type === 'patchCleared'), total = NEW.regionTotal[region];
  assert.deepEqual(cleared, [{ type: 'patchCleared', patch: 3, region, at, percent: Math.floor(100 * (total - after.regionLeft[region]) / total) }]);
  assert.equal(after.patchLeft[3], 0);
  const names = clear(NEW, all).events.map(e => e.type).filter(type => type === 'patchCleared' || type === 'regionCleaned');
  assert.deepEqual(names, [...all.slice(1).map(() => 'patchCleared'), 'regionCleaned']);
});

test('patches: what the golem takes counts too', () => {
  // One layer with one junk in the last piece of a patch, which the golem stands on.
  const i = NEW.patches[0].pieces[0], empty = { ...clear(NEW, [0]).game }, last = { ...NEW.junk[i], left: 1 };
  const g = { ...empty, junk: empty.junk.map((j, k) => k === i ? last : j), patchLeft: empty.patchLeft.map((n, p) => p ? n : 1), regionLeft: empty.regionLeft.map((n, z) => z ? n : n + 1), piles: empty.piles.map((pile, p) => p ? pile : { layers: 1, upper: 1, below: 0 }) };
  let now = { ...g, player: { ...g.player, at: placeFrom(DATA, { ...BASE_FRAME, at: last.at }, 150, 0) }, companion: { ...g.companion, at: last.at, target: i } }; const types = [];
  for (let k = 0; k < 40 && !types.includes('patchCleared'); k++) { const r = runGolem(DATA, now, { move: STILL, dt: 0.05 }); now = r.game; types.push(...r.events.map(e => e.type)); }
  assert.ok(types.includes('golemCollected') && types.includes('patchCleared'), types.join());
});

test('patches: what is left of each comes back from a save, and starting over fills them again', () => {
  const g = takeBites(DATA, clear(NEW, [5]).game, NEW.patches[9].pieces.slice(2).map(i => ({ i, most: 1e15 }))).game;
  const again = loadSave(DATA, NEW, packSave(g));
  assert.deepEqual([again.patchLeft, again.piles, again.regionLeft], [g.patchLeft, g.piles, g.regionLeft]);
  assert.deepEqual([again.patchLeft[5], again.patchLeft[9]], [0, 2]);
  assert.deepEqual([startOver(DATA, again).patchLeft, startOver(DATA, again).regionLeft], [NEW.patchLeft, NEW.regionLeft]);
});

test('patches: only the last few pieces of a layer glow', () => {
  const { lastPieces: few } = CLEANING.patches, { pieces } = NEW.patches[2], glow = left => lastPieces(DATA, takeBites(DATA, NEW, pieces.slice(left).map(i => ({ i, most: NEW.junk[i].left }))).game);
  assert.equal(few, 3);
  assert.deepEqual(glow(few + 1), []);
  assert.deepEqual(glow(few), pieces.slice(0, few));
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
  assert.deepEqual(readSettings(DATA, { shake: 0.2, volume: 0, calm: false }, true), { ...FEEL.settings, shake: 0.2, volume: 0, calm: false });
  assert.deepEqual(readSettings(DATA, { follow: false, followSpeed: 1.5 }), { ...FEEL.settings, follow: false, followSpeed: 1.5, calm: false });
  for (const followSpeed of [0, 9, 'fast', null]) assert.equal(readSettings(DATA, { follow: 'no', followSpeed }).followSpeed, 1);
  assert.equal(readSettings(DATA, { follow: 'no' }).follow, true, 'on until the player switches it off');
  assert.equal(readSettings(DATA, null, true).calm, true, 'until the player chooses, the device decides');
  assert.deepEqual(readSettings(DATA, { shake: 7, volume: 'loud', calm: 1 }), { ...FEEL.settings, calm: false });
  assert.deepEqual([shakeAmount({ shake: 0.5, calm: false }), shakeAmount({ shake: 0.5, calm: true })], [0.5, 0]);
});

test('sweep: is part of every frame', () => assert.ok(STEPS.includes(sweepJunk) && STEPS.indexOf(sweepJunk) < STEPS.indexOf(collectJunk)));
