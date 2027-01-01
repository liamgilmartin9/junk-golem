import { localSpot, placeFrom } from './planet.js';

/* The Magnet Arm: a slightly longer reach, and it pulls metal junk closer. */

/** How far the golem reaches, from its middle to the edge of the junk. */
export const golemReach = (data, save) => data.bots.golem.reach + (save.magnet ? data.upgrades.magnet.extraReach : 0);

/** Is this junk metal, inside the magnet's range, and not yet in reach? distance: from the golem's middle to the junk's. */
export function magnetPulls(data, save, junk, distance) {
  return Boolean(save.magnet && data.junk.types[junk.type].metal
    && distance < junk.r + data.upgrades.magnet.range && distance > junk.r + golemReach(data, save) - 2);
}

/** The junk, moved closer to the golem. */
export function pullJunk(data, junk, golem, dt) {
  const { pullSpeed } = data.upgrades.magnet;
  const { x, y } = localSpot(data, golem, junk.at), d = Math.hypot(x, y) || 1, left = 1 - pullSpeed * dt / d;
  return { ...junk, at: placeFrom(data, golem, x * left, y * left) };
}
