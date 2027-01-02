import { carriedValue } from './belly.js';
import { builtWorth } from './factory-net.js';

/* Junk never comes back, so cubes can run out for good. These rules keep enough
   of them for the upgrade that opens the next junk. */

/** What it takes to collect more kinds of junk: {cost, ids: the upgrades it needs}. Costs 0 when everything left can be collected. */
export function nextUnlock(data, save, junk) {
  const { belly, scoop } = data.upgrades;
  let best = null;
  for (const type of new Set(junk.filter(j => j.alive).map(j => j.type))) {
    const { space, tier } = data.junk.types[type], fits = belly.capacity.findIndex(capacity => capacity >= space);
    const scoops = scoop.costs.slice(save.scoop, tier), bellies = belly.costs.slice(save.belly, Math.max(save.belly, fits));
    const cost = [...scoops, ...bellies].reduce((a, b) => a + b, 0);
    if (cost && (!best || cost < best.cost)) best = { cost, ids: [...scoops.length ? ['scoop'] : [], ...bellies.length ? ['belly'] : []] };
  }
  return best ?? { cost: 0, ids: [] };
}

/** All the cubes the player can surely still get without another upgrade: owned, carried, lying around, and what was paid for machines and belts, because removing those pays it back.
    To be on the safe side, a region with junk that can't be collected doesn't count, and neither do the ones after it. */
export function cubesInReach(data, save, junk) {
  const capacity = data.upgrades.belly.capacity[save.belly], { types } = data.junk, left = junk.filter(j => j.alive);
  const blocked = Math.min(...left.filter(({ type }) => types[type].tier > save.scoop || types[type].space > capacity).map(j => j.region));
  const around = left.reduce((sum, { type, region }) => sum + (region < blocked ? types[type].value : 0), 0);
  return save.cubes + builtWorth(data, save.built) + (carriedValue(save) + around) * data.upgrades.squish.multiplier[save.squish];
}

/** How many cubes are missing for the next unlock, even after collecting everything in reach. 0 when there are enough. */
export const cubesMissing = (data, save, junk) => Math.max(0, Math.ceil(nextUnlock(data, save, junk).cost - cubesInReach(data, save, junk)));
