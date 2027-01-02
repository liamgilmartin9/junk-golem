import { canCarry, carry } from './belly.js';
import { playerReach, magnetPulls, pullJunk } from './magnet.js';
import { isNear, localSpot, moveFrame, nearnessOf } from './planet.js';
import { takeMany } from './regions.js';

/** Each Scoop level picks up one more tier of junk, which opens the next region. */
export const canScoop = (data, save, type) => data.junk.types[type].tier <= save.scoop;

/** The radius of the widest kind of junk. */
export const widestJunk = data => Math.max(...Object.values(data.junk.types).map(type => type.radius));

/** Step: picks up junk in reach, pulls metal with the magnet, and bumps into junk that is too big. Everything is taken off the ground at once, at the end. */
export function collectJunk(data, game, { dt }) {
  const { bodyRadius } = data.bots.player, { pullSpeed, range } = data.upgrades.magnet;
  const reach = playerReach(data, game.save), near = Math.max(reach, range);
  const nearby = nearnessOf(data, near + widestJunk(data)), events = [], taken = [];
  let { junk, player, save } = game;
  for (let i = 0; i < junk.length; i++) {
    let j = junk[i];
    if (!j.alive || !isNear(j.at, player.at, nearby)) continue; // most junk is far away, so that is checked first
    let { x: dx, y: dy } = localSpot(data, player, j.at), d = Math.hypot(dx, dy) || 1;
    if (d > j.r + near) continue;
    const can = canScoop(data, save, j.type), fits = canCarry(data, save, j.type);
    if (can && fits && magnetPulls(data, save, j, d)) {
      j = pullJunk(data, j, player, pullSpeed * dt);
      if (junk === game.junk) junk = junk.slice();
      junk[i] = j;
      ({ x: dx, y: dy } = localSpot(data, player, j.at)); d = Math.hypot(dx, dy) || 1;
    }
    if (!(d < j.r + reach)) continue;
    if (can && fits) {
      const put = carry(data, save, j.type);
      save = put.save;
      taken.push(i);
      events.push({ type: 'collected', at: j.at, value: data.junk.types[j.type].value, kind: j.type }, ...put.events);
    } else {
      events.push(can ? { type: 'bellyFull' } : { type: 'scoopTooSmall', tier: data.junk.types[j.type].tier });
      // Only junk that is too big blocks the way. With a full Belly the player can always walk home.
      const touching = j.r + bodyRadius;
      if (!can && d < touching) player = { ...player, ...moveFrame(data, player, dx - dx / d * touching, dy - dy / d * touching) };
    }
  }
  if (junk !== game.junk || player !== game.player || save !== game.save) game = { ...game, junk, player, save };
  if (!taken.length) return { game, events };
  const after = takeMany(data, game, taken);
  return { game: after.game, events: [...events, ...after.events] };
}
