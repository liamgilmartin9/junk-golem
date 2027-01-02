/* What vehicles can do. data/vehicles.json has the numbers. Each has three upgrade tracks:
     speed: how fast it goes, cargo: its bed or tank, power: what makes it special (the rover's boost)
   A track gives `start`, and every level adds `each` or multiplies by `times`. The first level costs `first` cubes, and each next one `grows` times as much.
     save.vehicles: {name: {speed, cargo, power: levels, look}} for the ones that were built. save.driving: the one the player sits in, or '' */

export const vehicleKind = (data, id) => data.vehicles.kinds[id];
export const ownedVehicles = save => Object.keys(save.vehicles);

/** The cost of the next level, or null at the top level. */
export function trackCost(data, save, id, track) {
  const { costs: { first, grows }, levels } = vehicleKind(data, id).tracks[track], level = save.vehicles[id][track];
  return level >= levels ? null : Math.round(Number((first * grows ** level).toPrecision(2)));
}
/** What a track gives at its level, or at another one. */
export function trackPower(data, save, id, track, level = save.vehicles[id][track]) {
  const { each, start, times } = vehicleKind(data, id).tracks[track];
  return times ? start * times ** level : start + each * level;
}
/** How much a track changes the way the vehicle looks, from 0 to 3. */
export const trackLooks = (data, save, id, track) => Math.floor(3 * save.vehicles[id][track] / vehicleKind(data, id).tracks[track].levels);

/** Its speed in map units a second, without the boost. */
export const topSpeed = (data, save, id) => trackPower(data, save, id, 'speed');
/** How many times as much can be carried in this vehicle. 1 on foot. */
export const bedTimes = (data, save, id = save.driving) => id ? 1 + trackPower(data, save, id, 'cargo') : 1;
/** How wide the player is, from the middle: wider in a vehicle. */
export const playerRadius = (data, save) => save.driving ? vehicleKind(data, save.driving).radius : data.bots.player.bodyRadius;
