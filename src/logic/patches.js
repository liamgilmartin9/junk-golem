import { BASE_FRAME, distanceBetween, dot, frameTowards, unit } from './planet.js';

/* Each region is divided into small patches, built around where its junk really lies, so none is empty.
   A patch is clear when all its junk is gone, whoever took it. That follows from the junk that is left, so saves don't mention patches.
     patch: {region, at: its middle, r: how far its junk lies from there, pieces: the numbers of its junk} */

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
      return { region, at, r: Math.max(...pieces.map(i => distanceBetween(data, at, junk[i].at) + junk[i].r)), pieces };
    });
  });
}

/** How many pieces are left in each patch. */
export const countPatches = (patches, junk) => patches.map(({ pieces }) => pieces.reduce((sum, i) => sum + (junk[i].alive ? 1 : 0), 0));

/** The last few pieces of patches that are nearly clear. These glow, so they are easy to find. */
export const lastPieces = (data, game) => game.patches.flatMap(({ pieces }, p) => game.patchLeft[p] > 0 && game.patchLeft[p] <= data.cleaning.patches.lastPieces ? pieces.filter(i => game.junk[i].alive) : []);
