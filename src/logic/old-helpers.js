import { startLook } from './looks.js';

/* Until save format 4 the Shop sold up to six helper bots, and the player was a golem with one look.
   The helpers' levels are now the upgrades of the Junk Golem that follows the astronaut. */

/* Six helpers, six golem levels with the same six prices. So everyone gets exactly what they paid for, in this order. */
const ORDER = ['golemTier', 'golemCarry', 'golemSpeed'];

/** Turns helper bots into golem upgrades. Leaves any other save, and an impossible number of helpers, as it is. */
export function helpersToGolem(data, d) {
  const count = ORDER.reduce((sum, id) => sum + data.oldrusty.format7.topLevels[id], 0);
  if (!d || typeof d !== 'object' || !Number.isInteger(d.helpers) || d.helpers < 0 || d.helpers > count) return d;
  const { helpers, ...save } = d;
  let left = helpers;
  for (const id of ORDER) { save[id] = Math.min(left, data.oldrusty.format7.topLevels[id]); left -= save[id]; }
  return save;
}

/** A save from before the astronaut starts with the looks everyone starts with. `made` is 0, so the character creator opens once. */
export const addLooks = (data, d) => d && typeof d === 'object' && d.made === undefined
  ? { ...d, golemCargo: 0, golemPieces: 0, made: 0, look: startLook(data, 'astronaut'), golemLook: startLook(data, 'golem') } : d;
