import { distanceBetween, localSpot, placeFrom } from './planet.js';
import { playerRadius } from './vehicle-ladder.js';

/* The Magnet Arm: a slightly longer reach, and it pulls metal junk closer. */

/** How far the player reaches, from its middle to the edge of the junk. In a vehicle that is at least to its edge. */
export const playerReach = (data, save) => Math.max(data.bots.player.reach, save.driving ? playerRadius(data, save) : 0) + (save.magnet ? data.upgrades.magnet.extraReach : 0);

/** Is this junk metal, inside the magnet's range, and not yet in reach? distance: from the player's middle to the junk's. */
export function magnetPulls(data, save, junk, distance) {
  return Boolean(save.magnet && data.junk.types[junk.type].metal
    && distance < junk.r + data.upgrades.magnet.range && distance > junk.r + playerReach(data, save) - 2);
}

/** The junk, this much closer to the player. `home` is where it lay at first, so the next layer and a new game can put it back there. It never goes far from it. */
export function pullJunk(data, junk, player, step) {
  const { x, y } = localSpot(data, player, junk.at), d = Math.hypot(x, y) || 1, left = 1 - step / d;
  const at = placeFrom(data, player, x * left, y * left), home = junk.home ?? junk.at;
  return distanceBetween(data, at, home) > data.cleaning.sweep.farthestFromHome ? junk : { ...junk, at, home };
}
