import { collectJunk } from './collecting.js';
import { drivePlayer } from './driving.js';
import { golemBeside, runGolem } from './companion.js';
import { fixLook } from './looks.js';
import { BASE_FRAME, localSpot, moveFrame, readPlace } from './planet.js';
import { freshSave, migrateSave } from './save-format.js';
import { measure, newLine, runFactory } from './factory.js';
import { countPatches, layoutPatches } from './patches.js';
import { squishAtBase } from './squish.js';
import { sweepJunk } from './sweeping.js';
import { runWindmills } from './windmills.js';
import { countByRegion, countLeft, regionAt, regionOpen } from './regions.js';

/* The running game is one object. Rules never change it: they return a new one.
     save: cubes, upgrade levels and Belly load, as in a save file
     player {at, east, a} (see driving.js), companion: the Junk Golem (see companion.js), junk
     rocks: big things that stay, from layoutRocks
     regionTotal, regionLeft, cleared: one number per region
     patches: small parts of the regions, see patches.js. patchLeft: one number per patch. Each piece of junk says in `patch` which one it is in
     region: the region the player is in, or -1 before the first step
     windmillCubes: part of a cube still being made
     line, earned, marks: the factory at work, see factory.js
     time: seconds played since the page opened */

const emptyFactory = { line: [], earned: { hand: 0, machines: 0, windmills: 0 }, marks: [] };

/** A new game. junk: every piece on the planet, from layoutJunk. rocks: from layoutRocks. */
export function newGame(data, junk, rocks = []) {
  const save = freshSave(data), regionTotal = countByRegion(data, junk), patches = layoutPatches(data, junk), patchOf = [];
  patches.forEach(({ pieces }, patch) => { for (const i of pieces) patchOf[i] = patch; });
  junk = junk.map((j, i) => ({ ...j, patch: patchOf[i] }));
  return {
    save, ...bothAt(data, save), junk, rocks, patches, patchLeft: countPatches(patches, junk),
    regionTotal, regionLeft: countLeft(data, junk), cleared: regionTotal.map(() => 0), region: -1, windmillCubes: 0, time: 0, ...emptyFactory,
  };
}
/** The player where the save says, in the frame it has after walking there from the base in a straight line.
    Saved places are rounded, so right at a border it could end up in a closed region. Then it stands a few steps back. */
function playerAt(data, save) {
  const { x, y } = localSpot(data, BASE_FRAME, readPlace(save)), frame = moveFrame(data, BASE_FRAME, x, y);
  const open = ({ at }) => regionOpen(data, save, regionAt(data, at));
  const back = open(frame) ? null : [0, 1, 2, 3, 4, 5, 6, 7].map(i => moveFrame(data, frame, 5 * Math.cos(i * Math.PI / 4), 5 * Math.sin(i * Math.PI / 4))).find(open);
  return { ...back ?? frame, a: 0 };
}

/** The player where the save says, with the golem beside them. */
function bothAt(data, save) {
  const player = playerAt(data, save);
  return { player, companion: golemBeside(data, player) };
}

/** Junk where it lay at first, because sweeping moves it. */
const putBack = (j, alive) => { const { home, ...piece } = j; return { ...piece, at: home ?? j.at, alive }; };

/** Puts a save into the running game. */
export function loadSave(data, game, saved) {
  const save = migrateSave(data, saved);
  const junk = save.alive && save.alive.length === game.junk.length
    ? game.junk.map((j, i) => putBack(j, save.alive[i] === '1' ? 1 : 0)) : game.junk;
  const regionLeft = countLeft(data, junk), cleared = regionLeft.map(n => n === 0 ? 1 : 0);
  return { ...game, save, ...bothAt(data, save), junk, regionLeft, cleared, patchLeft: countPatches(game.patches, junk), region: -1, ...emptyFactory, line: newLine(save.built, save.carried, game.time) };
}

/** Starts over on the same planet. The intro is not shown again. The looks stay as the starting choices for the character creator, except a species that is no longer unlocked. */
export function startOver(data, game) {
  const fresh = freshSave(data), { look, golemLook } = game.save;
  const save = { ...fresh, seen: 1, look: fixLook(data, fresh, 'astronaut', look), golemLook: fixLook(data, fresh, 'golem', golemLook) }, junk = game.junk.map(j => putBack(j, 1));
  return { ...game, save, ...bothAt(data, save), junk, regionLeft: countLeft(data, junk), patchLeft: countPatches(game.patches, junk), cleared: game.cleared.map(() => 0), ...emptyFactory };
}

const passTime = (data, game, { dt }) => ({ game: { ...game, time: game.time + dt }, events: [] });

/* One frame of play is all of these, in this order. Each takes (data, game,
   {move, sweep, dt}) and returns {game, events}: the new game, and what just happened,
   for the sparkles, messages and counters to show. */
export const STEPS = [passTime, drivePlayer, sweepJunk, collectJunk, squishAtBase, runGolem, runWindmills, runFactory, measure];
