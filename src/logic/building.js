import { nextSquare, sideTowards, squarePath, squarePlace } from './build-grid.js';
import { costHere, factoryNet } from './factory-net.js';
import { newLine, pileAround } from './factory.js';
import { sell } from './earning.js';
import { garagePlace } from './garage-place.js';
import { padSpot } from './pads.js';
import { junkNear } from './patches.js';
import { BASE_FRAME, distanceBetween, placeFrom } from './planet.js';
import { widestJunk } from './collecting.js';
import { regionAt, regionOpen } from './regions.js';

/* Placing and removing machines and belts. Problems are short names, see PROBLEMS in src/build-mode.js for the words. */

/** Building opens together with a region. */
export const canBuild = (data, save) => regionOpen(data, save, data.automation.unlockRegion);

/** The pieces that count towards the same limit as this kind. */
const tooMany = (data, built, kind, more) => {
  const belts = built.filter(piece => piece.kind === 'belt').length, { limits } = data.automation;
  return kind === 'belt' ? belts + more > limits.belts : built.length - belts + more > limits.machines;
};

/** What is wrong with this square for this kind of piece, or null. Doesn't look at cubes and limits. */
export function squareProblem(data, game, kind, square) {
  const { built } = game.save, { range, room } = data.automation, { layout, windmillSpots } = data.rusty;
  const at = squarePlace(data, square), { bySquare, places } = factoryNet(data, built), near = (place, distance) => distanceBetween(data, at, place) < distance;
  if (bySquare.has(square)) return 'taken';
  if (!regionOpen(data, game.save, regionAt(data, at))) return 'closed';
  if (near(BASE_FRAME.at, layout.clearAroundBase) || near(garagePlace(data).at, data.vehicles.garage.clearAround) || windmillSpots.some(({ x, y }) => near(placeFrom(data, BASE_FRAME, x, y), layout.clearAroundWindmills + room.machineRadius)) || data.rusty.regions.some(({ pad }, region) => pad && near(padSpot(data, region).at, data.cleaning.pads.clearAround))) return 'base';
  if (game.rocks.some(rock => near(rock.at, rock.r + room.aroundRocks))) return 'rock';
  if (!near(BASE_FRAME.at, range.base) && !places.some(place => near(place, range.pieces))) return 'far';
  if (kind === 'extractor' && pileAround(data, game, at).length < data.automation.pieces.extractor.fewestJunk) return 'noPile';
  // Belts and extractors stand over the junk, and the extractor takes what is under them first.
  if ((kind === 'compactor' || kind === 'windmill') && junkNear(data, game, at, widestJunk(data) + room.machineRadius).some(i => near(game.junk[i].at, game.junk[i].r + room.machineRadius))) return 'junk';
  return null;
}

/** Why this can't be built here now, or null. */
export const buildProblem = (data, game, kind, square) => !canBuild(data, game.save) ? 'locked' : squareProblem(data, game, kind, square)
  ?? (tooMany(data, game.save.built, kind, 1) ? 'tooMany' : game.save.cubes < costHere(data, kind, square) ? 'cubes' : null);

/** The game with these pieces added and paid for. */
const withPieces = (data, game, pieces) => ({
  ...game, line: [...game.line, ...newLine(pieces, [], [], game.time)],
  save: { ...game.save, built: [...game.save.built, ...pieces], cubes: pieces.reduce((cubes, { kind, square }) => cubes - costHere(data, kind, square), game.save.cubes) },
});

/** The game after building one piece, or null if that isn't possible. */
export const buildPiece = (data, game, kind, square, dir) => buildProblem(data, game, kind, square) ? null : withPieces(data, game, [{ kind, square, dir }]);

/** What a belt from one square to another would be: {pieces: the new belts, turned: {i, dir} for a piece at the start that has to face the other way, or null, cost, problem}.
    It can start at an extractor or at the end of a belt, and end at a compactor or another belt. dir: where a belt of one square goes. turn: see squarePath. */
export function planBelt(data, game, from, to, { dir = 0, turn = 0 } = {}) {
  const { built, cubes } = game.save, { bySquare, next } = factoryNet(data, built), path = squarePath(data, from, to, turn, data.automation.limits.belts);
  const start = built[bySquare.get(from)], end = from === to ? undefined : built[bySquare.get(to)];
  let turned = null, squares = path, problem = path.at(-1) === to ? null : 'tooMany';
  if (start && from !== to) {
    const i = bySquare.get(from), way = sideTowards(data, from, path[1]);
    squares = squares.slice(1);
    if (start.kind !== 'extractor' && start.kind !== 'belt' || next[i] !== null && start.dir !== way) problem ??= 'taken';
    else if (start.dir !== way) turned = { i, dir: way };
  }
  if (end) {
    squares = squares.slice(0, -1);
    if (end.kind !== 'compactor' && end.kind !== 'belt') problem ??= 'taken';
    else if (end.kind === 'belt' && path.length > 1 && nextSquare(data, to, end.dir) === path.at(-2)) problem ??= 'headOn';
  }
  if (!squares.length && !(end && start?.kind === 'belt' || end?.kind === 'belt' && start?.kind === 'extractor')) problem ??= 'noRoom';

  const pieces = squares.map(square => {
    const k = path.indexOf(square), onwards = path[k + 1], before = path[k - 1];
    if (onwards !== undefined) return { kind: 'belt', square, dir: sideTowards(data, square, onwards) };
    if (before === undefined) return { kind: 'belt', square, dir };
    // The last one goes into a compactor right beside it, or else straight on.
    const beside = [0, 1, 2, 3].find(side => built[bySquare.get(nextSquare(data, square, side))]?.kind === 'compactor');
    return { kind: 'belt', square, dir: beside ?? (sideTowards(data, square, before) + 2) % 4 };
  });
  const cost = pieces.reduce((sum, { square }) => sum + costHere(data, 'belt', square), 0);
  if (!canBuild(data, game.save)) problem = 'locked';
  for (const { square } of pieces) problem ??= squareProblem(data, game, 'belt', square);
  problem ??= tooMany(data, built, 'belt', pieces.length) ? 'tooMany' : cubes < cost ? 'cubes' : null;
  return { pieces, turned, cost, problem };
}

/** The game after laying that belt, or null if that isn't possible. */
export function layBelt(data, game, from, to, options) {
  const { pieces, turned, problem } = planBelt(data, game, from, to, options);
  if (problem) return null;
  const built = turned ? game.save.built.map((piece, i) => i === turned.i ? { ...piece, dir: turned.dir } : piece) : game.save.built;
  return withPieces(data, { ...game, save: { ...game.save, built } }, pieces);
}

/** Takes down what stands here: {game, refund, kind}, or null when there is nothing. Gives back all it cost, and squishes the junk on it, so nothing is lost. */
export function removePiece(data, game, square) {
  const i = factoryNet(data, game.save.built).bySquare.get(square);
  if (i === undefined) return null;
  const { built } = game.save, { kind } = built[i], { has, worth } = game.line[i], refund = costHere(data, kind, square), without = list => list.filter((_, k) => k !== i);
  const left = { ...game, line: without(game.line), save: { ...game.save, built: without(built), cubes: Math.min(data.cleaning.mostCubes, game.save.cubes + refund) } };
  return { game: has ? sell(data, left, 'machines', worth).game : left, refund, kind };
}
