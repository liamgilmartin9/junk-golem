import { topLevel, upgradeCosts } from './ladder.js';
import { cubesMissing, nextUnlock } from './saving-up.js';

export const upgradeLevel = (save, id) => save[id];

/** The cost of the next level, or null at the top level. */
export const upgradeCost = (data, save, id) => upgradeLevel(save, id) >= topLevel(data, id) ? null : upgradeCosts(data, id)[upgradeLevel(save, id)];

export function canBuy(data, save, id) {
  const cost = upgradeCost(data, save, id);
  return cost !== null && save.cubes >= cost;
}

const afterBuying = (data, save, id) => ({ ...save, cubes: save.cubes - upgradeCost(data, save, id), [id]: upgradeLevel(save, id) + 1 });

/** Would buying this leave too few cubes for the tool that opens the next junk, with no way to earn them? Returns the upgrade to save up for, or null.
    What brings the tool closer is always fine: a better sell value can make the junk that is left worth more than it costs. So is the first windmill, because it goes on earning. */
export function saveUpFor(data, game, id) {
  const { save } = game;
  if (upgradeCost(data, save, id) === null || !nextUnlock(data, game).cost || id === 'scoop' || id === 'wind' && !save.wind) return null;
  const missing = cubesMissing(data, { ...game, save: afterBuying(data, save, id) });
  return missing > 0 && missing >= cubesMissing(data, game) ? 'scoop' : null;
}

/** The game after buying one level, or null if that isn't possible. */
export function buyUpgrade(data, game, id) {
  const { save } = game;
  if (!canBuy(data, save, id) || saveUpFor(data, game, id)) return null;
  return { ...game, save: afterBuying(data, save, id) };
}

/** Buys as many levels as there are cubes for. Returns {game, levels, cost}. A new tool is a moment of its own, so it stops there. */
export function buyMax(data, game, id) {
  let levels = 0;
  const cubes = game.save.cubes;
  for (let next = buyUpgrade(data, game, id); next && levels < topLevel(data, id); next = buyUpgrade(data, game, id)) {
    game = next; levels++;
    if (id === 'scoop' && game.save.scoop % data.tools.levelsEach === 0) break;
  }
  return { game, levels, cost: cubes - game.save.cubes };
}

/** What the buy button on the main screen offers, or null: the level that brings a new tool, or else the cheapest level there are cubes for. */
export function bestBuy(data, game) {
  const open = Object.keys(data.upgrades).filter(id => id !== 'steps' && canBuy(data, game.save, id) && !saveUpFor(data, game, id));
  if (open.includes('scoop') && (game.save.scoop + 1) % data.tools.levelsEach === 0) return 'scoop';
  return open.reduce((best, id) => best === null || upgradeCost(data, game.save, id) < upgradeCost(data, game.save, best) ? id : best, null);
}
