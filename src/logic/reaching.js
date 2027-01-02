import { collectPiece, whyNot } from './aiming.js';
import { widestJunk } from './collecting.js';
import { junkNear } from './patches.js';
import { localSpot } from './planet.js';

/* Third person: collecting the junk in front of the player. In first person the
   crosshair decides instead (aiming.js). The Scoop and Belly rules are the same. */

/** The number of the junk Collect would take, or null. Junk in front of the player comes first, then junk on the side the camera looks to (yaw). Junk that can be collected beats junk that can't, and then the nearest wins. */
export function junkInFront(data, game, yaw) {
  const { aimReach, frontDegrees } = data.view3d, { player, save } = game;
  const widest = Math.cos(frontDegrees * Math.PI / 180);
  let best = null, bestRank = Infinity, bestGap = Infinity;
  junkNear(data, game, player.at, aimReach + widestJunk(data)).forEach(i => {
    const j = game.junk[i], { x: dx, y: dy } = localSpot(data, player, j.at), d = Math.hypot(dx, dy) || 1, gap = d - j.r;
    if (gap > aimReach) return;
    const faces = angle => (dx * Math.cos(angle) + dy * Math.sin(angle)) / d >= widest;
    const side = faces(player.a) ? 0 : faces(yaw) ? 1 : null;
    if (side === null) return;
    const rank = side + (whyNot(data, save, j.type) ? 2 : 0);
    if (rank < bestRank || rank === bestRank && gap < bestGap) { best = i; bestRank = rank; bestGap = gap; }
  });
  return best;
}

/** Collects from that junk, and the player turns to it. Returns {game, events}, like the steps in game.js. */
export function collectInFront(data, game, yaw) {
  const i = junkInFront(data, game, yaw);
  if (i === null || whyNot(data, game.save, game.junk[i].type)) return collectPiece(data, game, i);
  if (game.save.driving) return collectPiece(data, game, i); // a vehicle doesn't turn for it
  const { x, y } = localSpot(data, game.player, game.junk[i].at);
  return collectPiece(data, { ...game, player: { ...game.player, a: Math.atan2(y, x) } }, i);
}
