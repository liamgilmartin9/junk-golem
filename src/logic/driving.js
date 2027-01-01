import { RADIANS, distanceBetween, isNear, localSpot, moveFrame, nearnessOf } from './planet.js';
import { regionAt, regionOpen } from './regions.js';

/* player: {at, east, a}. at and east are its frame on the planet (see planet.js), and a is the way it faces. */

/** One move over the ground, in map units. A closed region stops it, and then it slides along the border if it can. Returns {frame, region, closed: the region in the way, or null}. */
function stepOver(data, game, x, y) {
  const here = regionAt(data, game.player.at);
  let closed = null;
  for (const degrees of [0, 20, -20, 40, -40, 60, -60, 80, -80]) {
    const cos = Math.cos(degrees * RADIANS), sin = Math.sin(degrees * RADIANS), frame = moveFrame(data, game.player, (x * cos - y * sin) * cos, (x * sin + y * cos) * cos), region = regionAt(data, frame.at);
    if (region === here || regionOpen(data, game.save, region)) return { frame, region, closed };
    closed ??= region;
  }
  return { frame: game.player, region: here, closed };
}

/** Pushes the player out of the big things that stay. */
function aroundRocks(data, game, frame) {
  const { bodyRadius } = data.bots.player;
  for (const rock of game.rocks) {
    const touching = rock.r + bodyRadius;
    if (!isNear(frame.at, rock.at, nearnessOf(data, touching))) continue;
    const { x, y } = localSpot(data, frame, rock.at), d = distanceBetween(data, frame.at, rock.at);
    if (d < touching) frame = moveFrame(data, frame, d ? x - x / d * touching : touching, d ? y - y / d * touching : 0);
  }
  return frame;
}

/** Step: moves and turns the player, and notices a new or a closed region. */
export function drivePlayer(data, game, { move, dt }) {
  const { turnSpeed } = data.bots.player, speed = data.upgrades.wheels.speed[game.save.wheels];
  const events = [];
  let { player, region } = game;
  if (move.x || move.y) {
    const went = stepOver(data, game, move.x * speed * dt, move.y * speed * dt), { at, east } = aroundRocks(data, game, went.frame);
    let turn = Math.atan2(move.y, move.x) - player.a;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn)); // the short way round
    player = { at, east, a: player.a + turn * Math.min(1, dt * turnSpeed) };
    region = went.region;
    if (went.closed !== null) events.push({ type: 'regionClosed', region: went.closed });
  } else if (region < 0) region = regionAt(data, player.at);
  if (region !== game.region && game.region >= 0) events.push({ type: 'enteredRegion', region });
  return { game: { ...game, player, region }, events };
}
