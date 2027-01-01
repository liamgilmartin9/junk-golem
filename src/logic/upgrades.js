import { cubesMissing, nextUnlock } from './saving-up.js';

/** An upgrade's top level is the number of costs it has. */
export const topLevel = (data, id) => data.upgrades[id].costs.length;
export const upgradeLevel = (save, id) => save[id];

/** The cost of the next level, or null at the top level. */
export const upgradeCost = (data, save, id) => upgradeLevel(save, id) >= topLevel(data, id) ? null : data.upgrades[id].costs[upgradeLevel(save, id)];

export function canBuy(data, save, id) {
  const cost = upgradeCost(data, save, id);
  return cost !== null && save.cubes >= cost;
}

const afterBuying = (data, save, id) => ({ ...save, cubes: save.cubes - upgradeCost(data, save, id), [id]: upgradeLevel(save, id) + 1 });

/** Would buying this leave too few cubes for the upgrade that opens the next junk, with no way to earn them? Returns the upgrade to save up for, or null.
    The first windmill is always fine, because it goes on earning. */
export function saveUpFor(data, { junk, save }, id) {
  const { ids } = nextUnlock(data, save, junk);
  if (upgradeCost(data, save, id) === null || ids.includes(id) || id === 'wind' && !save.wind) return null;
  return cubesMissing(data, afterBuying(data, save, id), junk) > 0 ? ids[0] ?? null : null;
}

/** The game after buying one level, or null if that isn't possible. */
export function buyUpgrade(data, game, id) {
  const { save } = game;
  if (!canBuy(data, save, id) || saveUpFor(data, game, id)) return null;
  return { ...game, save: afterBuying(data, save, id) };
}
