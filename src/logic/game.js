import { collectJunk } from './collecting.js';
import { drivePlayer } from './driving.js';
import { golemBeside, runGolem } from './companion.js';
import { newFinds } from './finds.js';
import { fixLook } from './looks.js';
import { STANDING, driveVehicle } from './riding.js';
import { BASE_FRAME, localSpot, moveFrame, readPlace } from './planet.js';
import { freshSave, migrateSave } from './save-format.js';
import { measure, newLine, runFactory } from './factory.js';
import { countPatches, layoutPatches } from './patches.js';
import { EMPTY_PILE, fullPile, leftInPile, pileWith, topPieces } from './piles.js';
import { cubesMissing, helpOut } from './saving-up.js';
import { squishAtPad } from './squish.js';
import { sweepJunk } from './sweeping.js';
import { runWindmills } from './windmills.js';
import { cleanFraction, regionAt, regionOpen } from './regions.js';

/* The running game is one object. Rules never change it: they return a new one.
     save: cubes, upgrade levels and Belly load, as in a save file
     player {at, east, a} (see driving.js), companion: the Junk Golem (see companion.js), junk
     rocks: big things that stay, from layoutRocks
     regionTotal, regionLeft: how much junk each region has, and has left. cleared: 1 for regions that are clean
     patches: small parts of the regions, see patches.js. piles: the layers of each, see piles.js. patchLeft: how many pieces lie in the top layer of each.
       Each piece of junk says in `patch` which one it is in
     chew: bites that are ready, see collecting.js. gathered: what all junk picked up so far is worth in cubes, see income.js
     region: the region the player is in, or -1 before the first step
     parked: where the vehicles stand, drive: how the one with the player in it moves, see riding.js
     windmillCubes: part of a cube still being made
     line, earned, marks: the factory at work, see factory.js
     time: seconds played since the page opened */

const emptyFactory = { line: [], earned: { hand: 0, machines: 0, windmills: 0 }, marks: [], gathered: 0, chew: 1 };

/** Junk where it lay at first, because sweeping moves it. */
const putBack = (j, left) => { const { home, ...piece } = j; return { ...piece, at: home ?? j.at, alive: left > 0 ? 1 : 0, left }; };

/** The ground with these piles on it: the pieces of every top layer, and what is counted from that. leftOf: what is left of a piece, from its number and how much it rose with. */
function groundWith(data, { junk, patches }, piles, leftOf = (_, full) => full) {
  const left = junk.map(() => 0), sum = (region, of) => patches.reduce((all, patch, p) => patch.region === region ? all + of(patch, p) : all, 0);
  patches.forEach((patch, p) => { for (const [i, full] of topPieces(patch, piles[p])) left[i] = leftOf(i, full); });
  junk = junk.map((j, i) => putBack(j, left[i]));
  const regions = data.rusty.regions.map((_, region) => region), regionLeft = regions.map(region => sum(region, (patch, p) => leftInPile(junk, patch, piles[p])));
  return { junk, piles, patchLeft: countPatches(patches, junk), regionLeft, regionTotal: regions.map(region => sum(region, ({ sizes }) => sizes.reduce((a, b) => a + b, 0))), cleared: regionLeft.map(n => n === 0 ? 1 : 0) };
}

/** A new game. junk: every piece on the planet, from layoutJunk. rocks: from layoutRocks. */
export function newGame(data, junk, rocks = []) {
  const save = freshSave(data), patches = layoutPatches(data, junk), patchOf = [];
  patches.forEach(({ pieces }, patch) => { for (const i of pieces) patchOf[i] = patch; });
  const game = { save, ...bothAt(data, save), rocks, patches, region: -1, windmillCubes: 0, time: 0, parked: {}, drive: STANDING, ...emptyFactory };
  return { ...game, ...groundWith(data, { junk: junk.map((j, i) => ({ ...j, patch: patchOf[i] })), patches }, patches.map(fullPile)) };
}
/** A saved place, with the frame it has after going there from the base in a straight line. */
const frameFromBase = (data, place) => { const { x, y } = localSpot(data, BASE_FRAME, readPlace(place)); return moveFrame(data, BASE_FRAME, x, y); };
/** The player where the save says.
    Saved places are rounded, so right at a border it could end up in a closed region. Then it stands a few steps back. */
function playerAt(data, save) {
  const frame = frameFromBase(data, save);
  const open = ({ at }) => regionOpen(data, save, regionAt(data, at));
  const back = open(frame) ? null : [0, 1, 2, 3, 4, 5, 6, 7].map(i => moveFrame(data, frame, 5 * Math.cos(i * Math.PI / 4), 5 * Math.sin(i * Math.PI / 4))).find(open);
  return { ...back ?? frame, a: 0 };
}

/** The player where the save says, with the golem beside them. */
function bothAt(data, save) {
  const player = playerAt(data, save);
  return { player, companion: golemBeside(data, player) };
}

/** The piles in a save, or null when it has none that fit this planet. */
function savedPiles({ patches }, { alive, piles }) {
  if (piles.length !== patches.length) return null;
  const made = piles.map(([layers, upper, below]) => ({ layers, upper, below }));
  const fits = (patch, { below, layers, upper }) => layers === 0 ? !upper && !below
    : layers < patch.sizes.length && upper > 0 && upper + below <= patch.sizes.slice(1, layers + 1).reduce((a, b) => a + b, 0) && topPieces(patch, { layers, upper }).some(([i]) => alive[i] === '1');
  return patches.every((patch, p) => fits(patch, made[p])) ? made : null;
}
/** Piles for a save from before there were layers: each patch keeps the share of its pieces that were left. */
const pilesFromPieces = ({ patches }, alive) => patches.map(patch => {
  const left = patch.pieces.filter(i => alive[i] === '1').length, all = patch.sizes.reduce((a, b) => a + b, 0);
  return left ? pileWith(patch, Math.ceil(all * left / patch.pieces.length)) : EMPTY_PILE;
});

/** Where the vehicles in a save stand. */
const parkedIn = (data, { vehicles }) => Object.fromEntries(Object.entries(vehicles).map(([id, place]) => [id, { ...frameFromBase(data, place), a: 0 }]));
/** The same vehicles without their places, which the running game keeps in `parked`. */
const withoutPlaces = vehicles => Object.fromEntries(Object.entries(vehicles).map(([id, { px, py, pz, ...vehicle }]) => [id, vehicle]));

/** Puts a save into the running game. */
export function loadSave(data, game, saved) {
  const save = migrateSave(data, saved), hasJunk = save.alive.length === game.junk.length, piles = hasJunk ? savedPiles(game, save) : null, bitten = new Map(save.bitten);
  const ground = piles ? groundWith(data, game, piles, (i, full) => save.alive[i] === '1' ? Math.min(full, Math.max(1, bitten.get(i) ?? full)) : 0)
    : groundWith(data, game, hasJunk ? pilesFromPieces(game, save.alive) : game.patches.map(fullPile));
  const { milestones } = data.cleaning, next = { ...game, save, ...bothAt(data, save), ...ground, region: -1, parked: parkedIn(data, save), drive: STANDING, ...emptyFactory, line: newLine(save.built, save.carried, save.worths, game.time) };
  next.save = { ...save, vehicles: withoutPlaces(save.vehicles), boosts: save.boosts.map((reached, z) => Math.max(reached, milestones.filter(({ percent }) => cleanFraction(next, z) * 100 >= percent).length)) };
  // Parts from before there were vehicles: whatever was dug up by now is waiting in the Garage.
  next.save.parts = [...next.save.parts, ...newFinds(data, next)];
  // A save from before the big numbers may be too poor for the next tool. Then it gets what is missing.
  if (hasJunk && !piles) next.save.cubes = Math.min(data.cleaning.mostCubes, next.save.cubes + cubesMissing(data, next));
  return next;
}

/** Starts over on the same planet. The intro is not shown again. The looks stay as the starting choices for the character creator, except a species that is no longer unlocked. */
export function startOver(data, game) {
  const fresh = freshSave(data), { look, golemLook } = game.save;
  const save = { ...fresh, seen: 1, look: fixLook(data, fresh, 'astronaut', look), golemLook: fixLook(data, fresh, 'golem', golemLook) };
  return { ...game, save, ...bothAt(data, save), ...groundWith(data, game, game.patches.map(fullPile)), parked: {}, drive: STANDING, ...emptyFactory };
}

const passTime = (data, game, { dt }) => ({ game: { ...game, time: game.time + dt }, events: [] });

/* One frame of play is all of these, in this order. Each takes (data, game,
   {move, sweep, boost, dt}) and returns {game, events}: the new game, and what just happened,
   for the sparkles, messages and counters to show. */
export const STEPS = [passTime, drivePlayer, driveVehicle, sweepJunk, collectJunk, squishAtPad, runGolem, runWindmills, runFactory, helpOut, measure];
