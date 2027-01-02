import { cubesMissing } from './saving-up.js';
import { BASE_FRAME, distanceBetween, frameTowards } from './planet.js';
import { regionOpen } from './regions.js';

/* SQUISH pads. The one at the base is there from the start. Every other region has a spot near its entrance for a small one (`pad` in data/rusty.json).
   The player can build it, for good, once one patch of that region is clear. It works just like the one at the base.
     save.pads: for each region, is its pad built? */

const spots = new WeakMap();
/** The frame where a region's pad stands, or null for the region around the base. Kept, because it is asked for all the time. */
export function padSpot(data, region) {
  const { pad } = data.rusty.regions[region];
  if (!pad) return null;
  if (!spots.has(pad)) spots.set(pad, frameTowards(data, BASE_FRAME, pad));
  return spots.get(pad);
}

/** Every pad that works: {at, region: -1 for the base, radius}. */
export const workingPads = (data, save) => [{ at: BASE_FRAME.at, region: -1, radius: data.rusty.base.squishRadius },
  ...data.rusty.regions.flatMap((_, region) => save.pads[region] ? [{ at: padSpot(data, region).at, region, radius: data.cleaning.pads.radius }] : [])];
/** The pad closest to a place. */
export const nearestPad = (data, save, at) => workingPads(data, save).map(pad => ({ ...pad, away: distanceBetween(data, pad.at, at) })).reduce((a, b) => b.away < a.away ? b : a);

/** Has the player cleared a patch here, so that the pad can be built? */
export const padUnlocked = (data, game, region) => Boolean(padSpot(data, region)) && !game.save.pads[region] && regionOpen(data, game.save, region)
  && game.patches.some((patch, p) => patch.region === region && game.piles[p].layers === 0);
/** The region whose pad could be built, or null. The one the player is in comes first. */
export function padToBuild(data, game) {
  const open = data.rusty.regions.map((_, region) => region).filter(region => padUnlocked(data, game, region));
  return open.includes(game.region) ? game.region : open.at(-1) ?? null;
}
export const atPadSpot = (data, game, region) => distanceBetween(data, game.player.at, padSpot(data, region).at) < data.cleaning.pads.buildWithin;

/** Why the player can't build this pad now, or null: 'locked', 'far', 'cubes' or 'saveUp'. */
export function padProblem(data, game, region) {
  const { cost } = data.rusty.regions[region].pad ?? {};
  if (!padUnlocked(data, game, region)) return 'locked';
  if (!atPadSpot(data, game, region)) return 'far';
  if (game.save.cubes < cost) return 'cubes';
  return cubesMissing(data, { ...game, save: { ...game.save, cubes: game.save.cubes - cost } }) > 0 ? 'saveUp' : null;
}
/** The game after building it, or null if that isn't possible. */
export function buildPad(data, game, region) {
  if (padProblem(data, game, region)) return null;
  const { save } = game;
  return { ...game, save: { ...save, cubes: save.cubes - data.rusty.regions[region].pad.cost, pads: save.pads.map((built, z) => z === region ? 1 : built) } };
}
