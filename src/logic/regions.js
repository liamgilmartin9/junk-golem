import { newFinds } from './finds.js';
import { pileWith, topPieces } from './piles.js';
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

/** A region opens with the tool power its junk needs. */
export const regionOpen = (data, save, region) => save.scoop >= data.rusty.regions[region].needsScoop;

/** How clean a region is, from 0 to 1. */
export const cleanFraction = (game, region) => game.regionTotal[region] ? 1 - game.regionLeft[region] / game.regionTotal[region] : 1;

/** How clean the whole planet is, from 0 to 1. Like the regions it counts junk, not pieces, so the last region is most of it. */
export function planetFraction(game) {
  const sum = list => list.reduce((a, b) => a + b, 0), left = sum(game.regionLeft);
  return left ? Math.min(1 - Number.EPSILON, 1 - left / sum(game.regionTotal)) : 1;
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

/** Takes bites out of pieces of junk, all in one go. bites: [{i: the piece, most: how much junk at most}]. It counts as cleaned right away.
    A bite that is bigger than the piece goes on into the layers below it. Returns {game, events, got: [{i, units, gone: is that piece gone?}]}.
    The events say which layers, patches, milestones and regions that finished. The last patch of a region is not announced, because then the region is.
    Everyone who takes junk does it here, so parts are found whoever digs them up. */
export function takeBites(data, game, bites) {
  const junk = game.junk.slice(), regionLeft = game.regionLeft.slice(), patchLeft = game.patchLeft.slice(), piles = game.piles.slice(), touched = new Set(), got = [];
  for (const { i, most } of bites) {
    const { alive, left, patch, region } = junk[i];
    if (!alive || !(most >= 1)) continue;
    const here = Math.min(left, most), deeper = Math.min(piles[patch].below, most - here), gone = here === left;
    junk[i] = { ...junk[i], left: left - here, alive: gone ? 0 : 1 };
    if (deeper) piles[patch] = { ...piles[patch], below: piles[patch].below - deeper };
    if (gone) patchLeft[patch]--;
    regionLeft[region] -= here + deeper;
    touched.add(patch);
    got.push({ i, units: here + deeper, gone });
  }
  const next = { ...game, junk, regionLeft, patchLeft, piles }, events = [], regions = new Set();
  for (const patch of touched) {
    const { at, region } = game.patches[patch];
    regions.add(region);
    if (patchLeft[patch] > 0) continue;
    const { below, layers } = piles[patch];
    piles[patch] = pileWith(game.patches[patch], below, layers - 1);
    if (!below) {
      if (regionLeft[region] > 0) events.push({ type: 'patchCleared', patch, region, at, percent: Math.floor(cleanFraction(next, region) * 100) });
      const found = newFinds(data, next);
      if (found.length) next.save = { ...next.save, parts: [...next.save.parts, ...found] };
      for (const part of found) events.push({ type: 'partFound', part, region, at });
      continue;
    }
    const rising = topPieces(game.patches[patch], piles[patch]);
    for (const [i, left] of rising) { const { home, ...piece } = junk[i]; junk[i] = { ...piece, at: home ?? piece.at, alive: 1, left }; }
    patchLeft[patch] = rising.length;
    events.push({ type: 'layerCleared', patch, region, at, layers: piles[patch].layers });
  }

  for (const region of regions) {
    const { milestones } = data.cleaning, before = next.save.boosts[region], share = cleanFraction(next, region);
    let reached = before;
    while (reached < milestones.length && share * 100 >= milestones[reached].percent) events.push({ type: 'milestone', region, ...milestones[reached++] });
    if (reached > before) next.save = { ...next.save, boosts: next.save.boosts.map((n, z) => z === region ? reached : n) };
  }
  const finished = [...regions].filter(region => !game.cleared[region] && regionLeft[region] === 0);
  if (!finished.length) return { game: next, events, got };

  next.cleared = game.cleared.map((c, z) => finished.includes(z) ? 1 : c);
  for (const region of finished) events.push({ type: 'regionCleaned', region });
  if (next.cleared.every(Boolean) && !game.save.done) {
    next.save = { ...next.save, done: 1 };
    events.push({ type: 'planetCleaned' });
  }
  return { game: next, events, got };
}
