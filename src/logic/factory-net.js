import { nextSquare, squarePlace } from './build-grid.js';
import { regionAt } from './regions.js';

/* What the player has built, and how it hangs together. `save.built` is a list of {kind, square, dir}:
     kind: 'extractor', 'belt', 'compactor' or 'windmill', as in data/automation.json
     square: where it stands (see build-grid.js)
     dir: the side things come out on */

const nets = new WeakMap();
/** Everything about a list of pieces that stays the same until something is built or removed. Kept, because it is asked for all the time.
      bySquare: the number of the piece on a square
      places: where each stands
      next: the number of the piece each hands its junk to, or null
      feeders: the numbers of the pieces that hand their junk to each
      order: all of them, the end of every line first */
export function factoryNet(data, built) {
  if (nets.has(built)) return nets.get(built);
  const bySquare = new Map(built.map(({ square }, i) => [square, i])), feeders = built.map(() => []);
  const ahead = built.map(({ dir, square }) => bySquare.get(nextSquare(data, square, dir)) ?? null);
  const next = built.map(({ kind }, i) => {
    const to = ahead[i], into = built[to]?.kind;
    const fits = kind === 'extractor' ? into === 'belt' : kind === 'belt' && (into === 'belt' || into === 'compactor');
    return fits && !(into === 'belt' && ahead[to] === i) ? to : null; // two that face each other don't work
  });
  next.forEach((to, i) => { if (to !== null) feeders[to].push(i); });

  const order = [], seen = new Set();
  const follow = start => {
    const queue = [start];
    while (queue.length) { const i = queue.shift(); if (seen.has(i)) continue; seen.add(i); order.push(i); queue.push(...feeders[i]); }
  };
  next.forEach((to, i) => { if (to === null) follow(i); });
  built.forEach((_, i) => follow(i)); // belts that go round in a ring have no end
  const net = { bySquare, feeders, next, order, places: built.map(({ square }) => squarePlace(data, square)) };
  nets.set(built, net);
  return net;
}

/** Belts as the player sees them: squares in one line, until it meets another belt. Extractors may stand beside it. Lists of piece numbers. */
export function beltRuns(data, built) {
  const { feeders, next } = factoryNet(data, built), isBelt = i => built[i]?.kind === 'belt', belts = i => feeders[i].filter(isBelt), seen = new Set(), runs = [];
  const goesOn = i => isBelt(next[i]) && belts(next[i]).length === 1;
  const follow = start => { const run = []; for (let i = start; !seen.has(i); i = next[i]) { seen.add(i); run.push(i); if (!goesOn(i)) break; } return run; };
  const starts = built.map((_, i) => i).filter(i => isBelt(i));
  for (const i of starts) if (belts(i).length !== 1) runs.push(follow(i));
  for (const i of starts) if (!seen.has(i)) runs.push(follow(i)); // rings
  return runs;
}

/** What a piece costs on this square. Machines for later regions are bigger and dearer. It depends only on the place, so removing one always gives back just what it cost. */
export const costHere = (data, kind, square) => data.automation.pieces[kind].cost * data.automation.priceByRegion[regionAt(data, squarePlace(data, square))];

const worths = new WeakMap();
/** What everything that was built cost. */
export function builtWorth(data, built = []) {
  if (!worths.has(built)) worths.set(built, built.reduce((sum, { kind, square }) => sum + costHere(data, kind, square), 0));
  return worths.get(built);
}

/** The power grid: {makes, uses}. Every windmill makes power, also those from the Shop, and every machine uses it, whether it has work or not. */
export function powerOf(data, save) {
  const { pieces, shopWindmillMakes } = data.automation;
  return save.built.reduce(({ makes, uses }, { kind }) => ({ makes: makes + (pieces[kind].makes ?? 0), uses: uses + (pieces[kind].uses ?? 0) }), { makes: save.wind * shopWindmillMakes, uses: 0 });
}
