/* The Belly (called Backpack in the game): how much junk the player can carry. When it is full, the load is crunched into
   one small cube on the player's back, and it is empty again. data.cleaning.pack.cubes is how many of those fit there.
     save.cargo, save.slots: the value and the space of the loose junk in it
     save.crunched: the value of each cube on the player's back */

export const bellyCapacity = (data, save) => data.upgrades.belly.capacity[save.belly];
export const fitsInBelly = (data, save, type) => save.slots + data.junk.types[type].space <= bellyCapacity(data, save);

/** Everything the player carries, loose and crunched, in cubes before the Squisher multiplier. */
export const carriedValue = save => (save.crunched ?? []).reduce((sum, value) => sum + value, save.cargo);

const canCrunch = (data, save) => save.cargo > 0 && save.crunched.length < data.cleaning.pack.cubes;

/** Can the player take this along, if needed after crunching what is in the Belly? */
export const canCarry = (data, save, type) => fitsInBelly(data, save, type) || data.junk.types[type].space <= bellyCapacity(data, save) && canCrunch(data, save);

/** Puts one piece of junk in the Belly. */
export function addToBelly(data, save, type) {
  const { value, space } = data.junk.types[type];
  return { ...save, cargo: save.cargo + value, slots: save.slots + space };
}

/** Turns the load into one cube that is worth just as much. */
const crunch = save => ({ ...save, cargo: 0, slots: 0, crunched: [...save.crunched, save.cargo] });

/** Takes along a piece that canCarry allows, and crunches when the Belly is full. Returns {save, events}. */
export function carry(data, save, type) {
  const before = save.crunched.length;
  if (!fitsInBelly(data, save, type)) save = crunch(save);
  save = addToBelly(data, save, type);
  if (save.slots >= bellyCapacity(data, save) && canCrunch(data, save)) save = crunch(save);
  return { save, events: save.crunched.length > before ? [{ type: 'crunched', cubes: save.crunched.length }] : [] };
}
