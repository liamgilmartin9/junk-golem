import { addToBelly, fitsInBelly } from './belly.js';
import { playerReach, magnetPulls, pullJunk } from './magnet.js';
import { isNear, localSpot, moveFrame, nearnessOf } from './planet.js';
import { takeJunk } from './regions.js';

/** Each Scoop level picks up one more tier of junk, which opens the next region. */
export const canScoop = (data, save, type) => data.junk.types[type].tier <= save.scoop;

/** The radius of the widest kind of junk. */
export const widestJunk = data => Math.max(...Object.values(data.junk.types).map(type => type.radius));

/** Step: picks up junk in reach, pulls metal with the magnet, and bumps into junk that is too big. */
export function collectJunk(data, game, { dt }) {
  const { bodyRadius } = data.bots.player;
  const reach = playerReach(data, game.save), near = Math.max(reach, data.upgrades.magnet.range);
  const nearby = nearnessOf(data, near + widestJunk(data)), events = [];
  for (let i = 0; i < game.junk.length; i++) {
    let j = game.junk[i];
    if (!j.alive || !isNear(j.at, game.player.at, nearby)) continue; // most junk is far away, so that is checked first
    let { x: dx, y: dy } = localSpot(data, game.player, j.at), d = Math.hypot(dx, dy) || 1;
    if (d > j.r + near) continue;
    const can = canScoop(data, game.save, j.type), fits = fitsInBelly(data, game.save, j.type);
    if (can && fits && magnetPulls(data, game.save, j, d)) {
      j = pullJunk(data, j, game.player, dt);
      const junk = game.junk.slice(); junk[i] = j;
      game = { ...game, junk };
      ({ x: dx, y: dy } = localSpot(data, game.player, j.at)); d = Math.hypot(dx, dy) || 1;
    }
    if (!(d < j.r + reach)) continue;
    if (can && fits) {
      events.push({ type: 'collected', at: j.at, value: data.junk.types[j.type].value });
      const taken = takeJunk(data, { ...game, save: addToBelly(data, game.save, j.type) }, i);
      game = taken.game;
      events.push(...taken.events);
    } else {
      events.push(can ? { type: 'bellyFull' } : { type: 'scoopTooSmall', tier: data.junk.types[j.type].tier });
      // Only junk that is too big blocks the way. With a full Belly the player can always walk home.
      const touching = j.r + bodyRadius;
      if (!can && d < touching) game = { ...game, player: { ...game.player, ...moveFrame(data, game.player, dx - dx / d * touching, dy - dy / d * touching) } };
    }
  }
  return { game, events };
}
