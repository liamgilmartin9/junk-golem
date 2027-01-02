import { scaleUp } from './old-rusty.js';
import { topLevel, upgradeCosts } from './ladder.js';

/* Until save format 7 a can was worth 1 cube, a region was a few hundred pieces, and there were 4 Scoops. This moves a save from then
   to big numbers. data/oldrusty.json has what things were worth (`format7`). What is left of each pile follows from the pieces that are left,
   when the save is loaded (see loadSave in game.js). */

const sum = list => list.reduce((a, b) => a + b, 0);

/** The same progress in today's numbers. Leaves today's saves, and anything that isn't a save, as they are.
    Each old Scoop is now the big jump that opens the same region. Other upgrades keep their share of the ladder, and are at least good enough for the newest open region.
    Cubes are worth as much as they were next to the price of the next Scoop, and never fewer. What was being carried is sold, so nothing is lost. */
export function toBigNumbers(data, d) {
  if (!d || typeof d !== 'object' || d.pads !== undefined || !Number.isInteger(d.scoop)) return d;
  const { multiplier, scoopCosts, topLevels, values } = data.oldrusty.format7, { crunched = [], golemCarry = 0, golemPieces, golemSpeed = 0, golemTier = 0, ...save } = d;
  if ([d.scoop, d.belly, d.squish, d.wheels, golemTier, golemCarry, golemSpeed].some(n => !(n >= 0))) return d;
  if (d.scoop > topLevels.scoop || d.belly > topLevels.belly || d.squish > topLevels.squish || d.wheels > topLevels.wheels) return d;
  const costs = upgradeCosts(data, 'scoop'), { levelsEach } = data.tools, carried = Array.isArray(d.carried) ? d.carried : [];
  const load = (d.cargo || 0) + (d.golemCargo || 0) + (Array.isArray(crunched) ? sum(crunched) : 0) + sum(carried.map(type => values[type] ?? 0));
  const worthMore = d.scoop < scoopCosts.length ? sum(costs.slice(d.scoop * levelsEach, (d.scoop + 1) * levelsEach)) / scoopCosts[d.scoop] : costs.at(-5) / scoopCosts.at(-1);
  const level = (old, most, id, least) => Math.min(topLevel(data, id), Math.max(scaleUp(old, most, topLevel(data, id)), least));
  return {
    ...save, cubes: Math.min(data.cleaning.mostCubes, Math.round((d.cubes + load * multiplier[d.squish]) * Math.max(1, worthMore))), crumbs: 0,
    scoop: d.scoop * levelsEach, belly: level(d.belly, topLevels.belly, 'belly', d.scoop * 9), squish: level(d.squish, topLevels.squish, 'squish', d.scoop * 7),
    wheels: level(d.wheels, topLevels.wheels, 'wheels', 0), golem: level(golemTier + golemCarry + golemSpeed, topLevels.golemTier + topLevels.golemCarry + topLevels.golemSpeed, 'golem', 0),
    cargo: 0, slots: 0, golemCargo: 0, golemUnits: 0, piles: [], bitten: [], carried: carried.map(() => ''), worths: carried.map(() => 0),
    pads: data.rusty.regions.map(() => 0), boosts: data.rusty.regions.map(() => 0),
  };
}
