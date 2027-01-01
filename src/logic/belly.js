/* The Belly: how much junk the player can carry. */

export const bellyCapacity = (data, save) => data.upgrades.belly.capacity[save.belly];
export const fitsInBelly = (data, save, type) => save.slots + data.junk.types[type].space <= bellyCapacity(data, save);

/** Puts one piece of junk in the Belly. */
export function addToBelly(data, save, type) {
  const { value, space } = data.junk.types[type];
  return { ...save, cargo: save.cargo + value, slots: save.slots + space };
}
