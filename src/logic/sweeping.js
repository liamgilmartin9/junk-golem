import { canCarry } from './belly.js';
import { canScoop, widestJunk } from './collecting.js';
import { toolOf } from './ladder.js';
import { playerReach, pullJunk } from './magnet.js';
import { junkNear } from './patches.js';
import { localSpot } from './planet.js';

/* Sweeping: holding the button pulls in the junk in front of the player. How wide, how far, how fast, and how many pieces at a time
   comes from the tool, see data/tools.json. Within one tool a level makes every bite bigger, not the fan. What arrives is picked up as if the player walked into it (collecting.js). */

const shortWay = angle => Math.atan2(Math.sin(angle), Math.cos(angle)); // the short way round

/** Step: sweeps, while `sweep` is given: {yaw: where the camera looks, free: false to always sweep that way, as with a mouse}.
    On a phone the thumbs are busy, so there `free` is true: walking steers the sweep, and standing still it goes where the camera looks,
    or turns to the nearest junk around the player when there is none that way. */
export function sweepJunk(data, game, { move, sweep, dt }) {
  if (!sweep) return { game, events: [] };
  const { atOnce, degrees, range, speed } = toolOf(data, game.save), half = degrees * Math.PI / 360, reach = playerReach(data, game.save);
  const around = [];
  junkNear(data, game, game.player.at, range + widestJunk(data)).forEach(i => {
    const j = game.junk[i];
    if (!canScoop(data, game.save, j.type)) return;
    const { x, y } = localSpot(data, game.player, j.at), gap = Math.hypot(x, y) - j.r;
    if (gap <= range) around.push({ i, gap, angle: Math.atan2(y, x) });
  });
  around.sort((p, q) => p.gap - q.gap || p.i - q.i);

  const standing = !move.x && !move.y;
  let a = sweep.free && (!standing || game.save.driving) ? game.player.a : sweep.yaw;
  const inFront = () => around.filter(({ angle }) => Math.abs(shortWay(angle - a)) <= half);
  let found = inFront();
  if (!found.length && around.length && sweep.free && standing) {
    a = game.player.a;
    a += shortWay(around[0].angle - a) * Math.min(1, dt * data.bots.player.turnSpeed);
    found = inFront();
  }
  // From the seat of a vehicle only the sweep turns, not the vehicle.
  game = game.save.driving ? { ...game, drive: { ...game.drive, aim: a } } : { ...game, player: { ...game.player, a } };

  if (!found.length) return { game, events: [] };
  if (!canCarry(data, game.save)) return { game, events: [{ type: 'bellyFull' }] };
  const junk = game.junk.slice();
  for (const { i, gap } of found.slice(0, atOnce)) {
    // The closer it gets, the faster it comes. It stops just inside the player's reach.
    const step = Math.min(speed * (1 + data.cleaning.sweep.eager * (1 - Math.max(0, gap) / range)) * dt, gap - reach + 1);
    if (step > 0) junk[i] = pullJunk(data, junk[i], game.player, step);
  }
  return { game: { ...game, junk }, events: [] };
}
