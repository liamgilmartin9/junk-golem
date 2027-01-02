/* Every patch is a pile of a few layers on top of each other. Only the top one can be seen and collected, so there is never more on the ground
   than in the first layer. When it is gone, the next one rises up: fewer pieces, closer to the middle, with more ground showing.
   Each piece holds a lot of junk, and every bite takes as much as the tool is strong enough for. What a strong tool can take on top of the piece itself
   comes from the layers below, so later it skips whole layers.
     patch.sizes: how much junk each layer starts with, and patch.counts: in how many pieces. Both count from the last layer, 1, to the first one.
     pile: {layers: how many are left, upper: how much was in the top one when it rose, below: how much is left under it}. In game.piles, one for each patch.
     junk[i].left: how much is left in that piece */

/** The layers of a patch with this many pieces: {sizes, counts}. */
export function layersOf(data, region, pieces) {
  const { junkPerPiece, layers } = data.rusty.regions[region], { lastShare } = data.cleaning.layers;
  const counts = [0], all = pieces * junkPerPiece;
  for (let n = 1; n <= layers; n++) counts.push(Math.max(1, Math.round(pieces * (layers > 1 ? lastShare + (1 - lastShare) * (n - 1) / (layers - 1) : 1))));
  const total = counts.reduce((a, b) => a + b, 0), sizes = counts.map(count => Math.floor(all * count / total));
  sizes[layers] += all - sizes.reduce((a, b) => a + b, 0);
  return { counts, sizes };
}
const under = (sizes, layers) => sizes.slice(1, layers).reduce((a, b) => a + b, 0);

/** A pile nobody touched yet. */
export const fullPile = ({ sizes }) => ({ layers: sizes.length - 1, upper: sizes.at(-1), below: under(sizes, sizes.length - 1) });
export const EMPTY_PILE = { layers: 0, upper: 0, below: 0 };

/** A pile with this much junk left and at most this many layers. */
export function pileWith({ sizes }, left, most = sizes.length - 1) {
  if (left <= 0) return EMPTY_PILE;
  let layers = 1;
  while (layers < most && under(sizes, layers + 1) < left) layers++;
  const below = Math.min(under(sizes, layers), left - 1);
  return { layers, upper: left - below, below };
}

/** How much is in each piece of the top layer: [piece number, junk]. The pieces in a patch are listed from the middle outwards. */
export function topPieces({ counts, pieces }, { layers, upper }) {
  const count = Math.min(upper, counts[layers] ?? 0), each = Math.floor(upper / count), more = upper % count;
  return pieces.slice(0, count).map((i, k) => [i, each + (k < more ? 1 : 0)]);
}

/** How much is left in a patch. */
export const leftInPile = (junk, { pieces }, { below }) => pieces.reduce((sum, i) => sum + (junk[i].alive ? junk[i].left : 0), below);
