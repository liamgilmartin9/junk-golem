import { builtWorth } from './factory-net.js';
import { earn, sellsFor } from './earning.js';
import { upgradeCosts } from './ladder.js';
import { regionOpen } from './regions.js';

/* Junk never comes back, so cubes can run out for good. These rules keep enough
   of them for the tool that opens the next junk. */

/** What it takes to open more junk: {cost: of all levels up to that tool, level, region}. Costs 0 when everything left is open. */
export function nextUnlock(data, { regionLeft, save }) {
  const region = data.rusty.regions.findIndex((_, z) => regionLeft[z] > 0 && !regionOpen(data, save, z));
  if (region < 0) return { cost: 0, level: null, region: null };
  const level = data.rusty.regions[region].needsScoop;
  return { cost: upgradeCosts(data, 'scoop').slice(save.scoop, level).reduce((a, b) => a + b, 0), level, region };
}

/** All the cubes the player can surely still get without another upgrade: owned, carried, lying around in open regions, and what was paid for machines and belts, because removing those pays it back. */
export function cubesInReach(data, { regionLeft, save }) {
  const around = regionLeft.reduce((sum, left, region) => sum + (regionOpen(data, save, region) ? left * data.rusty.regions[region].worth : 0), 0);
  return save.cubes + builtWorth(data, save.built) + sellsFor(data, save, save.cargo + save.golemCargo + around);
}

/** How many cubes are missing for the next unlock, even after collecting everything in reach. 0 when there are enough. */
export const cubesMissing = (data, game) => Math.max(0, Math.ceil(nextUnlock(data, game).cost - cubesInReach(data, game) - 1e-6));

/** Step: nobody gets stuck. Someone who sold everything for too little, without ever buying a better sell value, could be left with nothing to collect and too few cubes for the next tool.
    Then the golem finds just what is missing. */
export function helpOut(data, game) {
  const { regionLeft, save } = game;
  if (save.cargo || save.golemCargo || regionLeft.some((left, region) => left > 0 && regionOpen(data, save, region))) return { game, events: [] };
  const cubes = cubesMissing(data, game);
  return cubes ? { game: earn(game, 'hand', cubes, data.cleaning.mostCubes), events: [{ type: 'helpedOut', cubes }] } : { game, events: [] };
}
