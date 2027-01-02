import { factoryNet } from './factory-net.js';
import { bootSpeed } from './ladder.js';
import { shedPlace } from './garage-place.js';
import { RADIANS, distanceBetween, isNear, localSpot, moveFrame, nearnessOf } from './planet.js';
import { regionAt, regionOpen } from './regions.js';

/* player: {at, east, a}. at and east are its frame on the planet (see planet.js), and a is the way it faces. */

/** One move over the ground from `start`, in map units, for the player or the golem. A closed region stops it, and then it slides along the border if it can. Returns {frame, region, closed: the region in the way, or null}. */
export function stepOver(data, game, start, x, y) {
  const here = regionAt(data, start.at);
  let closed = null;
  for (const degrees of [0, 20, -20, 40, -40, 60, -60, 80, -80]) {
    const cos = Math.cos(degrees * RADIANS), sin = Math.sin(degrees * RADIANS), frame = moveFrame(data, start, (x * cos - y * sin) * cos, (x * sin + y * cos) * cos), region = regionAt(data, frame.at);
    if (region === here || regionOpen(data, game.save, region)) return { frame, region, closed };
    closed ??= region;
  }
  return { frame: start, region: here, closed };
}

/** Pushes something this wide out of the big things that stay. */
export function aroundRocks(data, game, frame, bodyRadius) {
  for (const rock of game.rocks) {
    const touching = rock.r + bodyRadius;
    if (!isNear(frame.at, rock.at, nearnessOf(data, touching))) continue;
    const { x, y } = localSpot(data, frame, rock.at), d = distanceBetween(data, frame.at, rock.at);
    if (d < touching) frame = moveFrame(data, frame, d ? x - x / d * touching : touching, d ? y - y / d * touching : 0);
  }
  return frame;
}

/** Pushes the player out of the Garage building. */
function aroundShed(data, frame, bodyRadius) {
  const shed = shedPlace(data), { x, y } = localSpot(data, frame, shed.at), d = Math.hypot(x, y), touching = data.vehicles.garage.shedRadius + bodyRadius;
  return d < touching ? moveFrame(data, frame, d ? x - x / d * touching : touching, d ? y - y / d * touching : 0) : frame;
}

/** Pushes the player out of machines. Belts are low enough to step over. */
function aroundMachines(data, { save: { built } }, frame, bodyRadius) {
  if (!built.length) return frame;
  const { places } = factoryNet(data, built), touching = data.automation.room.machineRadius + bodyRadius, nearby = nearnessOf(data, touching);
  built.forEach(({ kind }, i) => {
    if (kind === 'belt' || !isNear(frame.at, places[i], nearby)) return;
    const { x, y } = localSpot(data, frame, places[i]), d = Math.hypot(x, y);
    frame = moveFrame(data, frame, d ? x - x / d * touching : touching, d ? y - y / d * touching : 0);
  });
  return frame;
}

/** Pushed out of everything that stands in the way. The same frame when nothing does. */
const aroundThings = (data, game, frame, bodyRadius) => aroundShed(data, aroundMachines(data, game, aroundRocks(data, game, frame, bodyRadius), bodyRadius), bodyRadius);

/** Drives this far in direction `a`, in small steps. When something big is in the way it tries to go past it on either side, so it slides instead of sticking. Returns {frame, region, closed}. */
export function rollOver(data, game, start, a, length, bodyRadius) {
  const near = { ...game, rocks: game.rocks.filter(rock => isNear(rock.at, start.at, nearnessOf(data, rock.r + bodyRadius + length + 40))) }, steps = Math.max(1, Math.ceil(length / 12));
  let went = { frame: start, region: regionAt(data, start.at) }, closed = null;
  for (let i = 0; i < steps; i++) {
    let next = null;
    for (const degrees of [0, 30, -30, 60, -60, 90, -90]) {
      const way = a + degrees * RADIANS, far = length / steps * Math.max(0.5, Math.cos(degrees * RADIANS)), tried = stepOver(data, game, went.frame, Math.cos(way) * far, Math.sin(way) * far), frame = aroundThings(data, near, tried.frame, bodyRadius);
      next ??= { ...tried, frame };
      if (frame === tried.frame) { next = tried; break; }
    }
    closed ??= next.closed;
    went = next;
  }
  return { frame: went.frame, region: went.region, closed };
}

/** Free ground for something this wide, as near as possible but at least `start` away: its frame, or null. */
export function freeSpot(data, game, from, start, bodyRadius, farthest = 600) {
  for (let away = start; away <= farthest; away += 12) for (const degrees of away ? [-90, 90, 180, 0, -45, 45, -135, 135, -20, 20, -65, 65, -110, 110, -155, 155] : [0]) {
    const a = (from.a ?? 0) + degrees * RADIANS, frame = moveFrame(data, from, Math.cos(a) * away, Math.sin(a) * away);
    if (regionOpen(data, game.save, regionAt(data, frame.at)) && aroundThings(data, game, frame, bodyRadius) === frame) return frame;
  }
  return null;
}

/** Step: walks. Moves and turns the player, and notices a new or a closed region. */
export function drivePlayer(data, game, { move, dt }) {
  if (game.save.driving) return { game, events: [] }; // see riding.js
  const { bodyRadius, turnSpeed } = data.bots.player, speed = bootSpeed(data, game.save);
  const events = [];
  let { player, region } = game;
  if (move.x || move.y) {
    const went = stepOver(data, game, player, move.x * speed * dt, move.y * speed * dt), { at, east } = aroundThings(data, game, went.frame, bodyRadius);
    let turn = Math.atan2(move.y, move.x) - player.a;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn)); // the short way round
    player = { at, east, a: player.a + turn * Math.min(1, dt * turnSpeed) };
    region = went.region;
    if (went.closed !== null) events.push({ type: 'regionClosed', region: went.closed });
  } else if (region < 0) region = regionAt(data, player.at);
  if (region !== game.region && game.region >= 0) events.push({ type: 'enteredRegion', region });
  return { game: { ...game, player, region }, events };
}
