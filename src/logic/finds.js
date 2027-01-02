import { seededRandom } from './random.js';

/* Things to find in the junk. For now these are the vehicle parts in data/vehicles.json; life samples can use the same rules later.
   Each lies in one patch of its region, which glints until it is found. It is never pure luck: after `patches` clear patches in
   that region it turns up anyway, whichever patches those were and whoever cleared them.
     save.parts: the names of what was found */

/** Everything there is to find: {name: {region, patches, ...}}. */
const allFinds = data => data.vehicles.parts;
export const findOf = (data, id) => allFinds(data)[id];
/** The names of what lies in a region. */
export const findsIn = (data, region) => Object.keys(allFinds(data)).filter(id => allFinds(data)[id].region === region);

const hidden = new WeakMap();
/** Which patch each find lies in: {name: patch number}. Always the same on the same planet. */
function hidingPlaces(data, patches) {
  if (!hidden.has(patches)) {
    const taken = new Set(), places = {};
    Object.entries(allFinds(data)).forEach(([id, { region }], i) => {
      const free = patches.flatMap((patch, p) => patch.region === region && !taken.has(p) ? [p] : []), random = seededRandom(data.vehicles.findSeed + i);
      if (!free.length) return;
      places[id] = free[Math.floor(random() * free.length)];
      taken.add(places[id]);
    });
    hidden.set(patches, places);
  }
  return hidden.get(patches);
}

/** What glints in the junk now: [{id, patch, region}]. */
export function glintSpots(data, { patches, piles, save }) {
  const places = hidingPlaces(data, patches);
  return Object.keys(places).filter(id => !save.parts.includes(id) && piles[places[id]].layers > 0).map(id => ({ id, patch: places[id], region: findOf(data, id).region }));
}

/** How many more patches of its region until this is found for sure. */
export const patchesToGo = (data, { patches, piles }, id) => { const { patches: after, region } = findOf(data, id); return Math.max(0, after - patches.filter((patch, p) => patch.region === region && piles[p].layers === 0).length); };

/** What was dug up by now but isn't in the save yet. */
export function newFinds(data, game) {
  const places = hidingPlaces(data, game.patches);
  return Object.keys(places).filter(id => !game.save.parts.includes(id) && (game.piles[places[id]].layers === 0 || !patchesToGo(data, game, id)));
}
