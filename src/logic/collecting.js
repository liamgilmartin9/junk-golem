import { addToBelly, fitsInBelly } from './belly.js';
import { golemReach, magnetPulls, pullJunk } from './magnet.js';
import { takeJunk } from './zones.js';

/** Each Scoop level picks up one more tier of junk, which opens the next zone. */
export const canScoop = (data, save, type) => data.junk.types[type].tier <= save.scoop;

/** Step: picks up junk in reach, pulls metal with the magnet, and bumps into junk that is too big. */
export function collectJunk(data, game, { dt }) {
  const { bodyRadius } = data.bots.golem;
  const reach = golemReach(data, game.save), near = Math.max(reach, data.upgrades.magnet.range);
  const events = [];
  for (let i = 0; i < game.junk.length; i++) {
    let j = game.junk[i];
    if (!j.alive || Math.abs(j.x - game.golem.x) > j.r + near) continue; // most junk is far away, so that is checked first
    let dx = j.x - game.golem.x, dy = j.y - game.golem.y, d = Math.hypot(dx, dy) || 1;
    if (d > j.r + near) continue;
    const can = canScoop(data, game.save, j.type), fits = fitsInBelly(data, game.save, j.type);
    if (can && fits && magnetPulls(data, game.save, j, d)) {
      j = pullJunk(data, j, game.golem, dt);
      const junk = game.junk.slice(); junk[i] = j;
      game = { ...game, junk };
      dx = j.x - game.golem.x; dy = j.y - game.golem.y; d = Math.hypot(dx, dy) || 1;
    }
    if (!(d < j.r + reach)) continue;
    if (can && fits) {
      events.push({ type: 'collected', x: j.x, y: j.y, value: data.junk.types[j.type].value });
      const taken = takeJunk(data, { ...game, save: addToBelly(data, game.save, j.type) }, i);
      game = taken.game;
      events.push(...taken.events);
    } else {
      events.push(can ? { type: 'bellyFull' } : { type: 'scoopTooSmall', tier: data.junk.types[j.type].tier });
      // Only junk that is too big blocks the way. With a full Belly the golem can always walk home.
      const touching = j.r + bodyRadius;
      if (!can && d < touching) game = { ...game, golem: { ...game.golem, x: j.x - dx / d * touching, y: j.y - dy / d * touching } };
    }
  }
  return { game, events };
}
