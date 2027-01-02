import { canCarry } from './belly.js';
import { biteJunk, canScoop, readyToBite, widestJunk } from './collecting.js';
import { junkNear } from './patches.js';
import { localSpot } from './planet.js';

/* First person: collecting the junk under the crosshair. Walking into junk
   collects it too, with the same rules (collecting.js). */

/** The number of the junk under the crosshair and close enough to collect, or null. look: {yaw, pitch} */
export function aimedJunk(data, game, look) {
  const { aimForgiveness, aimReach, eyeHeight, junkHeight } = data.view3d;
  const cos = Math.cos(look.yaw), sin = Math.sin(look.yaw), slope = Math.tan(look.pitch);
  let best = null, bestMiss = aimForgiveness, bestAhead = Infinity;
  junkNear(data, game, game.player.at, aimReach + widestJunk(data)).forEach(i => {
    const j = game.junk[i];
    const { x: dx, y: dy } = localSpot(data, game.player, j.at);
    if (Math.hypot(dx, dy) > j.r + aimReach) return;
    const ahead = dx * cos + dy * sin, aside = Math.abs(dy * cos - dx * sin);
    // The line of sight passes over the junk between these two distances.
    const half = aside < j.r ? Math.sqrt(j.r * j.r - aside * aside) : 0;
    if (ahead + half <= 0) return; // behind the player
    const a = eyeHeight + Math.max(0, ahead - half) * slope, b = eyeHeight + (ahead + half) * slope;
    // How far the crosshair is from touching it. A little is forgiven, so small junk is easy to aim at.
    const miss = Math.hypot(Math.max(0, aside - j.r), Math.max(0, Math.min(a, b) - junkHeight[j.type], -Math.max(a, b)));
    if (miss < bestMiss || miss === bestMiss && ahead < bestAhead) { best = i; bestMiss = miss; bestAhead = ahead; }
  });
  return best;
}

/** What stops the player from collecting this junk: 'scoopTooSmall', 'bellyFull', or null for nothing. */
export const whyNot = (data, save, type) => !canScoop(data, save, type) ? 'scoopTooSmall' : !canCarry(data, save) ? 'bellyFull' : null;

/** Takes a bite out of piece i, for a tap or click. Tapping faster than the tool bites doesn't help. Returns {game, events}, like the steps in game.js. */
export function collectPiece(data, game, i) {
  if (i === null) return { game, events: [] };
  const { type } = game.junk[i], problem = whyNot(data, game.save, type);
  if (problem) return { game, events: [problem === 'bellyFull' ? { type: problem } : { type: problem, tier: data.junk.types[type].tier }] };
  return readyToBite(game) ? biteJunk(data, { ...game, chew: game.chew - 1 }, i) : { game, events: [] };
}
/** Collects from the junk under the crosshair. */
export const collectAimed = (data, game, look) => collectPiece(data, game, aimedJunk(data, game, look));
