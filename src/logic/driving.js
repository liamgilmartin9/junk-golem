import { factoryNet } from './factory-net.js';
import { bootSpeed } from './ladder.js';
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

/** Step: moves and turns the player, and notices a new or a closed region. */
export function drivePlayer(data, game, { move, dt }) {
  const { bodyRadius, turnSpeed } = data.bots.player, speed = bootSpeed(data, game.save);
  const events = [];
  let { player, region } = game;
  if (move.x || move.y) {
    const went = stepOver(data, game, player, move.x * speed * dt, move.y * speed * dt), { at, east } = aroundMachines(data, game, aroundRocks(data, game, went.frame, bodyRadius), bodyRadius);
    let turn = Math.atan2(move.y, move.x) - player.a;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn)); // the short way round
    player = { at, east, a: player.a + turn * Math.min(1, dt * turnSpeed) };
    region = went.region;
    if (went.closed !== null) events.push({ type: 'regionClosed', region: went.closed });
  } else if (region < 0) region = regionAt(data, player.at);
  if (region !== game.region && game.region >= 0) events.push({ type: 'enteredRegion', region });
  return { game: { ...game, player, region }, events };
}
