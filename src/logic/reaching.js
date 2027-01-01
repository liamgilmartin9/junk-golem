import { whyNot } from './aiming.js';
import { addToBelly } from './belly.js';
import { takeJunk } from './zones.js';

/* Third person: collecting the junk in front of the golem. In first person the
   crosshair decides instead (aiming.js). The Scoop and Belly rules are the same. */

/** The number of the junk Collect would take, or null. Junk in front of the golem comes first, then junk on the side the camera looks to (yaw). Junk that can be collected beats junk that can't, and then the nearest wins. */
export function junkInFront(data, game, yaw) {
  const { aimReach, frontDegrees } = data.view3d, { golem, save } = game;
  const widest = Math.cos(frontDegrees * Math.PI / 180);
  let best = null, bestRank = Infinity, bestGap = Infinity;
  game.junk.forEach((j, i) => {
    if (!j.alive || Math.abs(j.x - golem.x) > j.r + aimReach) return;
    const dx = j.x - golem.x, dy = j.y - golem.y, d = Math.hypot(dx, dy) || 1, gap = d - j.r;
    if (gap > aimReach) return;
    const faces = angle => (dx * Math.cos(angle) + dy * Math.sin(angle)) / d >= widest;
    const side = faces(golem.a) ? 0 : faces(yaw) ? 1 : null;
    if (side === null) return;
    const rank = side + (whyNot(data, save, j.type) ? 2 : 0);
    if (rank < bestRank || rank === bestRank && gap < bestGap) { best = i; bestRank = rank; bestGap = gap; }
  });
  return best;
}

/** Collects that junk, and the golem turns to it. Returns {game, events}, like the steps in game.js. */
export function collectInFront(data, game, yaw) {
  const i = junkInFront(data, game, yaw);
  if (i === null) return { game, events: [] };
  const { type, x, y } = game.junk[i], { tier, value } = data.junk.types[type], problem = whyNot(data, game.save, type);
  if (problem) return { game, events: [problem === 'bellyFull' ? { type: problem } : { type: problem, tier }] };
  const golem = { ...game.golem, a: Math.atan2(y - game.golem.y, x - game.golem.x) };
  const taken = takeJunk(data, { ...game, golem, save: addToBelly(data, game.save, type) }, i);
  return { game: taken.game, events: [{ type: 'collected', x, y, value }, ...taken.events] };
}
