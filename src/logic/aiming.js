import { addToBelly, fitsInBelly } from './belly.js';
import { canScoop } from './collecting.js';
import { takeJunk } from './zones.js';

/* First person: collecting the junk under the crosshair. Walking into junk
   collects it too, with the same rules (collecting.js). */

/** The number of the junk under the crosshair and close enough to collect, or null. look: {yaw, pitch} */
export function aimedJunk(data, game, look) {
  const { aimForgiveness, aimReach, eyeHeight, junkHeight } = data.view3d;
  const cos = Math.cos(look.yaw), sin = Math.sin(look.yaw), slope = Math.tan(look.pitch);
  let best = null, bestMiss = aimForgiveness, bestAhead = Infinity;
  game.junk.forEach((j, i) => {
    const dx = j.x - game.golem.x, dy = j.y - game.golem.y;
    if (!j.alive || Math.hypot(dx, dy) > j.r + aimReach) return;
    const ahead = dx * cos + dy * sin, aside = Math.abs(dy * cos - dx * sin);
    // The line of sight passes over the junk between these two distances.
    const half = aside < j.r ? Math.sqrt(j.r * j.r - aside * aside) : 0;
    if (ahead + half <= 0) return; // behind the golem
    const a = eyeHeight + Math.max(0, ahead - half) * slope, b = eyeHeight + (ahead + half) * slope;
    // How far the crosshair is from touching it. A little is forgiven, so small junk is easy to aim at.
    const miss = Math.hypot(Math.max(0, aside - j.r), Math.max(0, Math.min(a, b) - junkHeight[j.type], -Math.max(a, b)));
    if (miss < bestMiss || miss === bestMiss && ahead < bestAhead) { best = i; bestMiss = miss; bestAhead = ahead; }
  });
  return best;
}

/** What stops the golem from collecting this junk: 'scoopTooSmall', 'bellyFull', or null for nothing. */
export const whyNot = (data, save, type) => !canScoop(data, save, type) ? 'scoopTooSmall' : !fitsInBelly(data, save, type) ? 'bellyFull' : null;

/** Collects the junk under the crosshair. Returns {game, events}, like the steps in game.js. */
export function collectAimed(data, game, look) {
  const i = aimedJunk(data, game, look);
  if (i === null) return { game, events: [] };
  const { type, x, y } = game.junk[i], { tier, value } = data.junk.types[type], problem = whyNot(data, game.save, type);
  if (problem) return { game, events: [problem === 'bellyFull' ? { type: problem } : { type: problem, tier }] };
  const taken = takeJunk(data, { ...game, save: addToBelly(data, game.save, type) }, i);
  return { game: taken.game, events: [{ type: 'collected', x, y, value }, ...taken.events] };
}
