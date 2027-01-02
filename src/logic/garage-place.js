import { BASE_FRAME, moveFrame } from './planet.js';

/* Where the Garage stands at the base, from data/vehicles.json. */

const garageSpots = new WeakMap();
function garagePlaces(data) {
  const { garage } = data.vehicles;
  if (!garageSpots.has(garage)) {
    const at = moveFrame(data, BASE_FRAME, garage.x, garage.y);
    garageSpots.set(garage, { at, shed: moveFrame(data, at, garage.shed.x, garage.shed.y), park: moveFrame(data, at, garage.parkAt.x, garage.parkAt.y) });
  }
  return garageSpots.get(garage);
}
/** The frame in front of the Garage, where it is used. */
export const garagePlace = data => garagePlaces(data).at;
/** The frame of the building itself. */
export const shedPlace = data => garagePlaces(data).shed;
/** Where a new vehicle stands. */
export const parkPlace = data => garagePlaces(data).park;
