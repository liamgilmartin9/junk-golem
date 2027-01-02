import { carriedValue } from './belly.js';
import { earn } from './earning.js';
import { BASE_FRAME, distanceBetween } from './planet.js';

/* SQUISH: junk becomes cubes. */

/** Cubes for a load of junk: its value times the Squisher multiplier, rounded, at least 1. */
export const squishPayout = (data, save, value) => Math.max(1, Math.round(value * data.upgrades.squish.multiplier[save.squish]));

/** Step: standing on the SQUISH pad turns everything the player carries into cubes. */
export function squishAtBase(data, game) {
  const { base } = data.rusty, { player, save } = game;
  const onPad = distanceBetween(data, player.at, BASE_FRAME.at) < base.squishRadius;
  if (!onPad || !(carriedValue(save) > 0)) return { game, events: [] };
  const cubes = squishPayout(data, save, carriedValue(save));
  return {
    game: earn({ ...game, save: { ...save, cargo: 0, slots: 0, crunched: [] } }, 'hand', cubes),
    events: [{ type: 'squished', cubes }],
  };
}
