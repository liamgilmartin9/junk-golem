import { localSpot, placeFrom } from './planet.js';

/* The Magnet Arm: a slightly longer reach, and it pulls metal junk closer. */

/** How far the player reaches, from its middle to the edge of the junk. */
export const playerReach = (data, save) => data.bots.player.reach + (save.magnet ? data.upgrades.magnet.extraReach : 0);

/** Is this junk metal, inside the magnet's range, and not yet in reach? distance: from the player's middle to the junk's. */
export function magnetPulls(data, save, junk, distance) {
  return Boolean(save.magnet && data.junk.types[junk.type].metal
    && distance < junk.r + data.upgrades.magnet.range && distance > junk.r + playerReach(data, save) - 2);
}

/** The junk, moved closer to the player. */
export function pullJunk(data, junk, player, dt) {
  const { pullSpeed } = data.upgrades.magnet;
  const { x, y } = localSpot(data, player, junk.at), d = Math.hypot(x, y) || 1, left = 1 - pullSpeed * dt / d;
  return { ...junk, at: placeFrom(data, player, x * left, y * left) };
}
