import { garagePlace } from './garage-place.js';
import { atGarage } from './garage.js';
import { nearBase } from './looking.js';
import { padProblem, padSpot, padToBuild } from './pads.js';
import { BASE_FRAME, distanceBetween } from './planet.js';
import { vehicleNear } from './riding.js';

/** What E or the Use button does here, or null. Only ever one thing, the nearest: {kind: 'shop' | 'garage' | 'vehicle' (with id) | 'pad' (with region) | 'exit' (with id, while driving)}. */
export function nearestThing(data, game) {
  const { driving } = game.save, found = [], add = (thing, at) => found.push({ thing, away: distanceBetween(data, game.player.at, at) });
  if (driving) return { kind: 'exit', id: driving };
  if (nearBase(data, game)) add({ kind: 'shop' }, BASE_FRAME.at);
  if (atGarage(data, game)) add({ kind: 'garage' }, garagePlace(data).at);
  const vehicle = vehicleNear(data, game), region = padToBuild(data, game);
  if (vehicle) add({ kind: 'vehicle', id: vehicle.id }, game.parked[vehicle.id].at);
  if (region !== null && !padProblem(data, game, region)) add({ kind: 'pad', region }, padSpot(data, region).at);
  return found.sort((a, b) => a.away - b.away)[0]?.thing ?? null;
}
