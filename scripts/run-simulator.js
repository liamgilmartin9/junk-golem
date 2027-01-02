// Plays whole games of Rusty without a page, to measure how long progress takes.
// The rules are the real ones from src/logic/ and the numbers are the real ones
// from data/. Only the player is made up: it walks, collects, goes home and
// shops about like a person, a bit slower and less exactly than a perfect one.
// The same seed always plays the same run.
import fs from 'node:fs';
import { collectInFront } from '../src/logic/reaching.js';
import { canCarry } from '../src/logic/belly.js';
import { canScoop } from '../src/logic/collecting.js';
import { STEPS, newGame } from '../src/logic/game.js';
import { layoutJunk, layoutRocks } from '../src/logic/layout.js';
import { BASE_FRAME, distanceBetween, localSpot } from '../src/logic/planet.js';
import { seededRandom } from '../src/logic/random.js';
import { nextUnlock } from '../src/logic/saving-up.js';
import { regionOpen } from '../src/logic/regions.js';
import { factoryPlayer } from './factory-player.js';
import { buyUpgrade, canBuy, saveUpFor, upgradeCost, upgradeLevel } from '../src/logic/upgrades.js';


export function readData() {
  const dir = new URL('../data/', import.meta.url);
  return Object.fromEntries(fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => [f.slice(0, -5), JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8'))]));
}

/* The kinds of player.
     machines: buys golem upgrades and windmills. "By hand" means without them, with only the golem everyone starts with.
     factory: builds extractors, belts, compactors and windmills once it can (see factory-player.js)
     sweeps: false picks up one piece at a time, as before sweeping was there
     walks: the share of full speed, pauses: how many times as long it stops, when not as in PERSON
     shops: 'plan' puts the Scoop first and saves up for it when it is close, 'cheapest' always buys the cheapest thing. Or a function that gets the game and returns an upgrade or null */
export const PLAYERS = {
  hand: { name: 'By hand only', machines: false, shops: 'plan' },
  relaxed: { name: 'By hand, in no hurry', machines: false, shops: 'plan', walks: 0.8, pauses: 2 },
  careless: { name: 'By hand, careless shopper', machines: false, shops: 'cheapest' },
  machines: { name: "With golem upgrades and windmills", machines: true, shops: 'plan' },
  automation: { name: 'With automation: a sensible factory at the piles', machines: true, factory: true, shops: 'plan' },
};
const MACHINES = ['golemTier', 'golemCarry', 'golemSpeed', 'wind'];

/* How a person differs from a perfect player, in seconds and shares. */
const PERSON = { dt: 0.1, walks: 0.93, looksAround: [0.3, 1.2], atThePad: [0.6, 1.8], shopping: [5, 12], picksAnother: 0.25 };

/** What is on a new Rusty. Kept, because every run starts with the same. */
const layouts = new WeakMap();
function startingPlanet(data) {
  if (!layouts.has(data)) {
    const random = seededRandom(data.rusty.layout.seed);
    layouts.set(data, { junk: layoutJunk(data, random), rocks: layoutRocks(data, random) });
  }
  return layouts.get(data);
}

/** Plays one game to the end. Returns what happened and when, in seconds. stopAfter: give up after this many seconds. */
export function playRun(data, { seed = 1, player = PLAYERS.hand, stopAfter = 20 * 3600, until = () => false } = {}) {
  const random = seededRandom(seed), between = ([low, high]) => (low + random() * (high - low)) * (player.pauses ?? 1), walks = player.walks ?? PERSON.walks;
  const { junk, rocks } = startingPlanet(data);
  let game = newGame(data, junk, rocks);
  const total = game.junk.length, { squishRadius } = data.rusty.base, base = BASE_FRAME;
  const run = { bought: [], regions: [], trips: 0, loads: [], collected: 0, seconds: 0, finished: false, stuck: false, factory: { from: null, outposts: 0, pieces: 0, cubes: 0 } };
  let collectWait = 0, inBelly = 0;

  /** aim: the way to what it wants to pick up, or null. */
  function step(move, aim) {
    const sweeps = player.sweeps ?? true, collect = aim !== null, input = { move, dt: PERSON.dt, sweep: sweeps && collect ? { yaw: aim, free: false } : null };
    const show = result => {
      game = result.game;
      for (const e of result.events) {
        if (e.type === 'regionCleaned') run.regions.push({ region: e.region, at: game.time });
        if (e.type === 'extracted') run.factory.pieces++;
        if (e.type === 'compacted') run.factory.cubes += e.cubes;
        if (e.type === 'collected') { run.collected++; inBelly++; }
        if (e.type === 'squished') { run.trips++; run.loads.push({ at: game.time, pieces: inBelly }); inBelly = 0; }
      }
    };
    collectWait -= PERSON.dt;
    if (collect && !sweeps && collectWait <= 0) { show(collectInFront(data, game, game.player.a)); collectWait = data.view3d.collectEverySeconds; }
    for (const rule of STEPS) show(rule(data, game, input));
  }
  const wait = seconds => { for (let t = 0; t < seconds; t += PERSON.dt) step({ x: 0, y: 0 }, null); };
  const gap = to => distanceBetween(data, game.player.at, to.at);
  const towards = to => { const { x, y } = localSpot(data, game.player, to.at), d = Math.hypot(x, y) || 1; return { x: x / d * walks, y: y / d * walks }; };
  const speed = () => data.upgrades.wheels.speed[game.save.wheels];

  /** Walks there, collecting on the way if asked. Goes around a little when something is in the way. */
  function walkTo(to, near, collect, enough = () => false) {
    let best = gap(to), since = 0;
    while (gap(to) > near && !enough()) {
      let move = towards(to);
      if (since > 0.5) { const side = (Math.floor(since * 1.5) % 2 ? 1 : -1) * 1.3, c = Math.cos(side), s = Math.sin(side); move = { x: move.x * c - move.y * s, y: move.x * s + move.y * c }; }
      if (gap(to) < speed() * PERSON.dt) move = { x: move.x * gap(to) / (speed() * PERSON.dt), y: move.y * gap(to) / (speed() * PERSON.dt) };
      const { x, y } = towards(to);
      step(move, collect ? Math.atan2(y, x) : null);
      if (gap(to) < best - 1) { best = gap(to); since = 0; } else since += PERSON.dt;
      if (since > 6) return false;
    }
    return true;
  }
  const wanted = j => j.alive && regionOpen(data, game.save, j.region) && canScoop(data, game.save, j.type) && canCarry(data, game.save, j.type);

  /** What to buy next, or null to keep saving. */
  function choose() {
    if (typeof player.shops === 'function') return player.shops(game);
    const cost = id => upgradeCost(data, game.save, id);
    const canHave = Object.keys(data.upgrades).filter(id => (player.machines || !MACHINES.includes(id)) && canBuy(data, game.save, id) && !saveUpFor(data, game, id));
    const cheapest = canHave.sort((a, b) => cost(a) - cost(b))[0] ?? null;
    if (player.shops === 'cheapest') return cheapest;
    const unlock = nextUnlock(data, game.save, game.junk), opens = unlock.ids.find(id => canHave.includes(id));
    if (opens) return opens;
    // Close to opening new junk, it saves up, except for small things.
    return cheapest && (!unlock.cost || game.save.cubes < unlock.cost * .6 || cost(cheapest) < unlock.cost * .15) ? cheapest : null;
  }
  function shop() {
    for (let id = choose(); id; id = choose()) {
      const paid = upgradeCost(data, game.save, id);
      wait(between(PERSON.shopping));
      game = buyUpgrade(data, game, id) ?? game;
      run.bought.push({ id, level: upgradeLevel(game.save, id), paid, at: game.time });
    }
  }

  const factory = player.factory && factoryPlayer(data, {
    run, wait, between, distance: gap, get: () => game, set: next => { game = next; },
    // The straight way can touch a closed region, and then it goes by the base.
    walk: (to, near) => walkTo(to, near, false) || (walkTo(base, squishRadius * .8, false), walkTo(to, near, false)),
  });

  while (game.time < stopAfter && !until(run, game)) {
    // Junk that is gone is left out, so long runs stay fast. The golem then finds its junk under a new number.
    const keep = new Map(); let kept = 0;
    game.junk.forEach((j, i) => { if (j.alive) keep.set(i, kept++); });
    game = { ...game, junk: game.junk.filter(j => j.alive), companion: { ...game.companion, target: keep.get(game.companion.target) ?? null }, line: game.line.map(one => ({ ...one, target: keep.get(one.target) ?? null })) };
    if (factory?.()) continue;
    if (!game.junk.length && !(game.save.cargo > 0) && !game.save.golemPieces) { run.finished = true; break; }

    let target = null, best = Infinity;
    const left = factory ? factory.leaves() : () => false; // what the extractors can do
    for (const j of game.junk) {
      if (!wanted(j) || left(j)) continue;
      // Mostly the nearest, but people don't measure. Bigger junk is more tempting.
      const pull = gap(j) * (1 + random() * PERSON.picksAnother) * (1 - .05 * data.junk.types[j.type].tier);
      if (pull < best) { best = pull; target = j; }
    }
    if (!target) {
      const before = run.bought.length;
      shop();
      if (run.bought.length > before) continue;
      // A full Backpack after building far away.
      if (factory && game.save.cargo > 0 && walkTo(base, squishRadius * .8, false)) { wait(between(PERSON.atThePad)); continue; }
      // Nothing to collect and nothing to buy. Machines may still be earning.
      if (factory?.works() || game.save.wind || game.save.golemPieces || game.companion.target !== null) { wait(5); continue; }
      run.stuck = true; break;
    }

    // Regions bulge outwards from the base, so the straight way there stays in open ones.
    const reach = target.r + data.view3d.aimReach * .6, full = () => !game.junk.some(wanted);
    walkTo(target, reach, true, full);
    // Fills the Belly with what is close, then goes home.
    for (let tries = 0; tries < 400; tries++) {
      let next = null, nearest = speed() * 2.2;
      for (const j of game.junk) { if (wanted(j) && gap(j) - j.r < nearest) { nearest = gap(j) - j.r; next = j; } }
      if (!next) break;
      const at = game.junk.indexOf(next), had = run.collected;
      wait(between(PERSON.looksAround) * (run.collected % 3 ? .15 : 1));
      if (!walkTo(next, next.r + data.view3d.aimReach * .6, true, () => run.collected > had) && run.collected === had) break;
      for (let t = 0; t < 1.5 && game.junk[at].alive; t += PERSON.dt) { const way = towards(next); step(way, Math.atan2(way.y, way.x)); }
      if (game.time > stopAfter) break;
    }
    walkTo(base, squishRadius * .8, false);
    wait(between(PERSON.atThePad));
    shop();
  }
  run.seconds = game.time;
  run.cleaned = total - game.junk.filter(j => j.alive).length;
  run.total = total;
  run.cubes = game.save.cubes;
  run.save = game.save;
  return run;
}

/** When something good happened: an upgrade or a clean region. In seconds, in order. */
export const rewards = run => [...run.bought, ...run.regions].map(r => r.at).sort((a, b) => a - b);

/** The longest time between two rewards that started from `from` up to `to` seconds. */
export function longestWait(run, from, to) {
  const times = [0, ...rewards(run)];
  return Math.max(0, ...times.slice(1).map((t, i) => times[i] >= from && times[i] < to ? t - times[i] : 0));
}
