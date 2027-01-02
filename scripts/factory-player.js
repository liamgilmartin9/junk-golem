// The part of a made-up player that builds a factory (see run-simulator.js). It does what a sensible person would:
// at every big pile a few extractors, a short belt to a compactor just outside, and enough windmills. When a pile is
// empty it takes everything down for the full refund and moves on to the next one. It uses the same rules as the game.
import { nextSquare, squareAt, squarePlace, turnRight } from '../src/logic/build-grid.js';
import { buildPiece, canBuild, removePiece, squareProblem } from '../src/logic/building.js';
import { pileAround, statusOf } from '../src/logic/factory.js';
import { costHere, powerOf } from '../src/logic/factory-net.js';
import { BASE_FRAME, distanceBetween, frameTowards, localSpot, moveFrame } from '../src/logic/planet.js';
import { regionOpen } from '../src/logic/regions.js';

/* seconds: to put down one thing, and to take one away. extractors: at one pile. worthIt: the fewest pieces of junk to build for. */
const BUILDER = { place: [1.5, 3], remove: [0.6, 1.2], extractors: 3, worthIt: 30 };

export function factoryPlayer(data, { run, wait, between, distance, get, set, walk }) {
  const { pieces, range } = data.automation, piles = data.rusty.regions.flatMap(({ piles }, region) => piles.map(pile => ({ region, frame: frameTowards(data, BASE_FRAME, pile) })));
  const outposts = []; // {pile, squares}
  const put = (kind, square, dir, outpost) => {
    const next = buildPiece(data, get(), kind, square, dir);
    if (!next) return false;
    wait(between(BUILDER.place));
    set(buildPiece(data, get(), kind, square, dir) ?? get());
    outpost?.squares.push(square);
    run.factory.from ??= get().time;
    return true;
  };
  const free = (kind, square) => squareProblem(data, get(), kind, square) === null;
  const reachable = at => distanceBetween(data, at, BASE_FRAME.at) < range.base || get().save.built.some(({ square }) => distanceBetween(data, at, squarePlace(data, square)) < range.pieces);
  /** Free squares around a place, the nearest first. */
  function around(at, kind, farthest = 5) {
    const start = squareAt(data, at), seen = new Set([start]), queue = [[start, 0]], found = [];
    while (queue.length) { const [square, steps] = queue.shift(); if (free(kind, square)) found.push(square); if (steps < farthest) for (const dir of [0, 1, 2, 3]) { const next = nextSquare(data, square, dir); if (!seen.has(next)) { seen.add(next); queue.push([next, steps + 1]); } } }
    return found;
  }

  /** Extractors side by side along a straight belt out of the pile, and a compactor at its end. Or null when nothing fits. */
  function plan({ frame }) {
    const middle = squareAt(data, frame.at), plans = [];
    for (const dir of [0, 1, 2, 3]) {
      const belt = [];
      let square = nextSquare(data, middle, dir);
      for (let k = 0; k < 12 && free('belt', square) && !(k > 2 && free('compactor', square)); k++) { belt.push(square); square = nextSquare(data, square, dir); }
      if (belt.length < 3 || !free('compactor', square)) continue;
      const left = turnRight(turnRight(turnRight(dir))), right = turnRight(dir), digs = [[middle, dir]];
      for (const at of belt.slice(0, 3)) digs.push([nextSquare(data, at, left), right], [nextSquare(data, at, right), left]);
      plans.push({ dir, belt, compactor: square, digs: digs.filter(([at]) => free('extractor', at)) });
    }
    return plans.filter(({ digs }) => digs.length).sort((a, b) => a.belt.length - b.belt.length)[0] ?? null;
  }
  /** What a piece costs in a region. Prices go by region. */
  const price = (kind, region) => pieces[kind].cost * data.automation.priceByRegion[region];
  const costOf = ({ belt }, extractors, region) => {
    const { makes, uses } = powerOf(data, get().save), short = uses + pieces.compactor.uses + extractors * pieces.extractor.uses - makes;
    return belt.length * price('belt', region) + price('compactor', region) + extractors * price('extractor', region) + Math.max(0, Math.ceil(short / pieces.windmill.makes)) * price('windmill', region);
  };
  /** Puts up windmills until there is this much power to spare. */
  function power(more, at, outpost, keep = []) {
    for (let { makes, uses } = powerOf(data, get().save); uses + more > makes; { makes, uses } = powerOf(data, get().save)) {
      const square = around(at, 'windmill', 8).find(s => !keep.includes(s));
      if (square === undefined || !put('windmill', square, 0, outpost)) return false;
    }
    return true;
  }
  /** Windmills as stepping stones, because building only works near the base or near other pieces. */
  function bridge(frame) {
    for (let k = 0; k < 12 && !reachable(frame.at); k++) {
      const from = [BASE_FRAME.at, ...get().save.built.map(({ square }) => squarePlace(data, square))].sort((a, b) => distanceBetween(data, a, frame.at) - distanceBetween(data, b, frame.at))[0];
      const far = from === BASE_FRAME.at ? range.base : range.pieces, { x, y } = localSpot(data, frame, from), d = Math.hypot(x, y), spot = moveFrame(data, frame, x * (1 - (far - 250) / d), y * (1 - (far - 250) / d));
      walk(spot, 200);
      const [square] = around(spot.at, 'windmill', 6).filter(s => distanceBetween(data, squarePlace(data, s), frame.at) < d - 300);
      if (square === undefined || !put('windmill', square, 0)) return false;
    }
    return reachable(frame.at);
  }

  const busy = pile => outposts.some(outpost => outpost.pile === pile);
  /** When every extractor has emptied what it can reach. The last pieces further out are quicker by hand. */
  const isDone = ({ squares }) => { const game = get(); return squares.every(square => { const i = game.save.built.findIndex(p => p.square === square && p.kind === 'extractor'); return i < 0 || statusOf(data, game, i).why === 'emptyPile'; }); };
  /** Once per round: takes down what is done, or builds one outpost, or makes one bigger. Returns true if it did something. */
  const work = () => {
    const game = get();
    if (!canBuild(data, game.save)) return false;
    const done = outposts.find(isDone);
    if (done) {
      walk(done.pile.frame, 400);
      // Not the windmills that the others need.
      for (const square of done.squares) {
        const piece = get().save.built.find(p => p.square === square), { makes, uses } = powerOf(data, get().save);
        if (piece && !(piece.kind === 'windmill' && makes - pieces.windmill.makes < uses)) { wait(between(BUILDER.remove)); set(removePiece(data, get(), square).game); }
      }
      outposts.splice(outposts.indexOf(done), 1);
      return true;
    }
    for (const outpost of outposts) {
      const spare = outpost.spare[0];
      if (!spare || game.save.cubes < costHere(data, 'extractor', spare[0]) + price('windmill', outpost.pile.region)) continue;
      outpost.spare.shift();
      walk(outpost.pile.frame, 400);
      if (power(pieces.extractor.uses, squarePlace(data, outpost.compactor), outpost)) put('extractor', ...spare, outpost);
      return true;
    }
    const worth = pile => pileAround(data, game, pile.frame.at).reduce((sum, { j }) => sum + j.left * data.rusty.regions[j.region].worth, 0);
    const open = piles.filter(pile => regionOpen(data, game.save, pile.region) && !busy(pile) && !pile.skip && pileAround(data, game, pile.frame.at).length >= BUILDER.worthIt)
      .map(pile => ({ pile, worth: worth(pile) })).sort((a, b) => b.worth - a.worth);
    for (const { pile } of open) {
      const stones = reachable(pile.frame.at) ? 0 : Math.ceil(distanceBetween(data, pile.frame.at, BASE_FRAME.at) / (range.pieces - 300)) * price('windmill', pile.region);
      if (game.save.cubes < stones + costOf({ belt: Array(7) }, 1, pile.region)) continue;
      if (!bridge(pile.frame)) { pile.skip = true; return true; }
      const layout = plan(pile);
      if (!layout) { pile.skip = true; continue; }
      if (get().save.cubes < costOf(layout, 1, pile.region)) continue;
      walk(pile.frame, 400);
      const outpost = { pile, squares: [], compactor: layout.compactor, spare: layout.digs.slice(1, BUILDER.extractors) };
      outposts.push(outpost);
      power(pieces.compactor.uses + pieces.extractor.uses, squarePlace(data, layout.compactor), outpost, [layout.compactor, ...layout.belt, ...layout.digs.map(([square]) => square)]);
      put('compactor', layout.compactor, layout.dir, outpost);
      for (const square of layout.belt) put('belt', square, layout.dir, outpost);
      put('extractor', ...layout.digs[0], outpost);
      run.factory.outposts++;
      return true;
    }
    return false;
  };
  work.works = () => outposts.length > 0;
  /** Junk a working extractor can reach is left for it. */
  work.leaves = () => { const places = outposts.map(({ pile }) => pile.frame.at), { reach } = pieces.extractor; return j => places.some(at => distanceBetween(data, at, j.at) < reach - 20); };
  return work;
}
