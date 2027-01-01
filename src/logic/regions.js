import { BASE_FRAME, RADIANS, frameTowards, fromBase, localSpot } from './planet.js';

/* Regions: where they are, which are open, and how clean they are.
   In data/rusty.json a region's `land` is a circle {away, bearing, radius}, or everything outside the
   circles between two bearings from the base {from, to}. All in degrees. */

/** Borders bend a little, so they don't look drawn with a ruler. In degrees, for a direction in degrees. */
export const borderBend = (data, degrees) => data.rusty.borderBend * (Math.sin(3 * degrees * RADIANS) + 0.5 * Math.sin(7 * degrees * RADIANS + 1));

const centers = new WeakMap();
/** The frame in the middle of a round region. Kept, because it is asked for all the time. */
export function regionCenter(data, land) {
  if (!centers.has(land)) centers.set(land, land.away ? frameTowards(data, BASE_FRAME, land) : BASE_FRAME);
  return centers.get(land);
}

/** The number of the region this place is in. */
export function regionAt(data, at) {
  const { regions } = data.rusty, home = fromBase(data, at);
  for (let i = 0; i < regions.length; i++) {
    const { land } = regions[i];
    if (!land.radius) continue;
    const spot = land.away ? fromBase(data, at, regionCenter(data, land)) : home;
    if (spot.away < land.radius + borderBend(data, spot.bearing)) return i;
  }
  const bearing = (home.bearing - borderBend(data, home.away) + 360) % 360;
  return regions.findIndex(({ land }) => !land.radius && (bearing - land.from + 360) % 360 < land.to - land.from);
}

/** A region opens with the Scoop level its junk needs. */
export const regionOpen = (data, save, region) => save.scoop >= data.rusty.regions[region].needsScoop;

/** How many of these pieces are in each region. */
export function countByRegion(data, junk) {
  const counts = data.rusty.regions.map(() => 0);
  junk.forEach(j => counts[j.region]++);
  return counts;
}
export const countLeft = (data, junk) => countByRegion(data, junk.filter(j => j.alive));

/** How clean a region is, from 0 to 1. */
export const cleanFraction = (game, region) => game.regionTotal[region] ? 1 - game.regionLeft[region] / game.regionTotal[region] : 1;

/** The planet's cleaned percent. Rounds down, so 100 means nothing is left. */
export function cleanedPercent(game) {
  const left = game.regionLeft.reduce((a, b) => a + b, 0);
  return Math.floor((1 - left / game.junk.length) * 100);
}

/** Where the landmark seems to stand from here: {x, y} in map units. It really stands at data.rusty.landmark. From far away it
    seems closer than it is, or the planet would hide it. Only very close to the opposite side it sinks out of sight. */
export function landmarkSpot(data, frame) {
  const { landmark, radius } = data.rusty, { realWithin, leastCloser, sinksAfter } = landmark;
  const spot = localSpot(data, frame, frameTowards(data, BASE_FRAME, landmark).at), d = Math.hypot(spot.x, spot.y), away = d / radius / RADIANS;
  if (away <= realWithin) return { ...spot, away };
  const seems = realWithin + (Math.min(away, sinksAfter) - realWithin) * leastCloser + Math.max(0, away - sinksAfter);
  return { x: spot.x * seems / away, y: spot.y * seems / away, away };
}

/** Takes junk piece number i off the ground. It counts as cleaned right away. */
export function takeJunk(data, game, i) {
  const junk = game.junk.slice();
  junk[i] = { ...junk[i], alive: 0 };
  const region = junk[i].region, regionLeft = countLeft(data, junk);
  const next = { ...game, junk, regionLeft };
  if (game.cleared[region] || regionLeft[region] > 0) return { game: next, events: [] };

  next.cleared = game.cleared.map((c, z) => z === region ? 1 : c);
  const events = [{ type: 'regionCleaned', region }];
  if (next.cleared.every(Boolean) && !game.save.done) {
    next.save = { ...game.save, done: 1 };
    events.push({ type: 'planetCleaned' });
  }
  return { game: next, events };
}
