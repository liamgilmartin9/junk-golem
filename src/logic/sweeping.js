import { canCarry } from './belly.js';
import { canScoop, widestJunk } from './collecting.js';
import { playerReach, pullJunk } from './magnet.js';
import { isNear, localSpot, nearnessOf } from './planet.js';

/* Sweeping: holding the button pulls in the junk in front of the player. How wide, how far, how fast, and how many pieces at a time
   comes from the Scoop level, see data/cleaning.json. What arrives is picked up as if the player walked into it (collecting.js). */

export const sweepPower = (data, save) => data.cleaning.sweep.levels[Math.min(save.scoop, data.cleaning.sweep.levels.length - 1)];

const shortWay = angle => Math.atan2(Math.sin(angle), Math.cos(angle)); // the short way round

/** Step: sweeps, while `sweep` is given: {yaw: where the camera looks, free: false to always sweep that way, as with a mouse}.
    On a phone the thumbs are busy, so there `free` is true: walking steers the sweep, and standing still it goes where the camera looks,
    or turns to the nearest junk around the player when there is none that way. */
export function sweepJunk(data, game, { move, sweep, dt }) {
  if (!sweep) return { game, events: [] };
  const { atOnce, degrees, range, speed } = sweepPower(data, game.save), half = degrees * Math.PI / 360, reach = playerReach(data, game.save);
  const nearby = nearnessOf(data, range + widestJunk(data)), around = [];
  game.junk.forEach((j, i) => {
    if (!j.alive || !isNear(j.at, game.player.at, nearby) || !canScoop(data, game.save, j.type)) return;
    const { x, y } = localSpot(data, game.player, j.at), gap = Math.hypot(x, y) - j.r;
    if (gap <= range) around.push({ i, gap, angle: Math.atan2(y, x) });
  });
  around.sort((p, q) => p.gap - q.gap);

  const standing = !move.x && !move.y;
  let a = sweep.free && !standing ? game.player.a : sweep.yaw;
  const inFront = () => around.filter(({ angle }) => Math.abs(shortWay(angle - a)) <= half);
  let found = inFront();
  if (!found.length && around.length && sweep.free && standing) {
    a = game.player.a;
    a += shortWay(around[0].angle - a) * Math.min(1, dt * data.bots.player.turnSpeed);
    found = inFront();
  }
  game = { ...game, player: { ...game.player, a } };

  const wanted = found.filter(({ i }) => canCarry(data, game.save, game.junk[i].type));
  if (!wanted.length) return { game, events: found.length ? [{ type: 'bellyFull' }] : [] };
  const junk = game.junk.slice();
  for (const { i, gap } of wanted.slice(0, atOnce)) {
    // The closer it gets, the faster it comes. It stops just inside the player's reach.
    const step = Math.min(speed * (1 + data.cleaning.sweep.eager * (1 - Math.max(0, gap) / range)) * dt, gap - reach + 1);
    if (step > 0) junk[i] = pullJunk(data, junk[i], game.player, step);
  }
  return { game: { ...game, junk }, events: [] };
}
