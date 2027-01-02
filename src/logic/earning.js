import { sellValue } from './ladder.js';

/** The game with these cubes, and a note of who made them: 'hand' (the player and their golem), 'machines' or 'windmills'. There is a highest number of cubes, so every sum stays exact. */
export const earn = (game, who, cubes, most = Infinity) => ({ ...game, save: { ...game.save, cubes: Math.min(most, game.save.cubes + cubes) }, earned: { ...game.earned, [who]: (game.earned?.[who] ?? 0) + cubes } });

/** What junk of this worth sells for, in cubes. Not rounded. */
export const sellsFor = (data, save, worth) => worth * sellValue(data, save) / data.cleaning.worth.junkPerCube;

/** SQUISH: junk of this worth becomes cubes. Part of a cube is kept as crumbs (hundredths) until they make a whole one, so nothing is lost or gained by selling little by little. Returns {game, cubes}. */
export function sell(data, game, who, worth) {
  const exact = sellsFor(data, game.save, worth) + game.save.crumbs / 100, cubes = Math.floor(exact + 1e-6);
  return { game: earn({ ...game, save: { ...game.save, crumbs: Math.min(99, Math.max(0, Math.round((exact - cubes) * 100))) } }, who, cubes, data.cleaning.mostCubes), cubes };
}
/** Notes junk that was just picked up, for the income on the screen. */
export const gather = (data, game, worth) => ({ ...game, gathered: (game.gathered ?? 0) + sellsFor(data, game.save, worth) });
