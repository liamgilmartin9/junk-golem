// Plays whole games of Rusty without a page, to measure how long progress takes.
// The rules are the real ones from src/logic/ and the numbers are the real ones
// from data/. Only the player is made up: it walks, collects, goes home and
// shops about like a person, a bit slower and less exactly than a perfect one.
// The same seed always plays the same run.
import fs from 'node:fs';
import { collectInFront } from '../src/logic/reaching.js';
import { fitsInBelly } from '../src/logic/belly.js';
import { canScoop } from '../src/logic/collecting.js';
import { STEPS, newGame } from '../src/logic/game.js';
import { layoutJunk } from '../src/logic/layout.js';
import { seededRandom } from '../src/logic/random.js';
import { nextUnlock } from '../src/logic/saving-up.js';
import { buyUpgrade, canBuy, saveUpFor, upgradeCost, upgradeLevel } from '../src/logic/upgrades.js';
import { zonesWide } from '../src/logic/zones.js';

export function readData() {
  const dir = new URL('../data/', import.meta.url);
  return Object.fromEntries(fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => [f.slice(0, -5), JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8'))]));
}

/* The kinds of player.
     machines: buys helper bots and windmills. "By hand" means without them.
     walks: the share of full speed, pauses: how many times as long it stops, when not as in PERSON
     shops: 'plan' puts the Scoop first and saves up for it when it is close, 'cheapest' always buys the cheapest thing. Or a function that gets the game and returns an upgrade or null */
export const PLAYERS = {
  hand: { name: 'By hand only', machines: false, shops: 'plan' },
  relaxed: { name: 'By hand, in no hurry', machines: false, shops: 'plan', walks: 0.8, pauses: 2 },
  careless: { name: 'By hand, careless shopper', machines: false, shops: 'cheapest' },
  machines: { name: "With today's helpers and windmills", machines: true, shops: 'plan' },
};
const MACHINES = ['helper', 'wind'];

/* How a person differs from a perfect player, in seconds and shares. */
const PERSON = { dt: 0.1, walks: 0.93, looksAround: [0.3, 1.2], atThePad: [0.6, 1.8], shopping: [5, 12], picksAnother: 0.25 };

const CELL = 20;
/** Steps to walk from the base to every spot on the map, around junk, going only where the golem fits. */
function mapFromBase(data, junk, radius) {
  const wide = Math.ceil(zonesWide(data) / CELL), high = Math.ceil(data.rusty.height / CELL);
  const blocked = new Uint8Array(wide * high), far = new Float64Array(wide * high).fill(Infinity), from = new Int32Array(wide * high).fill(-1);
  for (const j of junk) {
    const r = j.r + radius;
    for (let cy = Math.max(0, Math.floor((j.y - r) / CELL)); cy <= Math.min(high - 1, (j.y + r) / CELL); cy++) {
      for (let cx = Math.max(0, Math.floor((j.x - r) / CELL)); cx <= Math.min(wide - 1, (j.x + r) / CELL); cx++) {
        if (Math.hypot((cx + .5) * CELL - j.x, (cy + .5) * CELL - j.y) < r) blocked[cy * wide + cx] = 1;
      }
    }
  }
  const { base } = data.rusty, start = Math.floor(base.y / CELL) * wide + Math.floor(base.x / CELL);
  far[start] = 0;
  // Nearest first, in rings one cell wide.
  const rings = [[start]];
  for (let k = 0; k < rings.length; k++) {
    for (const c of rings[k] ?? []) {
      if (Math.floor(far[c]) !== k) continue;
      const cx = c % wide, cy = (c - cx) / wide;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx, ny = cy + dy;
        if (!dx && !dy || nx < 0 || ny < 0 || nx >= wide || ny >= high) continue;
        const n = ny * wide + nx, d = far[c] + (dx && dy ? 1.4143 : 1);
        if (blocked[n] || d >= far[n] - 1e-9) continue;
        far[n] = d; from[n] = c; (rings[Math.floor(d)] ??= []).push(n);
      }
    }
  }
  const cellAt = (x, y) => Math.max(0, Math.min(high - 1, Math.floor(y / CELL))) * wide + Math.max(0, Math.min(wide - 1, Math.floor(x / CELL)));
  /** The open cell to stand in next to this place, or -1 when there is no way there yet. */
  const nearestOpen = (x, y, reach) => {
    let best = -1, bestFar = Infinity;
    const cells = Math.ceil(reach / CELL), cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
    for (let ny = Math.max(0, cy - cells); ny <= Math.min(high - 1, cy + cells); ny++) for (let nx = Math.max(0, cx - cells); nx <= Math.min(wide - 1, cx + cells); nx++) {
      const c = ny * wide + nx;
      if (far[c] < bestFar && Math.hypot((nx + .5) * CELL - x, (ny + .5) * CELL - y) <= reach) { best = c; bestFar = far[c]; }
    }
    return best;
  };
  const spot = c => ({ x: (c % wide + .5) * CELL, y: (Math.floor(c / wide) + .5) * CELL });
  const wayTo = c => { const way = []; for (; c >= 0 && c !== start; c = from[c]) way.push(spot(c)); return way.reverse(); };
  return { far, cellAt, nearestOpen, wayTo };
}

/** The junk on a new Rusty. Kept, because every run starts with the same. */
const layouts = new WeakMap();
function startingJunk(data) {
  if (!layouts.has(data)) layouts.set(data, layoutJunk(data, seededRandom(data.rusty.layout.seed)));
  return layouts.get(data);
}

/** Plays one game to the end. Returns what happened and when, in seconds. stopAfter: give up after this many seconds. */
export function playRun(data, { seed = 1, player = PLAYERS.hand, stopAfter = 20 * 3600, until = () => false } = {}) {
  const random = seededRandom(seed), between = ([low, high]) => (low + random() * (high - low)) * (player.pauses ?? 1), walks = player.walks ?? PERSON.walks;
  let game = newGame(data, startingJunk(data));
  const total = game.junk.length, { base } = data.rusty, { bodyRadius } = data.bots.golem;
  const run = { bought: [], zones: [], trips: 0, loads: [], collected: 0, seconds: 0, finished: false, stuck: false };
  let collectWait = 0, inBelly = 0, trail = []; // trail: where the golem walked since it left the base

  function step(move, collect) {
    const input = { move, dt: PERSON.dt };
    const show = result => {
      game = result.game;
      for (const e of result.events) {
        if (e.type === 'zoneCleaned') run.zones.push({ zone: e.zone, at: game.time });
        if (e.type === 'collected') { run.collected++; inBelly++; }
        if (e.type === 'squished') { run.trips++; run.loads.push({ at: game.time, pieces: inBelly }); inBelly = 0; }
      }
    };
    collectWait -= PERSON.dt;
    if (collect && collectWait <= 0) { show(collectInFront(data, game, game.golem.a)); collectWait = data.view3d.collectEverySeconds; }
    for (const rule of STEPS) show(rule(data, game, input));
    const last = trail.at(-1);
    if (!last || gap(last) > 12) trail.push({ x: game.golem.x, y: game.golem.y });
  }
  const wait = seconds => { for (let t = 0; t < seconds; t += PERSON.dt) step({ x: 0, y: 0 }, false); };
  const gap = to => Math.hypot(to.x - game.golem.x, to.y - game.golem.y);
  const towards = to => { const d = gap(to) || 1; return { x: (to.x - game.golem.x) / d * walks, y: (to.y - game.golem.y) / d * walks }; };
  const speed = () => data.upgrades.wheels.speed[game.save.wheels];

  /** Walks there, collecting on the way if asked. Goes around a little when something is in the way. */
  function walkTo(to, near, collect, enough = () => false) {
    let best = gap(to), since = 0;
    while (gap(to) > near && !enough()) {
      let move = towards(to);
      if (since > 0.5) { const side = (Math.floor(since * 1.5) % 2 ? 1 : -1) * 1.3, c = Math.cos(side), s = Math.sin(side); move = { x: move.x * c - move.y * s, y: move.x * s + move.y * c }; }
      if (gap(to) < speed() * PERSON.dt) move = { x: move.x * gap(to) / (speed() * PERSON.dt), y: move.y * gap(to) / (speed() * PERSON.dt) };
      step(move, collect);
      if (gap(to) < best - 1) { best = gap(to); since = 0; } else since += PERSON.dt;
      if (since > 6) return false;
    }
    return true;
  }
  const follow = (way, collect, enough) => { for (const spot of way) if (enough?.() || !walkTo(spot, CELL * .9, collect, enough)) return; };
  const wanted = j => j.alive && canScoop(data, game.save, j.type) && fitsInBelly(data, game.save, j.type);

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

  while (game.time < stopAfter && !until(run, game)) {
    // Junk that is gone is left out, so long runs stay fast. Helpers then choose again.
    const keep = new Map(); let kept = 0;
    game.junk.forEach((j, i) => { if (j.alive) keep.set(i, kept++); });
    game = { ...game, junk: game.junk.filter(j => j.alive), helpers: game.helpers.map(h => ({ ...h, target: keep.get(h.target) ?? null })) };
    if (!game.junk.length && !(game.save.cargo > 0)) { run.finished = true; break; }

    const map = mapFromBase(data, game.junk.filter(j => !canScoop(data, game.save, j.type)), bodyRadius);
    let target = null, best = Infinity, cell = -1;
    for (const j of game.junk) {
      if (!wanted(j)) continue;
      const c = map.nearestOpen(j.x, j.y, j.r + data.view3d.aimReach * .8);
      // Mostly the nearest, but people don't measure. Bigger junk is more tempting.
      const pull = c < 0 ? Infinity : map.far[c] * (1 + random() * PERSON.picksAnother) * (1 - .05 * data.junk.types[j.type].tier);
      if (pull < best) { best = pull; target = j; cell = c; }
    }
    if (!target) {
      const before = run.bought.length;
      shop();
      if (run.bought.length > before) continue;
      // Nothing to collect and nothing to buy. Machines may still be earning.
      if (game.save.wind || game.helpers.some(h => h.carry || h.target !== null)) { wait(5); continue; }
      run.stuck = true; break;
    }

    trail = [];
    const full = () => !game.junk.some(wanted);
    follow(map.wayTo(cell), true, full);
    // Fills the Belly with what is close, then goes home the way it came.
    for (let tries = 0; tries < 400; tries++) {
      let next = null, nearest = speed() * 2.2;
      for (const j of game.junk) { if (wanted(j) && gap(j) - j.r < nearest) { nearest = gap(j) - j.r; next = j; } }
      if (!next) break;
      const at = game.junk.indexOf(next), had = run.collected;
      wait(between(PERSON.looksAround) * (run.collected % 3 ? .15 : 1));
      if (!walkTo(next, next.r + data.view3d.aimReach * .6, true, () => run.collected > had) && run.collected === had) break;
      for (let t = 0; t < 1.5 && game.junk[at].alive; t += PERSON.dt) step(towards(next), true);
      if (game.time > stopAfter) break;
    }
    // Between close junk it goes back exactly the way it came, until there is room for a straighter way.
    const back = mapFromBase(data, game.junk.filter(j => j.alive && !canScoop(data, game.save, j.type)), bodyRadius), home = () => gap(base) < base.squishRadius;
    const roomy = () => back.far[back.cellAt(game.golem.x, game.golem.y)] < Infinity;
    for (const spot of trail.slice().reverse()) { if (roomy()) break; walkTo(spot, 6, false, roomy); }
    follow(back.wayTo(back.cellAt(game.golem.x, game.golem.y)).reverse(), false, home);
    walkTo(base, base.squishRadius * .8, false);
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

/** When something good happened: an upgrade or a clean zone. In seconds, in order. */
export const rewards = run => [...run.bought, ...run.zones].map(r => r.at).sort((a, b) => a - b);

/** The longest time between two rewards that started from `from` up to `to` seconds. */
export function longestWait(run, from, to) {
  const times = [0, ...rewards(run)];
  return Math.max(0, ...times.slice(1).map((t, i) => times[i] >= from && times[i] < to ? t - times[i] : 0));
}
