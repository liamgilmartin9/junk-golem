import { aroundRocks, stepOver } from './driving.js';
import { earn } from './earning.js';
import { BASE_FRAME, RADIANS, distanceBetween, dot, isNear, localSpot, moveFrame, nearnessOf, placeFrom } from './planet.js';
import { regionOpen, takeJunk } from './regions.js';
import { squishPayout } from './squish.js';

/* The Junk Golem, the player's companion. It follows the player, picks up small junk around them,
   and takes it to the SQUISH pad when its bin is full or nothing is left nearby. Its numbers are in
   data/bots.json, and what its upgrades give in data/upgrades.json. What is in its bin is in the save.
     at, east, a: as for the player (see driving.js)
     target: the number of the junk it is going to, or null
     homing: is it on its way to the pad?   resting: does it stand still beside the player?
     busy: seconds left of picking something up
     goal, best, slow: where it is going, the nearest it has been, and for how long it has come no nearer
     around, side: the rock it is walking around, and on which side
     climb: seconds left of climbing straight over whatever it was stuck behind */

const short = angle => Math.atan2(Math.sin(angle), Math.cos(angle)); // the short way round

/** What its upgrades give. Like every machine, it only takes junk the player can already lift. */
export const golemPowers = (data, save) => ({
  pieces: data.upgrades.golemCarry.pieces[save.golemCarry], speed: data.upgrades.golemSpeed.speed[save.golemSpeed],
  tier: Math.min(save.scoop, data.upgrades.golemTier.tier[save.golemTier]),
});

/** Its place beside the player: behind them and to the left, out of the way of the camera. */
function besidePlayer(data, player) {
  const { distance, side } = data.bots.companion.follow, a = player.a + side * RADIANS;
  return moveFrame(data, player, Math.cos(a) * distance, Math.sin(a) * distance);
}
/** A golem that has just arrived with the player. */
export const golemBeside = (data, player) => ({
  ...besidePlayer(data, player), a: player.a, target: null, homing: false, resting: true, busy: 0,
  goal: null, best: Infinity, slow: 0, around: null, side: 1, climb: 0,
});

/** May it fetch this junk? Returns 2 for junk near the player, 1 for junk near the golem itself while the player isn't too far off, so it
    goes on with a pile when the player walks home, and 0 for no. Never what is right next to the player, so it doesn't snatch that away. extra: how much farther is still fine. */
function canFetch(data, game, j, tier, extra = 0) {
  const { leash, leaveForPlayer, workRadius } = data.bots.companion, near = nearnessOf(data, workRadius + extra), { player, companion } = game;
  if (!j?.alive || data.junk.types[j.type].tier > tier || isNear(j.at, player.at, nearnessOf(data, leaveForPlayer)) || !regionOpen(data, game.save, j.region)) return 0;
  return isNear(j.at, player.at, near) ? 2 : isNear(j.at, companion.at, near) && isNear(j.at, player.at, nearnessOf(data, leash + extra)) ? 1 : 0;
}

/** The junk it should go to: the nearest to the golem, and near the player if there is any. Or null. */
export function chooseJunk(data, game) {
  const { tier } = golemPowers(data, game.save), { at } = game.companion;
  let best = null, bestRank = 1, nearest = -Infinity; // the bigger this is, the nearer
  game.junk.forEach((j, i) => {
    if (!j.alive) return;
    const nearness = dot(j.at, at), rank = nearness > nearest || bestRank < 2 ? canFetch(data, game, j, tier) : 0;
    if (rank > bestRank || rank === bestRank && nearness > nearest) { best = i; bestRank = rank; nearest = nearness; }
  });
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

/** Step: the golem does its work, or follows the player. */
export function runGolem(data, game, { move, dt }) {
  const { dropOffRadius, follow: { hurry }, grabSeconds, reach, workRadius } = data.bots.companion, home = BASE_FRAME.at;
  const { pieces, speed, tier } = golemPowers(data, game.save), events = [];
  let c = game.companion;
  if (c.busy > 0) return { game: { ...game, companion: { ...c, busy: Math.max(0, c.busy - dt) } }, events };

  let { target } = c;
  if (target !== null && !canFetch(data, game, game.junk[target], tier, 150)) target = null;
  let homing = game.save.golemPieces > 0 && (c.homing || game.save.golemPieces >= pieces);
  if (homing) target = null;
  else if (target === null) { target = chooseJunk(data, game); homing = target === null && game.save.golemPieces > 0; }
  c = { ...c, target, homing };

  // With an empty bin it hurries back to the player, so it is never left behind.
  const fast = Math.max(speed, data.upgrades.wheels.speed[game.save.wheels] * hurry);
  if (homing) c = walkTo(data, game, c, 'home', home, speed * dt, dt);
  else if (target !== null) {
    const behind = !game.save.golemPieces && distanceBetween(data, c.at, game.player.at) > workRadius + 150;
    c = walkTo(data, game, c, target, game.junk[target].at, (behind ? fast : speed) * dt, dt);
  } else c = follow(data, game, c, fast, move, dt);

  const junk = target === null ? null : game.junk[target];
  if (junk && distanceBetween(data, c.at, junk.at) < junk.r + reach) {
    events.push({ type: 'golemCollected', at: junk.at });
    const taken = takeJunk(data, game, target);
    events.push(...taken.events);
    game = { ...taken.game, save: { ...taken.game.save, golemCargo: game.save.golemCargo + data.junk.types[junk.type].value, golemPieces: game.save.golemPieces + 1 } };
    c = { ...c, target: null, busy: grabSeconds };
  } else if (homing && distanceBetween(data, c.at, home) < dropOffRadius) {
    const cubes = squishPayout(data, game.save, game.save.golemCargo);
    game = earn({ ...game, save: { ...game.save, golemCargo: 0, golemPieces: 0 } }, 'hand', cubes);
    events.push({ type: 'golemDelivered', cubes });
    c = { ...c, homing: false, busy: grabSeconds };
  }
  return { game: { ...game, companion: c }, events };
}
