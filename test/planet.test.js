// Tests the round planet directly: walking on it, its regions, rocks, ridges and landmark, and saves from the flat map.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drivePlayer } from '../src/logic/driving.js';
import { loadSave, newGame } from '../src/logic/game.js';
import { layoutJunk, layoutRidges, layoutRocks } from '../src/logic/layout.js';
import { BASE_FRAME, RADIANS, distanceBetween, dot, frameAt, frameTowards, fromBase, isNear, localSpot, moveFrame, nearnessOf, placeFrom, readPlace, rightOf, savedPlace } from '../src/logic/planet.js';
import { seededRandom } from '../src/logic/random.js';
import { landmarkSpot, regionAt } from '../src/logic/regions.js';
import { freshSave, packSave, readImport, updateSave, validSave } from '../src/logic/save-format.js';
import { freeze } from './helpers/freeze.js';
import { loadGame } from './helpers/load-game.js';
import { DATA, RUSTY, TOTAL_JUNK, UPGRADES } from './helpers/data.js';

freeze(DATA);
const AROUND = 2 * Math.PI * RUSTY.radius, SPEED = UPGRADES.wheels.start;
const near = (a, b, room = 1e-6) => assert.ok(Math.abs(a - b) <= room, `${a} is not ${b}`);
const random = seededRandom(RUSTY.layout.seed), JUNK = freeze(layoutJunk(DATA, random)), ROCKS = freeze(layoutRocks(DATA, random));
const NAMES = RUSTY.regions.map(r => r.name);
const there = (away, bearing) => frameTowards(DATA, BASE_FRAME, { away, bearing });

test('planet: walking straight goes all the way around and comes back, facing the same way, in any direction', () => {
  for (const turn of [0, 1, 2.5, -1.3]) {
    const start = there(37, 200), steps = 5000, step = AROUND / steps;
    let frame = start, farthest = 0;
    for (let i = 0; i < steps; i++) {
      frame = moveFrame(DATA, frame, Math.cos(turn) * step, Math.sin(turn) * step);
      farthest = Math.max(farthest, distanceBetween(DATA, start.at, frame.at));
    }
    near(distanceBetween(DATA, start.at, frame.at), 0, 1e-3);
    near(dot(frame.east, start.east), 1);
    near(farthest, AROUND / 2, 10);
  }
});

test('planet: walking all the way around at starting speed takes 4 to 5 minutes', () => {
  const minutes = AROUND / SPEED / 60;
  assert.ok(minutes >= 4 && minutes <= 5, `${minutes} minutes`);
});

test('planet: a frame stays level and square, and places seen from it are where you get by walking', () => {
  let frame = there(100, 10);
  for (let i = 0; i < 20000; i++) frame = moveFrame(DATA, frame, 3, i % 7 - 3);
  near(Math.hypot(...frame.at), 1, 1e-12); near(Math.hypot(...frame.east), 1, 1e-12);
  near(dot(frame.at, frame.east), 0, 1e-12); near(dot(rightOf(frame), frame.east), 0, 1e-12);
  for (const [x, y] of [[100, -40], [-3000, 5000], [0, 12000], [0, 0]]) {
    const at = placeFrom(DATA, frame, x, y), spot = localSpot(DATA, frame, at);
    near(spot.x, x, 1e-3); near(spot.y, y, 1e-3);
    near(distanceBetween(DATA, frame.at, at), Math.hypot(x, y), 1e-3);
    if (x || y) assert.deepEqual([isNear(frame.at, at, nearnessOf(DATA, Math.hypot(x, y) + 1)), isNear(frame.at, at, nearnessOf(DATA, Math.hypot(x, y) - 1))], [true, false]);
  }
  const { away, bearing } = fromBase(DATA, there(120, 250).at);
  near(away, 120); near(bearing, 250);
});

test('planet: a saved place is the same place to within a step', () => {
  for (const at of [BASE_FRAME.at, there(180, 0).at, there(63, 211).at]) assert.ok(distanceBetween(DATA, readPlace(savedPlace(at)), at) < 1);
});

test('regions: the five lie from the base to the far side, and every place is in one of them', () => {
  assert.deepEqual(NAMES, ['Rust Flats', 'Tire Swamp', 'Scrap Canyon', 'Car Graveyard', 'Junk Mountain']);
  const name = (away, bearing) => NAMES[regionAt(DATA, there(away, bearing).at)];
  assert.deepEqual([name(0, 0), name(45, 120), name(45, 240), name(45, 0), name(150, 0), name(180, 0)], ['Rust Flats', 'Tire Swamp', 'Scrap Canyon', 'Car Graveyard', 'Junk Mountain', 'Junk Mountain']);
  const pick = seededRandom(4), share = NAMES.map(() => 0), places = 20000;
  for (let i = 0; i < places; i++) { const z = regionAt(DATA, there(Math.acos(1 - 2 * pick()) / RADIANS, pick() * 360).at); assert.ok(z >= 0); share[z] += 1 / places; }
  assert.ok(share.every(s => s > 0.02), `${share}`);
  assert.deepEqual(RUSTY.regions.map(r => r.needsScoop), [0, 1, 2, 3, 4].map(tier => tier * DATA.tools.levelsEach));
});

/** Walks straight ahead from a place for a while. Returns {game, entered: the regions, closed}. */
function walk(from, a, scoop, seconds) {
  let game = newGame(DATA, JUNK.slice(0, 1), ROCKS);
  game = { ...game, player: { ...from, a }, save: { ...game.save, scoop: scoop * DATA.tools.levelsEach }, region: regionAt(DATA, from.at) };
  const entered = [game.region], closed = new Set();
  for (let t = 0; t < seconds; t += 0.05) {
    const { game: next, events } = drivePlayer(DATA, game, { move: { x: Math.cos(a), y: Math.sin(a) }, dt: 0.05 });
    game = next;
    for (const e of events) if (e.type === 'enteredRegion') entered.push(e.region); else closed.add(e.region);
  }
  return { game, entered, closed: [...closed] };
}

test('gates: no region opens without its Scoop, whichever way the player pushes', () => {
  for (let scoop = 0; scoop < 4; scoop++) for (let bearing = 5; bearing < 360; bearing += 32) {
    const { entered } = walk(there(10, bearing), (bearing + scoop * 20) * RADIANS, scoop, 120);
    assert.ok(entered.every(z => RUSTY.regions[z].needsScoop <= scoop * DATA.tools.levelsEach), `Scoop ${scoop}, bearing ${bearing}: got into ${entered.map(z => NAMES[z])}`);
  }
});

test('gates: reloading at a closed border does not get the player past it', () => {
  const load = (away, bearing, scoop) => loadSave(DATA, newGame(DATA, JUNK), { ...freshSave(DATA), scoop: scoop * DATA.tools.levelsEach, ...savedPlace(there(away, bearing).at) }).player;
  const region = (away, bearing) => regionAt(DATA, there(away, bearing).at);
  const past = []; // places just past a border: of Rust Flats, and of Scrap Canyon when coming from Tire Swamp
  for (const bearing of [40, 130, 250]) { let away = 10; while (region(away, bearing) === 0) away += 0.001; past.push([away, bearing, 0]); }
  for (const away of [35, 60]) { let bearing = 150; while (region(away, bearing) === 1) bearing += 0.001; past.push([away, bearing, 1]); }
  for (const [away, bearing, scoop] of past) {
    const player = load(away, bearing, scoop);
    assert.equal(regionAt(DATA, player.at), scoop, `${away} ${bearing}`);
    assert.ok(distanceBetween(DATA, player.at, there(away, bearing).at) < 6, 'still right at the border');
    near(distanceBetween(DATA, load(away, bearing, 4).at, there(away, bearing).at), 0, 1);
  }
});

test('gates: with the top Scoop the player walks all the way around past the rocks, through every kind of border', () => {
  const met = new Set();
  for (const bearing of [20, 47, 130, 250]) {
    const { game, entered } = walk(there(3, bearing), bearing * RADIANS, 4, 1.08 * AROUND / SPEED);
    entered.forEach(z => met.add(z));
    assert.ok(entered.includes(4) && entered.at(-1) !== 4 || entered.lastIndexOf(0) > 0, `bearing ${bearing} went through ${entered}`);
    assert.ok(distanceBetween(DATA, game.player.at, BASE_FRAME.at) < 0.3 * AROUND, 'back on the side of the base');
  }
  assert.equal(met.size, 5);
  // Straight ahead from the base is the crashed ship, the end of the journey.
  const { game } = walk(there(1, 0), 0, 4, 0.6 * AROUND / SPEED);
  assert.ok(distanceBetween(DATA, game.player.at, there(RUSTY.landmark.away, RUSTY.landmark.bearing).at) < RUSTY.landmark.footRadius + 20, 'reaches the ship');
});

test('layout: rocks stand in their own region, clear of the base, the junk and each other', () => {
  for (const { name, rocks } of RUSTY.regions) for (const { shape, count } of rocks) assert.equal(ROCKS.filter(r => r.shape === shape).length, count, `${name}: ${shape}`);
  ROCKS.forEach((rock, i) => {
    assert.equal(regionAt(DATA, rock.at), rock.region);
    for (let a = 0; a < 6.28; a += 0.4) assert.equal(regionAt(DATA, placeFrom(DATA, frameAt(rock.at), Math.cos(a) * rock.r, Math.sin(a) * rock.r)), rock.region, 'not across a border');
    const gap = at => distanceBetween(DATA, rock.at, at) - rock.r;
    assert.ok(gap(BASE_FRAME.at) > RUSTY.layout.clearAroundBase);
    assert.ok(ROCKS.slice(0, i).every(o => gap(o.at) - o.r > 2 * DATA.bots.player.bodyRadius), 'room to walk between');
    assert.ok(JUNK.every(j => gap(j.at) > j.r), `${rock.shape} stands on junk`);
  });
});

test('layout: every closed region has a ridge, just inside it, without wide gaps', () => {
  const ridges = layoutRidges(DATA, seededRandom(1)), pick = seededRandom(2);
  ridges.forEach(r => assert.equal(regionAt(DATA, r.at), r.region));
  assert.deepEqual([...new Set(ridges.map(r => r.region))].sort(), [1, 2, 3, 4]);
  for (let i = 0; i < 60; i++) { // walks out from the base to the first border
    const bearing = pick() * 360; let away = 10;
    while (regionAt(DATA, there(away, bearing).at) === 0) away += 0.05;
    const { at } = there(away, bearing);
    assert.ok(Math.min(...ridges.map(r => distanceBetween(DATA, r.at, at) - r.r)) < 60, `a gap at bearing ${bearing}`);
  }
});

test('landmark: the ship rises over the horizon from most of the planet, the closer the higher, and is where it seems from close by', () => {
  const ship = there(RUSTY.landmark.away, RUSTY.landmark.bearing), HIGH = 2850; // how high its tip is, see shipShape in src/shapes3d.js
  const topAngle = away => { // how far its tip is above the horizon for the player's eyes, in degrees
    const frame = frameTowards(DATA, ship, { away, bearing: 77 }), { x, y } = landmarkSpot(DATA, frame), a = Math.hypot(x, y) / RUSTY.radius, eye = DATA.view3d.eyeHeight;
    near(Math.atan2(y, x), Math.atan2(localSpot(DATA, frame, ship.at).y, localSpot(DATA, frame, ship.at).x)); // in the right direction
    const up = Math.atan2((RUSTY.radius + HIGH) * Math.cos(a) - RUSTY.radius - eye, (RUSTY.radius + HIGH) * Math.sin(a)), horizon = -Math.acos(RUSTY.radius / (RUSTY.radius + eye));
    return (up - horizon) / RADIANS;
  };
  const angles = [30, 60, 90, 120, 150, 159].map(topAngle);
  angles.forEach((angle, i) => assert.ok(angle > 5 && (!i || angle < angles[i - 1]), `${angles}`));
  assert.ok(topAngle(178) < 0, 'out of sight on the exact opposite side, where its direction would spin');
  const frame = frameTowards(DATA, ship, { away: 10, bearing: 5 }), real = localSpot(DATA, frame, ship.at), seems = landmarkSpot(DATA, frame);
  near(seems.x, real.x); near(seems.y, real.y);
  assert.ok(fromBase(DATA, ship.at).away > 120 && NAMES[regionAt(DATA, ship.at)] === 'Junk Mountain', 'on the far side');
});

/** A save from the flat map: pieces cleared in some zones. */
const FLAT = { cubes: 77, scoop: 2, belly: 4, wheels: 1, squish: 2, helpers: 1, wind: 0, magnet: 0, cargo: 30, slots: 7, alive: JUNK.map((j, i) => j.region === 0 || j.region === 1 && i % 2 ? '0' : '1').join(''), px: 1500, py: 300, done: 0, seen: 1, zoom: 60 };
const { px, py, pz, look, golemLook } = freshSave(DATA), HOME = { px, py, pz };
const load = save => loadSave(DATA, newGame(DATA, JUNK), save);
/** The same save? Names the fields that differ, because the junk list is long. */
const same = (a, b) => assert.equal([...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k])).join(), '');
/** That save as it is now, with its helper as Golem power. */
const MOVED = packSave(load(FLAT));

test('flat Rusty: every zone becomes its region with the same progress, and the player starts at the base', () => {
  const game = load(FLAT);
  assert.deepEqual([MOVED.px, MOVED.py, MOVED.pz, MOVED.made, MOVED.zoom, MOVED.scoop], [px, py, pz, 0, 60, 2 * DATA.tools.levelsEach]);
  assert.deepEqual([MOVED.look, MOVED.golemLook], [look, golemLook]);
  assert.ok(MOVED.golem > 0 && MOVED.cubes >= 77 + 30);
  assert.equal(validSave(DATA, MOVED, TOTAL_JUNK), true);
  assert.deepEqual(game.cleared, [1, 0, 0, 0, 0]);
  game.regionLeft.forEach((left, z) => {
    const mine = JUNK.flatMap((j, i) => j.region === z ? [FLAT.alive[i]] : []), share = mine.filter(c => c === '1').length / mine.length;
    assert.ok(Math.abs(left / game.regionTotal[z] - share) < 0.01, `region ${z}`);
  });
  same(packSave(load(MOVED)), MOVED); // it is only moved once
  assert.equal(updateSave(DATA, MOVED), MOVED);
  const done = packSave(load({ ...FLAT, alive: '0'.repeat(TOTAL_JUNK), done: 1 }));
  assert.deepEqual([done.done, done.alive.includes('1')], [1, false], 'a finished Rusty stays finished');
});

test('flat Rusty: files, backups and the browser save move over, and a copy is kept', () => {
  const file = (version, save) => JSON.stringify({ game: 'junk-golem', version, save });
  same(packSave(load(readImport(DATA, file(3, FLAT), TOTAL_JUNK).save)), MOVED);
  assert.match(readImport(DATA, file(3, { ...FLAT, zoom: undefined }), TOTAL_JUNK).problem, /damaged/);
  const game = loadGame({ save: FLAT, backup: { why: 'starting over', at: 1, save: { ...FLAT, cubes: 5 } } });
  same(game.save(), MOVED);
  assert.deepEqual(game.storedFlat(), FLAT);
  game.click('restore');
  assert.ok(game.save().cubes < MOVED.cubes && game.save().scoop === MOVED.scoop);
  assert.equal(loadGame({ save: game.save() }).storedFlat(), null);
});
