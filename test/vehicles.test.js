// Tests the rules for parts, the Garage and vehicles in src/logic/, with the real numbers from data/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carryLimit, roomLeft } from '../src/logic/belly.js';
import { collectJunk } from '../src/logic/collecting.js';
import { runGolem } from '../src/logic/companion.js';
import { drivePlayer } from '../src/logic/driving.js';
import { findOf, findsIn, glintSpots } from '../src/logic/finds.js';
import { STEPS, loadSave, newGame, startOver } from '../src/logic/game.js';
import { garagePlace, shedPlace } from '../src/logic/garage-place.js';
import { buildVehicle, buyTrack, missingParts, trackProblem, vehicleProblem } from '../src/logic/garage.js';
import { handOver } from '../src/logic/hauling.js';
import { bootSpeed } from '../src/logic/ladder.js';
import { layoutJunk, layoutRocks } from '../src/logic/layout.js';
import { nearestThing } from '../src/logic/nearest-thing.js';
import { padSpot } from '../src/logic/pads.js';
import { fullPile } from '../src/logic/piles.js';
import { BASE_FRAME, distanceBetween, frameAt, frameTowards, localSpot, moveFrame, placeFrom, savedPlace } from '../src/logic/planet.js';
import { seededRandom } from '../src/logic/random.js';
import { regionAt, takeBites } from '../src/logic/regions.js';
import { callVehicle, driveVehicle, enterVehicle, exitVehicle, resetVehicle } from '../src/logic/riding.js';
import { exportSave, hasProgress, packSave, readImport, updateSave, validSave } from '../src/logic/save-format.js';
import { sweepJunk } from '../src/logic/sweeping.js';
import { nextUnlock } from '../src/logic/saving-up.js';
import { lookTier } from '../src/logic/look-ladder.js';
import { trackItem, trackPower, trackCost, topSpeed } from '../src/logic/vehicle-ladder.js';
import { squareAt } from '../src/logic/build-grid.js';
import { squareProblem } from '../src/logic/building.js';
import { freeze } from './helpers/freeze.js';
import { DATA } from './helpers/data.js';

freeze(DATA);
const { kinds, parts } = DATA.vehicles, { rover } = kinds, ALL = Object.keys(parts), LOOK = DATA.looks.rover.start;
const random = seededRandom(DATA.rusty.layout.seed), JUNK = layoutJunk(DATA, random), ROCKS = layoutRocks(DATA, random);
const NEW = newGame(DATA, JUNK, ROCKS);
/** A game that can go anywhere, with a rover parked at `at` and the player beside it. */
const made = (save = {}) => ({ ...NEW, save: { ...NEW.save, scoop: 40, cubes: 1e14, parts: ALL, ...save } });
const ready = (levels = {}, save = {}) => made({ vehicles: { rover: { speed: 0, cargo: 0, power: 0, look: LOOK, ...levels } }, last: 'rover', ...save });
const driving = (frame, game = ready()) => ({ ...game, player: { ...frame, a: 0 }, parked: { rover: { ...frame, a: 0 } }, save: { ...game.save, driving: 'rover' }, drive: { speed: 0, fuel: 1, boosting: false, aim: 0 } });
const run = (game, input, seconds, dt = 0.05) => { const events = []; for (let t = 0; t < seconds - 1e-9; t += dt) { const went = driveVehicle(DATA, game, { move: { x: 0, y: 0 }, ...input, dt }); ({ game } = went); events.push(...went.events); } return { game, events }; };
/** An empty stretch of Rust Flats. */
const OPEN = (() => { for (let bearing = 0; bearing < 360; bearing += 5) { const frame = frameTowards(DATA, BASE_FRAME, { away: 10, bearing }); if (regionAt(DATA, frame.at) === 0 && ROCKS.every(r => distanceBetween(DATA, r.at, frame.at) > r.r + 500)) return frame; } throw new Error('no open spot'); })();
/** Clears whole patches, the given ones, in one bite for every piece. */
const clear = (game, patches) => { const events = []; for (const p of patches) { const { pieces, sizes } = game.patches[p], all = sizes.reduce((a, b) => a + b, 0); for (const i of pieces) { const got = takeBites(DATA, game, [{ i, most: all }]); ({ game } = got); events.push(...got.events); } } return { game, events }; };
const patchesOf = region => NEW.patches.flatMap((patch, p) => patch.region === region ? [p] : []);

// ---- parts ----

test('parts: every part has a region, a vehicle that needs it, and a promise that fits in that region', () => {
  for (const [id, part] of Object.entries(parts)) {
    assert.ok(kinds[part.for], id);
    assert.ok(part.patches >= 1 && part.patches <= DATA.cleaning.patches.perRegion, id);
    assert.equal(findOf(DATA, id), part);
  }
  for (const id in kinds) assert.ok(Object.values(parts).filter(part => part.for === id).length >= 2, `${id} needs a few parts`);
});

test('parts: each glints in a patch of its own region, always the same one', () => {
  const spots = glintSpots(DATA, NEW), again = glintSpots(DATA, newGame(DATA, JUNK, ROCKS));
  assert.deepEqual(spots, again);
  assert.deepEqual(spots.map(({ id }) => id).sort(), [...ALL].sort());
  for (const { id, patch } of spots) assert.equal(NEW.patches[patch].region, parts[id].region);
});

test('parts: clearing the patch that glints digs the part up, and then it stops glinting', () => {
  const { id, patch } = glintSpots(DATA, NEW)[0], { game, events } = clear(NEW, [patch]);
  assert.deepEqual(events.filter(e => e.type === 'partFound').map(e => e.part), [id]);
  assert.ok(game.save.parts.includes(id));
  assert.ok(!glintSpots(DATA, game).some(one => one.id === id));
});

test('parts: never pure luck, a part is certain after its number of patches in the region', () => {
  for (const [id, { patches, region }] of Object.entries(parts)) {
    const glint = glintSpots(DATA, NEW).find(one => one.id === id).patch, others = patchesOf(region).filter(p => p !== glint);
    const before = clear(NEW, others.slice(0, patches - 1)).game;
    assert.ok(!before.save.parts.includes(id), `${id} too early`);
    const { game, events } = clear(before, [others[patches - 1]]);
    assert.deepEqual(events.filter(e => e.type === 'partFound').map(e => e.part), [id]);
    assert.ok(game.save.parts.includes(id));
  }
});

test('parts: a patch of another region does not count, and nothing is found twice', () => {
  const [id, { patches, region }] = Object.entries(parts)[0], other = patchesOf(region + 3).slice(0, patches);
  assert.deepEqual(clear(NEW, other).game.save.parts, []);
  const all = clear(NEW, patchesOf(region));
  assert.equal(all.events.filter(e => e.type === 'partFound' && e.part === id).length, 1);
});

test('parts: what the golem digs up counts too', () => {
  const { patch, id } = glintSpots(DATA, NEW)[0], i = NEW.patches[patch].pieces[0], at = frameAt(NEW.junk[i].at);
  // One piece with one bit of junk is left of the patch, and the golem stands on it.
  const junk = NEW.junk.map((j, k) => NEW.patches[patch].pieces.includes(k) && k !== i ? { ...j, alive: 0, left: 0 } : k === i ? { ...j, left: 1 } : j);
  const game = { ...NEW, junk, save: { ...NEW.save, scoop: 40 }, piles: NEW.piles.map((pile, p) => p === patch ? { layers: 1, upper: 1, below: 0 } : pile), patchLeft: NEW.patchLeft.map((n, p) => p === patch ? 1 : n), player: { ...moveFrame(DATA, at, 200, 0), a: 0 }, companion: { ...NEW.companion, ...at, target: i, resting: false } };
  const { events, game: after } = runGolem(DATA, game, { move: { x: 0, y: 0 }, dt: 0.1 });
  assert.ok(events.some(e => e.type === 'partFound' && e.part === id) && after.save.parts.includes(id));
});

// ---- the Garage ----

test('garage: a vehicle needs its parts, cubes and a visit to the Garage', () => {
  const at = { player: { ...garagePlace(DATA), a: 0 } }, problem = (save, more = at) => vehicleProblem(DATA, { ...made(save), ...more }, 'rover');
  assert.equal(problem({ parts: [] }), 'parts');
  assert.deepEqual(missingParts(DATA, { parts: [ALL[1]] }, 'rover'), ALL.filter(id => id !== ALL[1] && parts[id].for === 'rover'));
  assert.equal(problem({}, { player: { ...OPEN, a: 0 } }), 'far');
  assert.equal(problem({ cubes: rover.cost - 1 }), 'cubes');
  assert.equal(problem({ cubes: rover.cost }), null);
  assert.equal(problem({ vehicles: ready().save.vehicles }), 'built');
});

test('garage: building takes the cubes and parks the vehicle where it fits', () => {
  const game = { ...made({ cubes: rover.cost + 5 }), player: { ...garagePlace(DATA), a: 0 } }, next = buildVehicle(DATA, game, 'rover');
  assert.equal(next.save.cubes, 5);
  assert.deepEqual(next.save.vehicles.rover, { speed: 0, cargo: 0, power: 0, look: LOOK });
  assert.equal(next.save.last, 'rover');
  const spot = next.parked.rover;
  assert.ok(distanceBetween(DATA, spot.at, garagePlace(DATA).at) < 250 && distanceBetween(DATA, spot.at, shedPlace(DATA).at) >= rover.radius + DATA.vehicles.garage.shedRadius - 1e-6);
  assert.ok(buildVehicle(DATA, { ...game, save: { ...game.save, parts: [] } }, 'rover') === null); // ok, because showing a whole game takes too much memory
});

test('garage: a vehicle or upgrade never takes the cubes for the tool that opens the next junk', () => {
  // Everything that is open is clean, so what the player owns is all there is.
  const left = NEW.regionLeft.map((n, z) => z < 4 ? 0 : n), poor = { ...made({ scoop: 39, cubes: 3e13 }), regionLeft: left, player: { ...garagePlace(DATA), a: 0 } };
  const need = nextUnlock(DATA, poor).cost, { vehicles } = ready().save, cost = trackCost(DATA, { vehicles }, 'rover', 'speed');
  const buys = cubes => vehicleProblem(DATA, { ...poor, save: { ...poor.save, cubes } }, 'rover'), has = cubes => ({ ...poor, save: { ...poor.save, cubes, vehicles } });
  assert.deepEqual([buys(need + rover.cost - 1), buys(need + rover.cost)], ['saveUp', null]);
  assert.deepEqual([need + cost - 1, need + cost].map(cubes => trackProblem(DATA, has(cubes), 'rover', 'speed')), ['saveUp', null]);
  assert.ok(buyTrack(DATA, has(need + cost - 1), 'rover', 'speed') === null);
});

test('garage: three upgrades for each vehicle, each paid for and each level better and dearer than the last', () => {
  for (const [id, kind] of Object.entries(kinds)) {
    assert.deepEqual(Object.keys(kind.tracks), ['speed', 'cargo', 'power']);
    for (const [track, { levels }] of Object.entries(kind.tracks)) {
      let game = ready(), paid = 0;
      for (let level = 0; level < levels; level++) {
        const cost = trackCost(DATA, game.save, id, track), cubes = game.save.cubes, was = trackPower(DATA, game.save, id, track);
        game = buyTrack(DATA, { ...game, save: { ...game.save, cubes: Math.max(cubes, cost) } }, id, track);
        assert.ok(cost > paid, `${track} ${level}`); paid = cost;
        assert.equal(game.save.cubes, Math.max(cubes, cost) - cost);
        assert.equal(game.save.vehicles[id][track], level + 1);
        assert.ok(trackPower(DATA, game.save, id, track) > was);
      }
      assert.equal(trackCost(DATA, game.save, id, track), null);
      assert.equal(buyTrack(DATA, game, id, track), null);
      assert.deepEqual([0, levels].map(level => lookTier(DATA, trackItem(id, track), level)), [0, 4]);
    }
  }
  assert.equal(trackProblem(DATA, ready({}, { cubes: 1 }), 'rover', 'speed'), 'cubes');
  assert.equal(trackProblem(DATA, made(), 'rover', 'speed'), 'notBuilt');
});

test('garage: every level can be paid with the most cubes anyone can have', () => {
  for (const [id, { tracks }] of Object.entries(DATA.vehicles.kinds)) for (const [track, { levels }] of Object.entries(tracks)) {
    const cost = trackCost(DATA, { vehicles: { [id]: { [track]: levels - 1 } } }, id, track);
    assert.ok(cost < 1e15, `${track}: ${cost}`);
  }
});

test('garage: nothing can be built where it stands', () => {
  assert.equal(squareProblem(DATA, { ...made(), junk: NEW.junk }, 'belt', squareAt(DATA, garagePlace(DATA).at)), 'base');
});

// ---- driving ----

test('rover: about 3 times the top speed of the Boots, and the far side is less than 30 seconds away', () => {
  const speed = topSpeed(DATA, ready().save, 'rover'), best = bootSpeed(DATA, { ...NEW.save, wheels: DATA.upgrades.wheels.levels });
  assert.ok(speed / best > 2.7 && speed / best < 3.4, `${speed / best}`);
  assert.ok(Math.PI * DATA.rusty.radius / speed < 30);
});

test('driving: it speeds up gently, turns towards the stick without a reverse gear, and rolls to a stop', () => {
  let { game } = run(driving(OPEN), { move: { x: 1, y: 0 } }, 0.1);
  assert.ok(game.drive.speed > 0 && game.drive.speed < 0.5 * rover.tracks.speed.start);
  ({ game } = run(driving(OPEN), { move: { x: 1, y: 0 } }, 3));
  assert.ok(Math.abs(game.drive.speed - topSpeed(DATA, game.save, 'rover')) < 2);
  // Pulling the stick back turns it around. It never goes backwards.
  let was = game;
  for (let i = 0; i < 60; i++) {
    ({ game } = run(game, { move: { x: -1, y: 0 } }, 0.05));
    const { x, y } = localSpot(DATA, was.player, game.player.at), way = Math.cos(Math.atan2(y, x) - game.player.a);
    assert.ok(Math.hypot(x, y) < 0.5 || way > 0.9, `frame ${i}`);
    was = game;
  }
  assert.ok(Math.abs(Math.abs(Math.atan2(Math.sin(game.player.a), Math.cos(game.player.a))) - Math.PI) < 0.1);
  ({ game } = run(game, {}, 3));
  assert.equal(game.drive.speed, 0);
});

test('driving: the boost is faster, runs out, and fills up again', () => {
  const full = run(driving(OPEN), { move: { x: 1, y: 0 } }, 2.5).game, fast = run(driving(OPEN), { move: { x: 1, y: 0 }, boost: true }, 2.5).game;
  assert.ok(fast.drive.speed > 1.3 * full.drive.speed && fast.drive.fuel < 0.3 && fast.drive.boosting);
  const empty = run(fast, { move: { x: 1, y: 0 }, boost: true }, 1).game;
  assert.ok(!empty.drive.boosting);
  assert.equal(run(empty, {}, rover.boost.refillSeconds + 1).game.drive.fuel, 1);
  assert.equal(run(driving(OPEN), { boost: true }, 1).game.drive.fuel, 1, 'standing still uses no boost');
});

test('driving: on foot nothing drives, and in a vehicle the walking rule keeps still', () => {
  const walker = { ...ready(), player: { ...OPEN, a: 0 } };
  assert.equal(driveVehicle(DATA, walker, { move: { x: 1, y: 0 }, dt: 0.1 }).game, walker);
  const driver = driving(OPEN);
  assert.equal(drivePlayer(DATA, driver, { move: { x: 1, y: 0 }, dt: 0.1 }).game, driver);
});

test('driving: it slides around every rock on the planet, also straight on, and never through one', () => {
  const big = ROCKS.slice(1);
  for (let k = 0; k < big.length; k += 7) for (const aside of [0, 20]) {
    const rock = big[k], from = moveFrame(DATA, frameAt(rock.at), -(rock.r + 120), aside), { x, y } = localSpot(DATA, from, rock.at), d = Math.hypot(x, y);
    let game = driving(from), closest = Infinity;
    for (let t = 0; t < 8; t += 0.05) {
      ({ game } = driveVehicle(DATA, game, { move: { x: x / d, y: y / d }, dt: 0.05 }));
      for (const r of ROCKS) if (Math.abs(r.at[0] - game.player.at[0]) < 0.3) closest = Math.min(closest, distanceBetween(DATA, game.player.at, r.at) - r.r - rover.radius);
    }
    assert.ok(closest > -1, `rock ${k}: ${closest.toFixed(1)} inside`);
    assert.ok(distanceBetween(DATA, from.at, game.player.at) > 2 * rock.r + 200, `stuck at rock ${k} (${rock.shape}), ${distanceBetween(DATA, from.at, game.player.at).toFixed()} from the start`);
  }
});

test('driving: every vehicle fits between all rocks', () => {
  let narrowest = Infinity;
  ROCKS.forEach((a, i) => { for (const b of ROCKS.slice(0, i)) narrowest = Math.min(narrowest, distanceBetween(DATA, a.at, b.at) - a.r - b.r); });
  for (const { name, radius } of Object.values(kinds)) assert.ok(2 * radius < narrowest - 4, `${name} is ${2 * radius} wide, and the narrowest gap is ${narrowest.toFixed()}`);
});

test('driving: every vehicle can drive from the base to every sell pad, and that sells the load', () => {
  for (let region = 0; region < DATA.rusty.regions.length; region++) {
    const pad = padSpot(DATA, region); if (!pad) continue;
    let game = driving(BASE_FRAME, ready({}, { pads: DATA.rusty.regions.map(({ pad }) => pad ? 1 : 0), slots: 0 })), seconds = 0;
    while (distanceBetween(DATA, game.player.at, pad.at) > DATA.cleaning.pads.radius * 0.5 && seconds < 90) {
      const { x, y } = localSpot(DATA, game.player, pad.at), d = Math.hypot(x, y), ease = Math.min(1, d / 200);
      ({ game } = driveVehicle(DATA, game, { move: { x: x / d * ease, y: y / d * ease }, dt: 0.05 })); seconds += 0.05;
    }
    assert.ok(seconds < 60, `${DATA.rusty.regions[region].name} took ${seconds.toFixed()} s`);
    game = { ...game, save: { ...game.save, slots: 4, cargo: 4 } };
    const events = []; for (const step of STEPS) { const did = step(DATA, game, { move: { x: 0, y: 0 }, sweep: null, dt: 0.05 }); ({ game } = did); events.push(...did.events); }
    assert.ok(events.some(e => e.type === 'squished' && e.region === region));
  }
});

test('driving: a closed region stops it, and it says so', () => {
  const game = driving(OPEN, ready({}, { scoop: 0 })), { events, game: after } = run(game, { move: { x: 1, y: 0 } }, 20);
  assert.ok(events.some(e => e.type === 'regionClosed'));
  assert.equal(regionAt(DATA, after.player.at), 0);
});

test('driving: small junk never stops a vehicle', () => {
  const i = JUNK.findIndex(j => j.region === 0), from = moveFrame(DATA, frameAt(JUNK[i].at), -150, 0);
  let game = driving(from, ready({}, { slots: 0 })); game = { ...game, save: { ...game.save, slots: carryLimit(DATA, game.save) } };
  for (let t = 0; t < 1.5; t += 0.05) for (const step of [driveVehicle, collectJunk]) ({ game } = step(DATA, game, { move: { x: 1, y: 0 }, dt: 0.05 }));
  assert.ok(localSpot(DATA, from, game.player.at).x > 400);
});

// ---- getting in and out ----

test('getting in: only from close by, and then the player is where the vehicle is', () => {
  const game = { ...ready(), player: { ...moveFrame(DATA, OPEN, 60, 0), a: 1 }, parked: { rover: { ...OPEN, a: 2 } } };
  const inside = enterVehicle(DATA, game, 'rover').game;
  assert.equal(inside.save.driving, 'rover'); assert.equal(inside.save.last, 'rover');
  assert.deepEqual(inside.player, { ...OPEN, a: 2 });
  const far = { ...game, player: { ...moveFrame(DATA, OPEN, DATA.vehicles.enterWithin + 5, 0), a: 0 } };
  assert.equal(enterVehicle(DATA, far, 'rover').game, far);
});

test('getting out: the player stands beside it on free ground, and it stays where it is', () => {
  const rock = ROCKS[5], spots = [OPEN, moveFrame(DATA, frameAt(rock.at), rock.r + rover.radius + 1, 0), BASE_FRAME];
  for (const spot of spots) {
    const out = exitVehicle(DATA, driving(spot)).game, away = distanceBetween(DATA, out.player.at, spot.at);
    assert.equal(out.save.driving, '');
    assert.ok(distanceBetween(DATA, out.parked.rover.at, spot.at) < 1e-6);
    assert.ok(away >= rover.radius && away < DATA.vehicles.enterWithin, `${away}`);
    assert.ok(ROCKS.every(r => distanceBetween(DATA, r.at, out.player.at) >= r.r + DATA.bots.player.bodyRadius - 1e-6));
  }
});

test('call: the last vehicle comes to the player from the other side of the planet, onto free ground', () => {
  const far = frameTowards(DATA, BASE_FRAME, { away: 120, bearing: 200 });
  for (const rock of ROCKS.filter((_, k) => k % 40 === 1)) {
    const at = moveFrame(DATA, frameAt(rock.at), rock.r + DATA.bots.player.bodyRadius + 1, 0), game = { ...ready(), player: { ...at, a: 0 }, parked: { rover: { ...far, a: 0 } } };
    const { events, game: after } = callVehicle(DATA, game), spot = after.parked.rover;
    assert.deepEqual(events.map(e => e.type), ['vehicleCame']);
    assert.ok(distanceBetween(DATA, spot.at, at.at) < DATA.vehicles.callFrom);
    assert.ok(ROCKS.every(r => distanceBetween(DATA, r.at, spot.at) >= r.r + rover.radius - 1e-6));
  }
  assert.equal(callVehicle(DATA, made()).events.length, 0, 'no vehicle yet');
});

test('reset: a vehicle inside something gets free ground and stands still', () => {
  const rock = ROCKS[9], stuck = { ...driving(frameAt(rock.at)), drive: { speed: 300, fuel: 0.5, boosting: true, aim: 0 } }, { game } = resetVehicle(DATA, stuck);
  assert.ok(distanceBetween(DATA, game.player.at, rock.at) >= rock.r + rover.radius - 1e-6);
  assert.equal(game.drive.speed, 0);
  assert.equal(game.save.driving, 'rover');
});

test('E: one thing at a time, the nearest', () => {
  const base = { ...ready(), player: { ...moveFrame(DATA, BASE_FRAME, 50, 0), a: 0 }, parked: { rover: { ...moveFrame(DATA, BASE_FRAME, 110, 0), a: 0 } } };
  assert.equal(nearestThing(DATA, base).kind, 'shop');
  assert.equal(nearestThing(DATA, { ...base, player: { ...moveFrame(DATA, BASE_FRAME, 80, 0), a: 0 } }).kind, 'vehicle');
  assert.equal(nearestThing(DATA, { ...base, player: { ...garagePlace(DATA), a: 0 } }).kind, 'garage');
  assert.equal(nearestThing(DATA, { ...base, player: { ...OPEN, a: 0 } }), null);
  assert.deepEqual(nearestThing(DATA, driving(BASE_FRAME)), { kind: 'exit', id: 'rover' });
  const pad = padSpot(DATA, 1), cleared = { ...clear(ready(), [patchesOf(1)[0]]).game, player: { ...pad, a: 0 }, parked: { rover: { ...OPEN, a: 0 } } };
  assert.deepEqual([nearestThing(DATA, cleared).kind, nearestThing(DATA, cleared).region], ['pad', 1]);
  assert.equal(nearestThing(DATA, { ...cleared, save: { ...cleared.save, cubes: 0 } }), null, 'not when it can\'t be built');
});

// ---- carrying, sweeping and the golem ----

test('cargo bed: more room while driving, and better with every level', () => {
  const foot = ready(), seat = driving(OPEN), better = driving(OPEN, ready({ cargo: 5 })), limit = game => carryLimit(DATA, game.save);
  assert.equal(limit(seat), Math.round(limit(foot) * (1 + rover.tracks.cargo.start)));
  assert.ok(limit(better) > limit(seat));
  const full = exitVehicle(DATA, { ...seat, save: { ...seat.save, slots: limit(seat), cargo: 1 } }).game;
  assert.equal(full.save.slots, limit(seat), 'getting out loses nothing');
  assert.equal(roomLeft(DATA, full.save), 0);
});

test('sweeping from the seat does not steer the vehicle', () => {
  const i = JUNK.findIndex(j => j.region === 0), game = driving(moveFrame(DATA, frameAt(JUNK[i].at), -100, 0));
  const swept = sweepJunk(DATA, game, { move: { x: 0, y: 0 }, sweep: { yaw: 0.3, free: false }, dt: 0.05 }).game;
  assert.equal(swept.player.a, 0); assert.equal(swept.drive.aim, 0.3);
  assert.ok(swept.junk.some((j, k) => j !== game.junk[k]), 'junk comes closer');
});

test('golem: hops on, rides along, and still grabs junk nearby', () => {
  const j = JUNK.find(one => one.region === 0), spot = moveFrame(DATA, frameAt(j.at), -130, 0), step = (game, move = { x: 0, y: 0 }) => runGolem(DATA, game, { move, dt: 0.05 });
  let game = driving(spot); game = { ...game, companion: { ...game.companion, ...moveFrame(DATA, spot, 100, 40) } };
  ({ game } = step(game)); assert.ok(game.companion.riding);
  const events = [];
  for (let t = 0; t < 3; t += 0.05) { const did = step(game); ({ game } = did); events.push(...did.events); assert.equal(game.companion.at, game.player.at); }
  assert.ok(events.some(e => e.type === 'golemCollected') && game.save.golemUnits > 0);
  const out = exitVehicle(DATA, game).game;
  assert.ok(!step(out).game.companion.riding);
});

test('golem: takes the load from the seat, gets off to sell it, and comes back', () => {
  let game = driving(OPEN, ready({}, { golem: 20 })); game = { ...game, companion: { ...game.companion, ...OPEN, riding: true }, save: { ...game.save, cargo: 10, slots: carryLimit(DATA, game.save) } };
  const given = handOver(DATA, game); assert.deepEqual(given.events.map(e => e.type), ['handedOver']);
  game = given.game;
  let off = false, sold = false;
  for (let t = 0; t < 120 && !(sold && game.companion.riding); t += 0.1) { const did = runGolem(DATA, game, { move: { x: 0, y: 0 }, dt: 0.1 }); ({ game } = did); off ||= !game.companion.riding; sold ||= did.events.some(e => e.type === 'golemDelivered'); }
  assert.ok(off && sold && game.companion.riding);
});

test('golem: driving onto a sell pad also sells what it holds', () => {
  const game = driving(BASE_FRAME, ready({}, { golemUnits: 1, golemCargo: 5 }));
  const { events, game: after } = runGolem(DATA, { ...game, companion: { ...game.companion, ...BASE_FRAME, riding: true } }, { move: { x: 0, y: 0 }, dt: 0.05 });
  assert.ok(events.some(e => e.type === 'golemDelivered') && after.companion.riding);
  assert.deepEqual([after.save.golemUnits, after.save.golemCargo], [0, 0]);
});

// ---- saves ----

test('vehicle save: everything comes back, parked or while driving', () => {
  const look = { paint: 'dusk', trim: 'coal', decal: 'star', ornament: 'cone' }, parked = { ...ready({ speed: 2, cargo: 3, power: 1, look }, { scoop: 40 }), parked: { rover: { ...OPEN, a: 0 } } };
  for (const game of [parked, { ...parked, player: { ...OPEN, a: 0 }, save: { ...parked.save, driving: 'rover', slots: 3 } }]) {
    const save = packSave(game); assert.ok(validSave(DATA, save, JUNK.length));
    const read = readImport(DATA, exportSave(save), JUNK.length); assert.equal(read.problem, undefined);
    const back = loadSave(DATA, NEW, read.save);
    assert.deepEqual(packSave(back), save);
    assert.ok(distanceBetween(DATA, back.parked.rover.at, OPEN.at) < 2);
    assert.equal(back.save.vehicles.rover.look.decal, 'star');
  }
});

test('vehicle save: a save from before vehicles loads with no vehicles, and damaged ones are refused or mended', () => {
  const { parts: _, vehicles: __, driving: ___, last: ____, ...old } = packSave(NEW), now = updateSave(DATA, old);
  assert.deepEqual([now.parts, now.vehicles, now.driving, now.last], [[], {}, '', '']);
  assert.ok(validSave(DATA, now, JUNK.length));
  assert.equal(readImport(DATA, JSON.stringify({ game: 'junk-golem', version: 8, save: old }), JUNK.length).problem, undefined);
  const good = packSave({ ...ready(), parked: { rover: { ...OPEN, a: 0 } } }), { rover: one } = good.vehicles;
  for (const bad of [{ parts: ['nonsense'] }, { parts: [ALL[0], ALL[0]] }, { driving: 'truck' }, { vehicles: { bike: one } }, { vehicles: { rover: { ...one, speed: 99 } } }, { vehicles: { rover: { ...one, look: { ...LOOK, paint: 'neon' } } } }, { vehicles: { rover: { ...one, px: 1 } } }, { vehicles: {}, driving: 'rover' }, { last: 'rover', vehicles: {} }]) {
    assert.ok(!validSave(DATA, { ...good, ...bad }, JUNK.length), JSON.stringify(bad).slice(0, 80));
    assert.ok(validSave(DATA, packSave(loadSave(DATA, NEW, { ...good, ...bad })), JUNK.length), 'mended: ' + JSON.stringify(bad).slice(0, 80));
  }
  assert.ok(hasProgress(DATA, { ...packSave(NEW), parts: [ALL[0]] }));
});

test('vehicle save: an old save that already cleaned a region finds the part waiting in the Garage', () => {
  const cleaned = clear(NEW, patchesOf(0)).game, { parts: _, vehicles: __, driving: ___, last: ____, ...old } = packSave(cleaned);
  assert.deepEqual(loadSave(DATA, NEW, old).save.parts, ALL.filter(id => parts[id].region === 0));
  assert.deepEqual(loadSave(DATA, NEW, packSave(NEW)).save.parts, []);
  // Also one from before junk had layers.
  const { piles, bitten, ...older } = old;
  assert.deepEqual(loadSave(DATA, NEW, { ...older, piles: [], bitten: [] }).save.parts, ALL.filter(id => parts[id].region === 0));
});

test('vehicle save: starting over takes the vehicles and parts away', () => {
  const { save, parked } = startOver(DATA, driving(OPEN));
  assert.deepEqual([save.parts, save.vehicles, save.driving, save.last, parked], [[], {}, '', '', {}]);
});

test('finds: what is in a region can be asked for, so samples can use the same rules later', () => {
  assert.deepEqual(findsIn(DATA, 1), ALL.filter(id => parts[id].region === 1));
  assert.ok(NEW.patches.every((patch, p) => NEW.piles[p].layers === fullPile(patch).layers));
  assert.ok(placeFrom && savedPlace);
});
