// Plays whole games of Rusty without a page, to measure how long progress takes.
// The rules are the real ones from src/logic/ and the numbers are the real ones
// from data/. Only the player is made up: it walks, collects, goes home and
// shops about like a person, a bit slower and less exactly than a perfect one.
// The same seed always plays the same run.
import fs from 'node:fs';
import { canCarry } from '../src/logic/belly.js';
import { canScoop } from '../src/logic/collecting.js';
import { STEPS, newGame } from '../src/logic/game.js';
import { handOver, handOverProblem } from '../src/logic/hauling.js';
import { bootSpeed, golemRoom, toolOf } from '../src/logic/ladder.js';
import { layoutJunk, layoutRocks } from '../src/logic/layout.js';
import { buildPad, nearestPad, padSpot, padToBuild } from '../src/logic/pads.js';
import { junkNear } from '../src/logic/patches.js';
import { distanceBetween, localSpot } from '../src/logic/planet.js';
import { collectInFront } from '../src/logic/reaching.js';
import { seededRandom } from '../src/logic/random.js';
import { cubesMissing } from '../src/logic/saving-up.js';
import { planetFraction, regionOpen } from '../src/logic/regions.js';
import { factoryPlayer } from './factory-player.js';
import { buildVehicle, buyTrack, missingParts, trackProblem } from '../src/logic/garage.js';
import { garagePlace } from '../src/logic/garage-place.js';
import { callVehicle, canCall, enterVehicle, exitVehicle } from '../src/logic/riding.js';
import { topSpeed, trackCost, vehicleKind } from '../src/logic/vehicle-ladder.js';
import { buyUpgrade, canBuy, saveUpFor, upgradeCost, upgradeLevel } from '../src/logic/upgrades.js';

export function readData() {
  const dir = new URL('../data/', import.meta.url);
  return Object.fromEntries(fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => [f.slice(0, -5), JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8'))]));
}

/* The kinds of player.
     machines: buys golem upgrades and windmills. "By hand" means without them, with only the golem everyone starts with.
     factory: builds extractors, belts, compactors and windmills once it can (see factory-player.js)
     sweeps: false taps for one piece at a time, pads: false never builds a sell pad, hauls: false never hands the load to the golem
     drives: false never builds a vehicle. Everyone else builds each one as soon as its parts are found and there are enough cubes, and then goes everywhere in it
     walks: the share of full speed, pauses: how many times as long it stops, when not as in PERSON
     shops: 'plan' likes tools best and saves up for a new one when it is close, 'cheapest' always buys the cheapest thing. Or a function that gets the game and returns an upgrade or null */
export const PLAYERS = {
  hand: { name: 'By hand, brisk', machines: false, shops: 'plan' },
  relaxed: { name: 'By hand, in no hurry', machines: false, shops: 'plan', walks: 0.8, pauses: 2 },
  careless: { name: 'By hand, careless shopper', machines: false, shops: 'cheapest' },
  machines: { name: 'With golem upgrades and windmills', machines: true, shops: 'plan' },
  automation: { name: 'With automation: a sensible factory at the piles', machines: true, factory: true, shops: 'plan' },
};
const MACHINES = ['golem', 'wind'];

/* How a person differs from a perfect player, in seconds and shares. */
const PERSON = { dt: 0.1, walks: 0.93, looksAround: [0.3, 1.2], looksEvery: 6, atThePad: [0.4, 1.2], shopping: [0.8, 2], picksAnother: 0.25, getsIn: [0.8, 1.6], builds: [4, 8] };
/* Seconds of play that count as "just before" and "just after" moving to a new region. */
export const MOVING = { before: 600, after: 600 };

/** What is on a new Rusty. Kept, because every run starts with the same. */
const layouts = new WeakMap();
function startingPlanet(data) {
  if (!layouts.has(data)) {
    const random = seededRandom(data.rusty.layout.seed);
    layouts.set(data, { junk: layoutJunk(data, random), rocks: layoutRocks(data, random) });
  }
  return layouts.get(data);
}

/** Plays one game to the end. Returns what happened and when, in seconds. stopAfter: give up after this many seconds.
    run.spent: seconds spent walking home with a load, walking to junk, picking it up, and standing still.
    run.worked: for each region, the seconds spent there and the cubes' worth of junk picked up. run.minutes: what was picked up so far, every 10 seconds. */
export function playRun(data, { seed = 1, player = PLAYERS.hand, stopAfter = 20 * 3600, until = () => false } = {}) {
  const random = seededRandom(seed), between = ([low, high]) => (low + random() * (high - low)) * (player.pauses ?? 1), walks = player.walks ?? PERSON.walks;
  const { junk, rocks } = startingPlanet(data);
  let game = newGame(data, junk, rocks);
  const run = {
    bought: [], parts: [], vehicles: [], regions: [], patches: 0, milestones: 0, pads: [], trips: 0, hauls: 0, bites: 0, pieces: 0, mostCubes: 0, seconds: 0, finished: false, stuck: false,
    spent: { home: 0, walking: 0, sweeping: 0, standing: 0 }, sweepBites: 0, first: {}, arrived: [], marks: [], worked: data.rusty.regions.map(() => ({ seconds: 0, worth: 0, bites: 0, sweeping: 0 })),
    factory: { from: null, outposts: 0, pieces: 0, cubes: 0 },
  };
  let collectWait = 0, doing = 'standing', working = 0, looked = 0;

  /** aim: the way to what it wants to pick up, or null. */
  function step(move, aim) {
    const sweeps = player.sweeps ?? true, collect = aim !== null, input = { move, dt: PERSON.dt, sweep: sweeps && collect ? { yaw: aim, free: false } : null }, before = game.gathered, bites = run.bites;
    const show = result => {
      game = result.game;
      for (const e of result.events) {
        if (e.type === 'regionCleaned') run.regions.push({ region: e.region, at: game.time });
        if (e.type === 'milestone') run.milestones++;
        if (e.type === 'patchCleared') run.patches++;
        if (e.type === 'partFound') run.parts.push({ part: e.part, at: game.time });
        if (e.type === 'extracted') run.factory.pieces++;
        if (e.type === 'compacted') run.factory.cubes += e.cubes;
        if (e.type === 'collected') { run.bites++; if (e.gone) run.pieces++; }
      }
    };
    collectWait -= PERSON.dt;
    if (collect && !sweeps && collectWait <= 0) { show(collectInFront(data, game, game.player.a)); collectWait = data.view3d.collectEverySeconds; }
    for (const rule of STEPS) show(rule(data, game, input));
    const now = doing === 'sweeping' && run.bites === bites && !junkNear(data, game, game.player.at, 1.3 * toolOf(data, game.save).range).length ? 'walking' : doing, here = run.worked[working];
    run.spent[now] += PERSON.dt;
    if (now === 'sweeping') { run.sweepBites += run.bites - bites; here.sweeping += PERSON.dt; }
    here.seconds += PERSON.dt; here.worth += game.gathered - before; here.bites += run.bites - bites;
    run.mostCubes = Math.max(run.mostCubes, game.save.cubes);
    if (!(run.marks.at(-1)?.at > game.time - 10)) run.marks.push({ at: game.time, worth: game.gathered, region: working });
  }
  const as = (what, act) => { const was = doing; doing = what; const result = act(); doing = was; return result; };
  const wait = seconds => as('standing', () => { for (let t = 0; t < seconds; t += PERSON.dt) step({ x: 0, y: 0 }, null); });
  const gap = to => distanceBetween(data, game.player.at, to.at);
  const towards = to => { const { x, y } = localSpot(data, game.player, to.at), d = Math.hypot(x, y) || 1; return { x: x / d * walks, y: y / d * walks }; };
  const speed = () => game.save.driving ? Math.max(200, topSpeed(data, game.save, game.save.driving)) : bootSpeed(data, game.save);

  /** Walks there, collecting on the way if asked. Goes around a little when something is in the way. */
  function walkTo(to, near, collect, enough = () => false) {
    let best = gap(to), since = 0;
    while (gap(to) > near && !enough()) {
      let move = towards(to);
      if (since > 0.5) { const side = (Math.floor(since * 1.5) % 2 ? 1 : -1) * 1.3, c = Math.cos(side), s = Math.sin(side); move = { x: move.x * c - move.y * s, y: move.x * s + move.y * c }; }
      // A vehicle rolls on, so the player lets go a little earlier.
      if (game.save.driving && gap(to) < 160) move = { x: move.x * Math.max(0.3, gap(to) / 160), y: move.y * Math.max(0.3, gap(to) / 160) };
      if (gap(to) < speed() * PERSON.dt) move = { x: move.x * gap(to) / (speed() * PERSON.dt), y: move.y * gap(to) / (speed() * PERSON.dt) };
      const { x, y } = towards(to);
      step(move, collect ? Math.atan2(y, x) : null);
      if (gap(to) < best - 1) { best = gap(to); since = 0; } else since += PERSON.dt;
      if (since > 6) return false;
    }
    return true;
  }
  const wanted = j => j.alive && regionOpen(data, game.save, j.region) && canScoop(data, game.save, j.type);
  const full = () => !canCarry(data, game.save);

  /** What to buy next, or null to keep saving. */
  function choose() {
    if (typeof player.shops === 'function') return player.shops(game);
    const cost = id => upgradeCost(data, game.save, id), { levelsEach } = data.tools;
    const canHave = Object.keys(data.upgrades).filter(id => id !== 'steps' && (player.machines || !MACHINES.includes(id)) && canBuy(data, game.save, id) && !saveUpFor(data, game, id));
    if (player.shops === 'cheapest') return canHave.sort((a, b) => cost(a) - cost(b))[0] ?? null;
    const feels = id => cost(id) * (id === 'scoop' ? 0.6 : id === 'magnet' ? 3 : 1), best = canHave.sort((a, b) => feels(a) - feels(b))[0] ?? null;
    // Close to a new tool, it saves up, except for small things.
    const newTool = (game.save.scoop + 1) % levelsEach === 0 && cost('scoop');
    if (newTool && best !== 'scoop' && game.save.cubes > newTool * 0.4 && best && cost(best) > newTool * 0.1) return canHave.includes('scoop') ? 'scoop' : null;
    return best;
  }
  /** The next level of a vehicle that is cheapest now: {id, track, cost}, or null. */
  function betterVehicle() {
    const levels = Object.keys(game.save.vehicles).flatMap(id => Object.keys(vehicleKind(data, id).tracks).filter(track => !trackProblem(data, game, id, track)).map(track => ({ id, track, cost: trackCost(data, game.save, id, track) })));
    return levels.sort((a, b) => a.cost - b.cost)[0] ?? null;
  }
  function shop() {
    for (let id = choose(), level = betterVehicle(); id || level; id = choose(), level = betterVehicle()) {
      // Vehicle upgrades are for when they are cheap beside everything else. Saving up for a new tool comes first.
      const newTool = (game.save.scoop + 1) % data.tools.levelsEach === 0 && upgradeCost(data, game.save, 'scoop');
      if (level && (id ? level.cost < upgradeCost(data, game.save, id) : !newTool || level.cost < newTool * 0.1)) {
        wait(between(PERSON.shopping));
        game = buyTrack(data, game, level.id, level.track) ?? game;
        run.bought.push({ id: `${level.id} ${level.track}`, level: game.save.vehicles[level.id][level.track], paid: level.cost, at: game.time });
        continue;
      }
      if (!id) return;
      const paid = upgradeCost(data, game.save, id);
      wait(between(PERSON.shopping));
      game = buyUpgrade(data, game, id) ?? game;
      run.bought.push({ id, level: upgradeLevel(game.save, id), paid, at: game.time });
    }
  }
  function toPad() {
    run.trips++;
    const pad = nearestPad(data, game.save, game.player.at), there = as('home', () => walkTo(pad, pad.radius * 0.8, false));
    // The straight way can touch a closed region, and then it goes by the base.
    if (!there) as('home', () => walkTo({ at: [0, 1, 0] }, data.rusty.base.squishRadius * 0.8, false));
    wait(between(PERSON.atThePad));
    shop();
  }
  /** The load goes to the golem when it can take a good part of it, or else to the nearest pad. */
  function unload() {
    if ((player.hauls ?? true) && golemRoom(data, game.save) >= game.save.slots / 4) {
      for (let t = 0; t < 2 && handOverProblem(data, game) === 'far'; t += PERSON.dt) wait(PERSON.dt);
      const given = handOver(data, game);
      if (given.events.length) { game = given.game; run.hauls++; wait(0.4); shop(); return; } // the buy button works anywhere
    }
    toPad();
  }
  /** A new region's own pad, as soon as it can be built. */
  function padWork() {
    const region = player.pads === false ? null : padToBuild(data, game);
    if (region === null || region !== working || game.save.cubes < data.rusty.regions[region].pad.cost) return;
    as('walking', () => walkTo(padSpot(data, region), 80, false));
    const built = buildPad(data, game, region);
    if (built) { game = built; run.pads.push({ region, at: game.time, paid: data.rusty.regions[region].pad.cost }); }
  }

  /** Builds a vehicle as soon as it can, and gets in. */
  function vehicleWork() {
    if (player.drives === false) return;
    for (const id of Object.keys(data.vehicles.kinds)) {
      if (game.save.vehicles[id] || missingParts(data, game.save, id).length || game.save.cubes < vehicleKind(data, id).cost) continue;
      if (game.save.driving) game = exitVehicle(data, game).game;
      as('walking', () => walkTo(garagePlace(data), 40, false) || (walkTo({ at: [0, 1, 0] }, 60, false), walkTo(garagePlace(data), 40, false)));
      wait(between(PERSON.builds));
      const built = buildVehicle(data, game, id);
      if (built) { game = built; run.vehicles.push({ vehicle: id, at: game.time, paid: vehicleKind(data, id).cost }); }
    }
    if (!game.save.driving && game.save.last) {
      if (canCall(data, game)) game = callVehicle(data, game).game;
      as('walking', () => walkTo(game.parked[game.save.last], 60, false)); wait(between(PERSON.getsIn));
      game = enterVehicle(data, game, game.save.last).game;
    }
  }

  const factory = player.factory && factoryPlayer(data, {
    run, wait, between, distance: gap, get: () => game, set: next => { game = next; },
    walk: (to, near) => as('walking', () => walkTo(to, near, false) || (walkTo({ at: [0, 1, 0] }, data.rusty.base.squishRadius * 0.8, false), walkTo(to, near, false))),
  });

  while (game.time < stopAfter && !until(run, game)) {
    if (factory?.()) continue;
    padWork();
    vehicleWork();
    if (!game.regionLeft.some(Boolean) && !(game.save.slots > 0) && !game.save.golemUnits) { run.finished = true; break; }

    let target = null, best = Infinity;
    const left = factory ? factory.leaves() : () => false; // what the extractors can do
    game.junk.forEach((j, i) => {
      if (!wanted(j)) return;
      // Mostly the nearest, but people don't measure. They finish a region before they go on.
      const pull = gap(j) * (1 + random() * PERSON.picksAnother) + (j.region === working ? 0 : 4000) + (left(j) ? 20000 : 0);
      if (pull < best) { best = pull; target = i; }
    });
    if (target === null) {
      const before = run.bought.length;
      if (game.save.slots > 0 || game.companion.riding && game.save.golemUnits) { toPad(); continue; }
      shop();
      if (run.bought.length > before) continue;
      // Nothing to collect and nothing to buy. Machines may still be earning, and the golem may be on its way.
      if (factory?.works() || game.save.wind || game.save.golemUnits || game.companion.target !== null) { wait(5); continue; }
      run.stuck = true; break;
    }

    if (game.junk[target].region !== working || !run.arrived.length) { working = game.junk[target].region; if (!run.arrived.some(one => one.region === working)) run.arrived.push({ region: working, at: game.time }); }
    const shares = left(game.junk[target]); // nothing else to do, so it helps the extractors
    as(gap(game.junk[target]) > 400 ? 'walking' : 'sweeping', () => walkTo(game.junk[target], 300, true, full));
    // Sweeps up what is close, until the Backpack is full.
    as('sweeping', () => {
      let next = null, since = 0, stubborn = null; // stubborn: a piece that doesn't come, so the player walks up to it
      while (!full() && game.time < stopAfter) {
        if (next === null || !game.junk[next].alive || since > 1.5) {
          stubborn = since > 1.5 ? next : null; next = null; since = 0; let nearest = Infinity;
          for (const i of junkNear(data, game, game.player.at, 420)) { const j = game.junk[i]; if (wanted(j) && (shares || !left(j)) && gap(j) - j.r < nearest) { nearest = gap(j) - j.r; next = i; } }
          if (next === null) return;
          if (++looked % PERSON.looksEvery === 0) wait(between(PERSON.looksAround));
        }
        const to = game.junk[next], { range } = toolOf(data, game.save), way = towards(to), close = next !== stubborn && gap(to) - to.r < range * 0.45;
        since += PERSON.dt;
        step(close ? { x: 0, y: 0 } : way, Math.atan2(way.y, way.x));
      }
    });
    if (full()) unload();
  }
  run.seconds = game.time;
  run.cleaned = planetFraction(game);
  run.cubes = game.save.cubes;
  run.save = game.save;
  delete run.save.look;
  return run;
}

/** What junk picked up between two times was worth, in cubes a minute. */
export function incomeBetween(run, from, to) {
  const at = time => run.marks.reduce((a, b) => Math.abs(b.at - time) < Math.abs(a.at - time) ? b : a);
  const a = at(from), b = at(to);
  return b.at > a.at ? (b.worth - a.worth) * 60 / (b.at - a.at) : 0;
}
/** Cubes a minute just before and just after each move to a new region: [{region, before, after}]. The walk there counts as after. */
export const incomeAtMoves = run => run.arrived.slice(1).map(({ at, region }, i) => ({ region, before: incomeBetween(run, Math.max(run.arrived[i].at, at - MOVING.before), at), after: incomeBetween(run, at, at + MOVING.after) }));
/** Cubes a minute over the whole time in each region. */
export const incomeByRegion = run => run.worked.map(({ seconds, worth }) => seconds ? worth * 60 / seconds : 0);

/** When something good happened: an upgrade, a sell pad, a part, a vehicle or a clean region. In seconds, in order. */
export const rewards = run => [...run.bought, ...run.pads, ...run.parts, ...run.vehicles, ...run.regions].map(r => r.at).sort((a, b) => a - b);

/** The longest time between two rewards that started from `from` up to `to` seconds. */
export function longestWait(run, from, to) {
  const times = [0, ...rewards(run)];
  return Math.max(0, ...times.slice(1).map((t, i) => times[i] >= from && times[i] < to ? t - times[i] : 0));
}
