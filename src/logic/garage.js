import { cubesMissing } from './saving-up.js';
import { freeSpot } from './driving.js';
import { garagePlace, parkPlace } from './garage-place.js';
import { distanceBetween } from './planet.js';
import { trackCost, vehicleKind } from './vehicle-ladder.js';

/* The Garage at the base: building vehicles from found parts and cubes, and making them better. */

export const atGarage = (data, { player }) => distanceBetween(data, player.at, garagePlace(data).at) < data.vehicles.garage.openWithin;

/** The parts of a vehicle, by name, and the ones that were not found yet. */
export const partsFor = (data, id) => Object.keys(data.vehicles.parts).filter(part => data.vehicles.parts[part].for === id);
export const missingParts = (data, save, id) => partsFor(data, id).filter(part => !save.parts.includes(part));

/** Would paying this leave too few cubes for the tool that opens the next junk? */
const tooDear = (data, game, cost) => cubesMissing(data, { ...game, save: { ...game.save, cubes: game.save.cubes - cost } }) > 0;

/** Why this vehicle can't be built now, or null: 'built', 'parts', 'far', 'cubes' or 'saveUp'. */
export function vehicleProblem(data, game, id) {
  const { save } = game, { cost } = vehicleKind(data, id);
  if (save.vehicles[id]) return 'built';
  if (missingParts(data, save, id).length) return 'parts';
  if (!atGarage(data, game)) return 'far';
  if (save.cubes < cost) return 'cubes';
  return tooDear(data, game, cost) ? 'saveUp' : null;
}
/** The game after building it, or null if that isn't possible. It is parked beside the Garage. */
export function buildVehicle(data, game, id) {
  if (vehicleProblem(data, game, id)) return null;
  const { save } = game, { cost, radius } = vehicleKind(data, id), park = parkPlace(data);
  return {
    ...game, parked: { ...game.parked, [id]: { ...freeSpot(data, game, park, 0, radius) ?? park, a: 0 } },
    save: { ...save, cubes: save.cubes - cost, last: id, vehicles: { ...save.vehicles, [id]: { speed: 0, cargo: 0, power: 0, look: { ...data.looks[id].start } } } },
  };
}

/** Why the next level of a track can't be bought, or null: 'notBuilt', 'top', 'cubes' or 'saveUp'. */
export function trackProblem(data, game, id, track) {
  const { save } = game;
  if (!save.vehicles[id]) return 'notBuilt';
  const cost = trackCost(data, save, id, track);
  if (cost === null) return 'top';
  if (save.cubes < cost) return 'cubes';
  return tooDear(data, game, cost) ? 'saveUp' : null;
}
/** The game after buying one level, or null if that isn't possible. */
export function buyTrack(data, game, id, track) {
  if (trackProblem(data, game, id, track)) return null;
  const { save } = game, vehicle = save.vehicles[id];
  return { ...game, save: { ...save, cubes: save.cubes - trackCost(data, save, id, track), vehicles: { ...save.vehicles, [id]: { ...vehicle, [track]: vehicle[track] + 1 } } } };
}
