import { powerOfUpgrade } from './ladder.js';
import { bedTimes, ownedVehicles } from './vehicle-ladder.js';

/* The Belly (called Backpack in the game): how much junk the player can carry. When it is full, the load is crunched into
   one small cube on the player's back, and there is room again. data.cleaning.pack.cubes is how many of those fit there.
     save.slots: how much junk is in it, loose and in cubes
     save.cargo: what that junk is worth. Junk from later regions is worth more, see `worth` in data/rusty.json */

/** How much fits before it is crunched. */
export const bellyCapacity = (data, save, level) => Math.round(powerOfUpgrade(data, save, 'belly', level));
/** How much fits in all, with the cubes, and while driving with the bed of the vehicle. */
export const carryLimit = (data, save) => Math.round(bellyCapacity(data, save) * (data.cleaning.pack.cubes + 1) * bedTimes(data, save));
/** The most that can have been picked up. Someone who gets out with a full bed carries more than fits on foot, until it is sold. */
export const mostCarried = (data, save) => Math.max(...['', ...ownedVehicles(save)].map(driving => carryLimit(data, { ...save, driving })));
export const roomLeft = (data, save) => Math.max(0, carryLimit(data, save) - save.slots);

/** How many crunched cubes are on the player's back. */
export const cubesOnBack = (data, save) => Math.min(data.cleaning.pack.cubes, Math.floor(save.slots / bellyCapacity(data, save)));
/** How much loose junk is in the Backpack. */
export const looseJunk = (data, save) => Math.min(bellyCapacity(data, save), save.slots - cubesOnBack(data, save) * bellyCapacity(data, save));

/** Can the player take anything along? */
export const canCarry = (data, save) => roomLeft(data, save) > 0;

/** Puts this much junk from a region in the Backpack. Returns {save, events}. */
export function carry(data, save, units, region) {
  const before = cubesOnBack(data, save);
  save = { ...save, slots: save.slots + units, cargo: save.cargo + units * data.rusty.regions[region].worth };
  const cubes = cubesOnBack(data, save);
  return { save, events: cubes > before ? [{ type: 'crunched', cubes }] : [] };
}
