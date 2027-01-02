import { aroundRocks, stepOver } from './driving.js';
import { canCarry } from './belly.js';
import { canScoop } from './collecting.js';
import { gather, sell } from './earning.js';
import { bootSpeed, golemPace, golemRoom } from './ladder.js';
import { nearestPad } from './pads.js';
import { junkNear } from './patches.js';
import { RADIANS, distanceBetween, dot, isNear, localSpot, moveFrame, nearnessOf, placeFrom } from './planet.js';
import { regionOpen, takeBites } from './regions.js';
import { topSpeed } from './vehicle-ladder.js';

/* The Junk Golem, the player's companion. It follows the player, picks up junk around them,
   and takes it to the nearest SQUISH pad when its bin is full or nothing is left nearby. When the player's Backpack is full
   it comes to them, and they can hand over the load (hauling.js). Its numbers are in
   data/bots.json, and what Golem power gives in data/upgrades.json. What is in its bin is in the save.
     at, east, a: as for the player (see driving.js)
     target: the number of the junk it is going to, or null
     homing: is it on its way to the pad?   resting: does it stand still beside the player?
     riding: does it sit in the vehicle the player drives? From there it grabs junk nearby, and it gets off to sell a load
     busy: seconds left of picking something up
     goal, best, slow: where it is going, the nearest it has been, and for how long it has come no nearer
     around, side: the rock it is walking around, and on which side
     climb: seconds left of climbing straight over whatever it was stuck behind */

const short = angle => Math.atan2(Math.sin(angle), Math.cos(angle)); // the short way round

/** What its upgrades give. Like every machine, it only takes junk the player can already lift. */
export const golemPowers = (data, save) => ({
  room: golemRoom(data, save), speed: golemPace(data, save), grab: Math.ceil(golemRoom(data, save) / data.cleaning.haul.grabs),
});

/** Its place beside the player: behind them and to the left, out of the way of the camera. */
function besidePlayer(data, player) {
  const { distance, side } = data.bots.companion.follow, a = player.a + side * RADIANS;
  return moveFrame(data, player, Math.cos(a) * distance, Math.sin(a) * distance);
}
/** A golem that has just arrived with the player. */
export const golemBeside = (data, player) => ({
  ...besidePlayer(data, player), a: player.a, target: null, homing: false, resting: true, riding: false, busy: 0,
  goal: null, best: Infinity, slow: 0, around: null, side: 1, climb: 0,
});

/** May it fetch this junk? Returns 2 for junk near the player, 1 for junk near the golem itself while the player isn't too far off, so it
    goes on with a pile when the player walks home, and 0 for no. Never what is right next to the player, so it doesn't snatch that away. extra: how much farther is still fine. */
function canFetch(data, game, j, extra = 0) {
  const { leash, leaveForPlayer, workRadius } = data.bots.companion, near = nearnessOf(data, workRadius + extra), { player, companion } = game;
  if (!j?.alive || !canScoop(data, game.save, j.type) || isNear(j.at, player.at, nearnessOf(data, leaveForPlayer)) || !regionOpen(data, game.save, j.region)) return 0;
  return isNear(j.at, player.at, near) ? 2 : isNear(j.at, companion.at, near) && isNear(j.at, player.at, nearnessOf(data, leash + extra)) ? 1 : 0;
}

/** The junk it should go to: the nearest to the golem, and near the player if there is any. Or null. */
export function chooseJunk(data, game) {
  const { at } = game.companion, { workRadius } = data.bots.companion;
  let best = null, bestRank = 1, nearest = -Infinity; // the bigger this is, the nearer
  for (const i of [...junkNear(data, game, game.player.at, workRadius), ...junkNear(data, game, at, workRadius)]) {
    const j = game.junk[i], nearness = dot(j.at, at), rank = nearness > nearest || bestRank < 2 ? canFetch(data, game, j) : 0;
    if (rank > bestRank || rank === bestRank && nearness > nearest) { best = i; bestRank = rank; nearest = nearness; }
  }
  return best;
}

/** Which way to walk to get around the rocks between here and a goal this far away in this direction. Returns {angle, around, side}. */
export function steerAround(data, game, golem, angle, distance) {
  const { bodyRadius, lookAhead, roomAroundRocks } = data.bots.companion;
  let nearest = Infinity, found = { angle, around: null, side: golem.side };
  game.rocks.forEach((rock, i) => {
    const wide = rock.r + bodyRadius + roomAroundRocks;
    if (!isNear(golem.at, rock.at, nearnessOf(data, lookAhead + wide))) return;
    const { x, y } = localSpot(data, golem, rock.at), d = Math.hypot(x, y), towards = Math.atan2(y, x), off = short(towards - angle);
    const half = d > wide ? Math.asin(wide / d) : Math.PI / 2;
    if (Math.abs(off) >= half || d - wide >= distance || d - wide >= nearest) return;
    nearest = d - wide;
    // It keeps to the side it chose, or it would dither in front of the rock.
    const side = golem.around === i ? golem.side : off > 0 ? -1 : 1;
    found = { angle: towards + side * half, around: i, side };
  });
  return found;
}

/** Takes one step to a place. Coming no nearer for a while means it is stuck, and then it climbs straight over. */
function walkTo(data, game, golem, goal, place, length, dt) {
  const { bodyRadius, climbSeconds, stuckSeconds, turnSpeed } = data.bots.companion;
  const { x, y } = localSpot(data, golem, place), d = Math.hypot(x, y), straight = Math.atan2(y, x);
  if (d < 1e-6) return golem;
  let c = { ...golem, resting: false };
  if (c.goal !== goal) c = { ...c, goal, best: Infinity, slow: 0, around: null };
  c = d < c.best - 1 ? { ...c, best: d, slow: 0 } : { ...c, slow: c.slow + dt };
  if (c.slow > stuckSeconds) c = { ...c, slow: 0, best: Infinity, climb: climbSeconds };

  const step = Math.min(d, length), climbing = c.climb > 0;
  const { angle, ...way } = climbing ? { angle: straight, around: null, side: -c.side } : steerAround(data, game, c, straight, d);
  const ahead = [Math.cos(angle) * step, Math.sin(angle) * step];
  const { at, east } = climbing ? moveFrame(data, c, ...ahead) : aroundRocks(data, game, stepOver(data, game, c, ...ahead).frame, bodyRadius);
  return { ...c, ...way, at, east, climb: Math.max(0, c.climb - dt), a: c.a + short(angle - c.a) * Math.min(1, dt * turnSpeed) };
}

/** With nothing to do it walks beside the player, and looks at them when they stand still. */
function follow(data, game, golem, speed, move, dt) {
  const { slack } = data.bots.companion.follow, { turnSpeed } = data.bots.companion;
  const place = besidePlayer(data, game.player).at, d = distanceBetween(data, golem.at, place);
  const rest = () => {
    const { x, y } = localSpot(data, golem, game.player.at);
    return { ...golem, goal: null, slow: 0, climb: 0, resting: true, a: golem.a + short(Math.atan2(y, x) - golem.a) * Math.min(1, dt * turnSpeed) };
  };
  if (d < (golem.resting ? slack : 4)) return rest();
  // Its place moves along with the player, so only coming no nearer to a player who stands still counts as stuck.
  const from = move.x || move.y ? { ...golem, best: Infinity } : golem;
  const walked = walkTo(data, game, from, 'player', place, speed * dt, dt);
  // Close by is good enough when its place is inside a rock or behind a border.
  return walked.climb > 0 && d < 2 * slack ? rest() : walked;
}

/** One grab at a piece of junk, into its bin. Returns {game, events, gone}. */
function grabJunk(data, game, i) {
  const { at, region } = game.junk[i], { grab, room } = golemPowers(data, game.save), { got: [{ gone, units }], ...taken } = takeBites(data, game, [{ i, most: Math.min(grab, room - game.save.golemUnits) }]), worth = units * data.rusty.regions[region].worth;
  game = gather(data, { ...taken.game, save: { ...taken.game.save, golemCargo: taken.game.save.golemCargo + worth, golemUnits: taken.game.save.golemUnits + units } }, worth);
  return { game, events: [{ type: 'golemCollected', at }, ...taken.events], gone };
}

/** Turns what is in its bin into cubes, at this pad. Returns {game, events}. */
function sellBin(data, game, pad) {
  const sold = sell(data, { ...game, save: { ...game.save, golemCargo: 0, golemUnits: 0 } }, 'hand', game.save.golemCargo);
  return { game: sold.game, events: [{ type: 'golemDelivered', cubes: sold.cubes, at: pad.at }] };
}

/** Riding along: it sits still, sells its bin when the player drives onto a pad, and every now and then grabs the nearest junk that the player isn't about to take. */
function rideAlong(data, game, dt) {
  const { at, east, a } = game.player, { grabSeconds } = data.bots.companion, busy = Math.max(0, game.companion.busy - dt);
  let c = { ...game.companion, at, east, a, busy, riding: true, resting: true, target: null, goal: null, slow: 0, climb: 0 }, next = null, nearest = -Infinity;
  const pad = !busy && game.save.golemUnits > 0 ? nearestPad(data, game.save, at) : null;
  if (pad && pad.away < pad.radius) return sellBin(data, { ...game, companion: { ...c, busy: grabSeconds } }, pad);
  if (!busy && canCarry(data, game.save)) for (const i of junkNear(data, game, at, data.vehicles.golem.reach)) {
    const near = dot(game.junk[i].at, at);
    if (near > nearest && canFetch(data, game, game.junk[i])) { nearest = near; next = i; }
  }
  if (next === null) return { game: { ...game, companion: c }, events: [] };
  const grabbed = grabJunk(data, game, next);
  c = { ...c, busy: grabSeconds };
  return { game: { ...grabbed.game, companion: c }, events: grabbed.events };
}

/** Step: the golem does its work, rides along, or follows the player. */
export function runGolem(data, game, { move, dt }) {
  const { dropOffRadius, follow: { hurry }, grabSeconds, reach, workRadius } = data.bots.companion;
  const { room, speed } = golemPowers(data, game.save), { driving } = game.save, events = [];
  let c = game.companion;
  // It gets on when the vehicle is close, and stays on until its bin is full or it is given a load.
  if (driving && !c.homing && game.save.golemUnits < room && (c.riding || distanceBetween(data, c.at, game.player.at) < data.vehicles.golem.hopOnWithin)) return rideAlong(data, game, dt);
  if (c.riding) c = { ...c, riding: false, busy: 0 };
  if (c.busy > 0) return { game: { ...game, companion: { ...c, busy: Math.max(0, c.busy - dt) } }, events };

  let { target } = c;
  if (target !== null && !canFetch(data, game, game.junk[target], 150)) target = null;
  const waits = !canCarry(data, game.save); // with a full Backpack the player may want to hand it over
  let homing = game.save.golemUnits > 0 && (c.homing || game.save.golemUnits >= room);
  if (homing || waits || driving) target = null; // while the player drives it first catches up
  else if (target === null) { target = chooseJunk(data, game); homing = target === null && game.save.golemUnits > 0; }
  const pad = homing ? nearestPad(data, game.save, c.at) : null;
  c = { ...c, target, homing };

  // With an empty bin it hurries back to the player, so it is never left behind.
  const fast = Math.max(speed, (driving ? topSpeed(data, game.save, driving) : bootSpeed(data, game.save)) * hurry);
  if (homing) c = walkTo(data, game, c, `pad${pad.region}`, pad.at, speed * dt, dt);
  else if (target !== null) {
    const behind = !game.save.golemUnits && distanceBetween(data, c.at, game.player.at) > workRadius + 150;
    c = walkTo(data, game, c, target, game.junk[target].at, (behind ? fast : speed) * dt, dt);
  } else c = follow(data, game, c, fast, move, dt);

  const junk = target === null ? null : game.junk[target];
  if (junk && distanceBetween(data, c.at, junk.at) < junk.r + reach) {
    const grabbed = grabJunk(data, game, target);
    ({ game } = grabbed); events.push(...grabbed.events);
    c = { ...c, target: grabbed.gone ? null : target, busy: grabSeconds };
  } else if (homing && distanceBetween(data, c.at, pad.at) < dropOffRadius) {
    const sold = sellBin(data, game, pad);
    ({ game } = sold); events.push(...sold.events);
    c = { ...c, homing: false, busy: grabSeconds };
  }
  return { game: { ...game, companion: c }, events };
}
