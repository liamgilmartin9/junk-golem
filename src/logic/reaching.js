import { whyNot } from './aiming.js';
import { carry } from './belly.js';
import { widestJunk } from './collecting.js';
import { isNear, localSpot, nearnessOf } from './planet.js';
import { takeJunk } from './regions.js';

/* Third person: collecting the junk in front of the player. In first person the
   crosshair decides instead (aiming.js). The Scoop and Belly rules are the same. */

/** The number of the junk Collect would take, or null. Junk in front of the player comes first, then junk on the side the camera looks to (yaw). Junk that can be collected beats junk that can't, and then the nearest wins. */
export function junkInFront(data, game, yaw) {
  const { aimReach, frontDegrees } = data.view3d, { player, save } = game;
  const widest = Math.cos(frontDegrees * Math.PI / 180);
  const nearby = nearnessOf(data, aimReach + widestJunk(data));
  let best = null, bestRank = Infinity, bestGap = Infinity;
  game.junk.forEach((j, i) => {
    if (!j.alive || !isNear(j.at, player.at, nearby)) return;
    const { x: dx, y: dy } = localSpot(data, player, j.at), d = Math.hypot(dx, dy) || 1, gap = d - j.r;
    if (gap > aimReach) return;
    const faces = angle => (dx * Math.cos(angle) + dy * Math.sin(angle)) / d >= widest;
    const side = faces(player.a) ? 0 : faces(yaw) ? 1 : null;
    if (side === null) return;
    const rank = side + (whyNot(data, save, j.type) ? 2 : 0);
    if (rank < bestRank || rank === bestRank && gap < bestGap) { best = i; bestRank = rank; bestGap = gap; }
  });
  return best;
}

/** Collects that junk, and the player turns to it. Returns {game, events}, like the steps in game.js. */
export function collectInFront(data, game, yaw) {
  const i = junkInFront(data, game, yaw);
  if (i === null) return { game, events: [] };
  const { type, at } = game.junk[i], { x, y } = localSpot(data, game.player, at), { tier, value } = data.junk.types[type], problem = whyNot(data, game.save, type);
  if (problem) return { game, events: [problem === 'bellyFull' ? { type: problem } : { type: problem, tier }] };
  const player = { ...game.player, a: Math.atan2(y, x) };
  const put = carry(data, game.save, type), taken = takeJunk(data, { ...game, player, save: put.save }, i);
  return { game: taken.game, events: [{ type: 'collected', at, value, kind: type }, ...put.events, ...taken.events] };
}
