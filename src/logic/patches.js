import { layersOf } from './piles.js';
import { BASE_FRAME, distanceBetween, dot, frameTowards, isNear, nearnessOf, unit } from './planet.js';

/* Each region is divided into small patches, built around where its junk really lies, so none is empty.
   A patch is a pile of layers (piles.js), and it is clear when the last one is gone, whoever took it.
     patch: {region, at: its middle, r: how far its junk lies from there, pieces: the numbers of its junk, from the middle outwards, sizes, counts: see piles.js} */

/** Shares `count` patches between piles by how much junk is in each. Every pile gets at least one, and never more than it has junk. */
function sharePatches(piles, count) {
  const shares = piles.map(() => 1);
  for (let left = count - piles.length; left > 0; left--) {
    let best = -1, most = 0;
    piles.forEach((pile, k) => { const each = pile.length / shares[k]; if (shares[k] < pile.length && each > most) { most = each; best = k; } });
    if (best < 0) break;
    shares[best]++;
  }
  return shares;
}

/** Cuts a list of pieces into this many groups of about the same size, each time across its longest side. */
function cut(junk, pieces, count) {
  if (count <= 1) return [pieces];
  const wide = axis => { const all = pieces.map(i => junk[i].at[axis]); return Math.max(...all) - Math.min(...all); };
  const axis = [0, 1, 2].reduce((best, next) => wide(next) > wide(best) ? next : best);
  const sorted = [...pieces].sort((a, b) => junk[a].at[axis] - junk[b].at[axis] || a - b), half = Math.floor(count / 2), at = Math.round(pieces.length * half / count);
  return [...cut(junk, sorted.slice(0, at), half), ...cut(junk, sorted.slice(at), count - half)];
}

/** All patches, for junk as it lies on a new planet. */
export function layoutPatches(data, junk) {
  const { perRegion } = data.cleaning.patches;
  return data.rusty.regions.flatMap(({ piles }, region) => {
    const middles = piles.map(pile => frameTowards(data, BASE_FRAME, pile).at), heaps = middles.map(() => []);
    junk.forEach((j, i) => {
      if (j.region !== region) return;
      heaps[middles.reduce((best, middle, k) => dot(middle, j.at) > dot(middles[best], j.at) ? k : best, 0)].push(i);
    });
    const full = heaps.filter(heap => heap.length), groups = full.length > perRegion ? [full.flat()] : full, shares = sharePatches(groups, perRegion);
    return groups.flatMap((heap, k) => cut(junk, heap, shares[k])).map(pieces => {
      const at = unit([0, 1, 2].map(axis => pieces.reduce((sum, i) => sum + junk[i].at[axis], 0)));
      const away = new Map(pieces.map(i => [i, distanceBetween(data, at, junk[i].at)]));
      return { region, at, r: Math.max(...pieces.map(i => away.get(i) + junk[i].r)), pieces: [...pieces].sort((a, b) => away.get(a) - away.get(b) || a - b), ...layersOf(data, region, pieces.length) };
    });
  });
}

/** How many pieces are left in each patch. */
export const countPatches = (patches, junk) => patches.map(({ pieces }) => pieces.reduce((sum, i) => sum + (junk[i].alive ? 1 : 0), 0));

/** The numbers of all junk on the ground whose middle is closer than `range` to a place. Patches that are too far away are skipped, so this is quick. */
export function junkNear(data, game, at, range) {
  const { farthestFromHome } = data.cleaning.sweep, near = nearnessOf(data, range), found = [];
  game.patches.forEach((patch, p) => {
    if (!game.patchLeft[p] || !isNear(patch.at, at, nearnessOf(data, range + patch.r + farthestFromHome))) return;
    for (const i of patch.pieces) if (game.junk[i].alive && isNear(game.junk[i].at, at, near)) found.push(i);
  });
  return found;
}

/** The last few pieces of a layer. These glow, so they are easy to find. */
export const lastPieces = (data, game) => game.patches.flatMap(({ pieces }, p) => game.patchLeft[p] > 0 && game.patchLeft[p] <= data.cleaning.patches.lastPieces ? pieces.filter(i => game.junk[i].alive) : []);
