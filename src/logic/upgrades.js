import { addHelpers } from './helpers.js';

/* What each upgrade is called in a save, when that is not its name in data/upgrades.json. */
const SAVED_AS = { helper: 'helpers' };

/** An upgrade's top level is the number of costs it has. */
export const topLevel = (data, id) => data.upgrades[id].costs.length;
export const upgradeLevel = (save, id) => save[SAVED_AS[id] ?? id];

/** The cost of the next level, or null at the top level. */
export const upgradeCost = (data, save, id) => upgradeLevel(save, id) >= topLevel(data, id) ? null : data.upgrades[id].costs[upgradeLevel(save, id)];

export function canBuy(data, save, id) {
  const cost = upgradeCost(data, save, id);
  return cost !== null && save.cubes >= cost;
}

/** The game after buying one level, or null if that isn't possible. */
export function buyUpgrade(data, game, id) {
  const { save } = game;
  if (!canBuy(data, save, id)) return null;
  const bought = { ...save, cubes: save.cubes - upgradeCost(data, save, id), [SAVED_AS[id] ?? id]: upgradeLevel(save, id) + 1 };
  return addHelpers(data, { ...game, save: bought });
}
