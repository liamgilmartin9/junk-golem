import { squareAt } from './build-grid.js';
import { canScoop } from './collecting.js';
import { gather, sell } from './earning.js';
import { beltRuns, factoryNet, powerOf } from './factory-net.js';
import { junkNear } from './patches.js';
import { dot } from './planet.js';
import { regionOpen, takeBites } from './regions.js';

/* Running the factory. `game.line` has one entry for each piece in save.built (see factory-net.js), in the same order:
     has: the type of junk on a belt or in a compactor, or null. worth: what it is worth, before the sell value
     t: for a belt, how far the junk is, from 0 to 1. For a machine, seconds since it started on this piece
     target: for an extractor, the number of the junk it takes next, or null
     wait: seconds it has been held up, by a full belt or by having nothing to do
     jammed: when it was last held up by a full belt for long enough to say so
     in, out: how many pieces came in and went out (for a compactor, out is cubes)
     born: when it was built
   game.earned has all cubes made since the page opened, by who made them. game.marks are old lines and earnings, for the numbers per minute. */

export const newLine = (built, carried = [], worths = [], born = 0) => built.map((_, i) => ({ has: carried[i] || null, worth: worths[i] || 0, t: 0, target: null, wait: 0, jammed: -Infinity, in: 0, out: 0, born }));

/** The junk of a line, for the save. */
export const carriedBy = line => line.map(({ has }) => has ?? '');
export const worthsOf = line => line.map(({ has, worth }) => has ? worth : 0);

/** Seconds a machine needs for one piece, or belt squares per second. */
const pace = (data, kind) => data.automation.pieces[kind].perMinute / 60;

/** All junk an extractor at this place can still reach: {index, j}. liftable: only what the Scoop is strong enough for. */
export function pileAround(data, game, at, liftable = true) {
  return junkNear(data, game, at, data.automation.pieces.extractor.reach).map(index => ({ index, j: game.junk[index] }))
    .filter(({ j }) => regionOpen(data, game.save, j.region) && (!liftable || canScoop(data, game.save, j.type)));
}

/** What an extractor takes next, or null. First what lies under belts and machines, and then from the outside in, so the pile shrinks. */
export function nextFromPile(data, game, at) {
  const { bySquare } = factoryNet(data, game.save.built);
  let best = null, bestUnder = false, farthest = Infinity;
  for (const { index, j } of pileAround(data, game, at)) {
    const under = bySquare.has(squareAt(data, j.at)), nearness = dot(j.at, at);
    if (under === bestUnder ? nearness < farthest : under) { best = index; bestUnder = under; farthest = nearness; }
  }
  return best;
}

/** Step: extractors dig, belts move and compactors squish. Using more power than there is trips the grid, and then all of it stops until the switch is reset. */
export function runFactory(data, game, { dt }) {
  const { built } = game.save, events = [];
  if (!built.length || game.save.tripped) return { game, events };
  const power = powerOf(data, game.save);
  if (power.uses > power.makes) return { game: { ...game, save: { ...game.save, tripped: 1 } }, events: [{ type: 'powerTripped' }] };

  const { feeders, order, places } = factoryNet(data, built), { notice } = data.automation;
  const line = game.line.map(one => ({ ...one })), room = built.map(() => Infinity); // room: how long ago this became free
  const needs = built.map(({ kind }) => kind === 'belt' ? 1 : kind === 'windmill' ? Infinity : 1 / pace(data, kind)); // what t must be for it to be done
  const aim = i => { if (!game.junk[line[i].target]?.alive) line[i].target = nextFromPile(data, game, places[i]); return line[i].target !== null; };

  built.forEach(({ kind }, i) => {
    const one = line[i];
    if (kind === 'belt' && one.has) one.t += dt * pace(data, 'belt');
    if (kind === 'compactor' && one.has) one.t += dt;
    if (kind === 'extractor') {
      // An empty pile stays empty, except when the Scoop gets better, so it looks again only now and then.
      if (one.target !== null || one.wait === 0 || Math.floor(one.wait / 2) !== Math.floor((one.wait - dt) / 2)) aim(i);
      if (one.target !== null) one.t += dt;
    }
  });
  const ready = i => line[i].t >= needs[i] && (built[i].kind === 'extractor' ? line[i].target !== null : line[i].has !== null);

  /** Takes a piece from whoever has waited longest, so two belts that come together take turns. */
  function pull(i) {
    const from = feeders[i].filter(ready).sort((a, b) => line[b].wait - line[a].wait)[0];
    if (from === undefined) return;
    const giver = line[from], digs = built[from].kind === 'extractor', late = (giver.t - needs[from]) / (digs ? 1 : pace(data, 'belt'));
    let type = giver.has, { worth } = giver;
    if (digs) {
      if (!aim(from)) return; // another extractor was first
      const { at, region } = game.junk[giver.target];
      type = game.junk[giver.target].type;
      const { got: [{ gone, units }], ...taken } = takeBites(data, game, [{ i: giver.target, most: data.automation.digsByRegion[region] }]);
      worth = units * data.rusty.regions[region].worth;
      game = gather(data, taken.game, worth);
      if (gone) giver.target = nextFromPile(data, game, places[from]);
      events.push({ type: 'extracted', at }, ...taken.events);
    }
    giver.has = null; giver.out++; giver.wait = 0;
    room[from] = late; giver.t = digs ? late : 0;
    // Time left over from this step counts, or the numbers per minute would depend on the frame rate.
    Object.assign(line[i], { has: type, worth, in: line[i].in + 1, t: Math.min(late, room[i]) * (built[i].kind === 'belt' ? pace(data, 'belt') : 1) });
  }
  for (const i of order) {
    const one = line[i];
    if (built[i].kind === 'compactor' && ready(i)) {
      const sold = sell(data, game, 'machines', one.worth), { cubes } = sold;
      game = sold.game;
      events.push({ type: 'compacted', at: places[i], cubes });
      room[i] = one.t - needs[i]; one.has = null; one.t = 0; one.out += cubes;
    }
    if (feeders[i].length && !one.has) pull(i);
  }

  built.forEach(({ kind }, i) => {
    const one = line[i], held = kind === 'compactor' ? !one.has : kind === 'extractor' ? one.target === null || ready(i) : ready(i);
    if (kind !== 'compactor') one.t = Math.min(one.t, needs[i]);
    one.wait = held ? one.wait + dt : 0;
    if (kind !== 'compactor' && ready(i) && one.wait >= notice.backedUp) one.jammed = game.time;
  });
  return { game: { ...game, line }, events };
}

/** The switch. It only goes back on once there is enough power. Returns the new game, or null. */
export function resetPower(data, game) {
  const { makes, uses } = powerOf(data, game.save);
  return game.save.tripped && uses <= makes ? { ...game, save: { ...game.save, tripped: 0 } } : null;
}

/** How a piece is doing: {state, why}. state: 'working', 'backedUp', 'starved', 'off', or 'idle' for an empty belt. why: more exactly, see WHY in src/production.js. */
export function statusOf(data, game, i) {
  const { kind } = game.save.built[i], { feeders, next, places } = factoryNet(data, game.save.built), one = game.line[i], { notice } = data.automation;
  if (kind === 'windmill') return { state: 'working', why: 'power' };
  if (game.save.tripped) return { state: 'off', why: 'noPower' };
  const jammed = game.time - one.jammed < notice.remember;
  if (kind === 'belt') {
    if (jammed) return { state: 'backedUp', why: next[i] === null ? 'noEnd' : 'fullAhead' };
    return one.has ? { state: 'working', why: 'moving' } : { state: 'idle', why: 'emptyBelt' };
  }
  if (kind === 'extractor') {
    if (one.target === null && one.wait > 0) return { state: 'starved', why: pileAround(data, game, places[i], false).length ? 'tooHeavy' : 'emptyPile' };
    if (next[i] === null) return { state: 'backedUp', why: 'noBelt' };
    return jammed ? { state: 'backedUp', why: 'fullAhead' } : { state: 'working', why: 'digging' };
  }
  if (!one.has && (!feeders[i].length || one.wait >= notice.starved)) return { state: 'starved', why: feeders[i].length ? 'nothingComes' : 'noInput' };
  return { state: 'working', why: 'squishing' };
}

/** Step: now and then keeps a mark to measure from. */
export function measure(data, game) {
  const { everySeconds, cubesOver } = data.automation.measure, last = game.marks.at(-1);
  if (last && game.time - last.time < everySeconds) return { game, events: [] };
  const { built } = game.save, mark = { time: game.time, earned: game.earned, gathered: game.gathered, built, line: game.line };
  return { game: { ...game, marks: [...game.marks.filter(({ time }) => game.time - time <= cubesOver), mark] }, events: [] };
}

const perMinute = (count, seconds) => seconds > 0 ? count * 60 / seconds : 0;

/** Pieces that really came in and went out of a piece, per minute, over the last minute or since it was built: {in, out}. */
export function itemsPerMinute(data, game, i) {
  const { square } = game.save.built[i], now = game.line[i], { itemsOver } = data.automation.measure;
  let from = { in: 0, out: 0 }, since = now.born;
  for (const mark of game.marks) {
    const then = game.time - mark.time <= itemsOver && mark.line[factoryNet(data, mark.built).bySquare.get(square)];
    if (then && then.born === now.born) { from = then; since = mark.time; break; }
  }
  return { in: perMinute(now.in - from.in, game.time - since), out: perMinute(now.out - from.out, game.time - since) };
}

/** One line for each machine and each belt, for the Production screen: {kind, square, long, in, out, state, why}. long: how many squares. A belt is as bad as its worst square. */
export function productionLines(data, game) {
  const { built } = game.save, rank = ['backedUp', 'off', 'working', 'idle'], perMin = i => itemsPerMinute(data, game, i);
  const machines = built.map(({ kind, square }, i) => ({ kind, square, i })).filter(({ kind }) => kind === 'extractor' || kind === 'compactor')
    .map(({ kind, square, i }) => ({ kind, square, long: 1, ...perMin(i), ...statusOf(data, game, i) }));
  const belts = beltRuns(data, built).map(run => {
    const worst = run.map(i => statusOf(data, game, i)).reverse().sort((a, b) => rank.indexOf(a.state) - rank.indexOf(b.state))[0];
    // What comes in at the start, and from machines beside it.
    const rates = run.map(perMin), came = rates.reduce((sum, rate, k) => sum + rate.in - (k ? rates[k - 1].out : 0), 0);
    return { kind: 'belt', square: built[run.at(-1)].square, long: run.length, in: Math.max(0, came), out: rates.at(-1).out, ...worst };
  });
  return [...machines, ...belts];
}

/** Cubes per minute over the last few minutes, for each of who makes them: {hand, machines, windmills}. */
export function cubesPerMinute(data, game) {
  const from = game.marks[0], of = who => from ? perMinute((game.earned[who] ?? 0) - (from.earned[who] ?? 0), game.time - from.time) : 0;
  return { hand: of('hand'), machines: of('machines'), windmills: of('windmills') };
}
