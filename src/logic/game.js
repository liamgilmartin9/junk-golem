import { collectJunk } from './collecting.js';
import { driveGolem } from './driving.js';
import { addHelpers, runHelpers } from './helpers.js';
import { freshSave, migrateSave } from './save-format.js';
import { squishAtBase } from './squish.js';
import { runWindmills } from './windmills.js';
import { countByZone, countLeft } from './zones.js';

/* The running game is one object. Rules never change it: they return a new one.
     save: cubes, upgrade levels and Belly load, as in a save file
     golem {x, y, a}, helpers, junk
     zoneTotal, zoneLeft, cleared: one number per zone
     zone: the zone the golem is in, or -1 before the first step
     windmillCubes: part of a cube still being made
     time: seconds played since the page opened */

/** A new game. junk: every piece on the planet, from layoutJunk. */
export function newGame(data, junk) {
  const save = freshSave(data), zoneTotal = countByZone(data, junk);
  return {
    save, golem: golemAt(save), helpers: [], junk,
    zoneTotal, zoneLeft: countLeft(data, junk), cleared: zoneTotal.map(() => 0), zone: -1, windmillCubes: 0, time: 0,
  };
}
const golemAt = save => ({ x: save.px, y: save.py, a: 0 });

/** Puts a save into the running game. */
export function loadSave(data, game, saved) {
  const save = migrateSave(data, saved);
  const junk = save.alive && save.alive.length === game.junk.length
    ? game.junk.map((j, i) => ({ ...j, alive: save.alive[i] === '1' ? 1 : 0 })) : game.junk;
  const zoneLeft = countLeft(data, junk), cleared = zoneLeft.map(n => n === 0 ? 1 : 0);
  return addHelpers(data, { ...game, save, golem: golemAt(save), helpers: [], junk, zoneLeft, cleared, zone: -1 });
}

/** Starts over on the same planet. The intro is not shown again. */
export function startOver(data, game) {
  const save = { ...freshSave(data), seen: 1 }, junk = game.junk.map(j => ({ ...j, alive: 1 }));
  return { ...game, save, golem: golemAt(save), helpers: [], junk, zoneLeft: countLeft(data, junk), cleared: game.cleared.map(() => 0) };
}

const passTime = (data, game, { dt }) => ({ game: { ...game, time: game.time + dt }, events: [] });

/* One frame of play is all of these, in this order. Each takes (data, game,
   {move, dt}) and returns {game, events}: the new game, and what just happened,
   for the sparkles, messages and counters to show. */
export const STEPS = [passTime, driveGolem, collectJunk, squishAtBase, runHelpers, runWindmills];
