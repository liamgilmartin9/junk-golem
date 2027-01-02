import { squareCount } from './build-grid.js';
import { carriedBy } from './factory.js';
import { movedToPlanet } from './flat-rusty.js';
import { fixLook, startLook, validLook } from './looks.js';
import { addLooks, helpersToGolem } from './old-helpers.js';
import { updateOldRusty } from './old-rusty.js';
import { topLevel } from './upgrades.js';
import { BASE_FRAME, SAVED_LENGTH, placeFrom, savedPlace } from './planet.js';

/* What a save looks like, and how to read and check one. Storing it is src/saves.js's job. */
export const SAVE_VERSION = 7; // 2 added zoom, 3 has much more junk, 4 is the round planet with regions, 5 has the astronaut and golem, 6 has what was built, 7 has crunched cubes on the player's back

const startPlace = data => savedPlace(placeFrom(data, BASE_FRAME, data.bots.player.startRightOfBase, 0));

/** The save of a new game. made: has the player been through the character creator? look, golemLook: see looks.js.
    golemTier, golemCarry, golemSpeed: the golem's upgrades. golemCargo, golemPieces: the value and number of pieces in its bin.
    built: machines and belts, see factory-net.js. carried: the type of junk on each of them, or ''. tripped: is the power out?
    crunched: the value of each cube on the player's back, see belly.js */
export const freshSave = data => ({
  cubes: 0, scoop: 0, belly: 0, wheels: 0, squish: 0, golemTier: 0, golemCarry: 0, golemSpeed: 0, wind: 0, magnet: 0, cargo: 0, slots: 0, alive: '',
  ...startPlace(data), done: 0, seen: 0, zoom: data.view3d.camera.defaultZoom,
  golemCargo: 0, golemPieces: 0, made: 0, look: startLook(data, 'astronaut'), golemLook: startLook(data, 'golem'),
  built: [], carried: [], tripped: 0, crunched: [],
});

/** From format 1 to 2: a save from before the camera could zoom starts at the default zoom. Leaves anything else as it is. */
export const addZoom = (data, d) => d && typeof d === 'object' && d.zoom === undefined ? { ...d, zoom: data.view3d.camera.defaultZoom } : d;

/** From format 5 to 6: nothing was built yet. Leaves anything else as it is. */
export const addFactory = d => d && typeof d === 'object' && d.built === undefined ? { ...d, built: [], carried: [], tripped: 0 } : d;

/** From format 6 to 7: nothing was crunched yet. Leaves anything else as it is. */
export const addCrunched = d => d && typeof d === 'object' && d.crunched === undefined ? { ...d, crunched: [] } : d;

/** Brings a save from any earlier version up to date. Leaves today's saves, and anything that isn't a save, as they are. */
export const updateSave = (data, d) => addCrunched(addFactory(addLooks(data, helpersToGolem(data, movedToPlanet(updateOldRusty(data, addZoom(data, d), startPlace(data)), startPlace(data))))));

/** Turns any stored save, or nothing, into a complete save in today's format.
    Fields that are missing, such as zoom in a format 1 save, get starting values. So do looks that don't exist. A factory that can't be right is left out. */
export function migrateSave(data, saved) {
  const { helpers, ...save } = Object.assign(freshSave(data), updateSave(data, { ...freshSave(data), ...saved, zoom: saved?.zoom, pz: saved?.pz }));
  const factory = validFactory(data, save) ? {} : { built: [], carried: [], tripped: 0 };
  return { ...save, ...factory, crunched: validCrunched(save) ? save.crunched : [], look: fixLook(data, save, 'astronaut', save.look), golemLook: fixLook(data, save, 'golem', save.golemLook) };
}

/** The running game as a save. */
export function packSave(game) {
  return JSON.parse(JSON.stringify({
    ...game.save, alive: game.junk.map(j => j.alive ? 1 : 0).join(''), ...savedPlace(game.player.at), carried: carriedBy(game.line),
  }));
}

/** Could this factory have been built? Each piece on its own square, no more than the limits, and only belts and compactors carry junk. */
export function validFactory(data, { built, carried, tripped }) {
  const { limits, pieces } = data.automation;
  if (!Array.isArray(built) || !Array.isArray(carried) || carried.length !== built.length || ![0, 1].includes(tripped)) return false;
  const belts = built.filter(piece => piece?.kind === 'belt').length, known = (list, id) => typeof id === 'string' && Object.hasOwn(list, id);
  return belts <= limits.belts && built.length - belts <= limits.machines && new Set(built.map(piece => piece?.square)).size === built.length
    && built.every(piece => piece && known(pieces, piece.kind) && Number.isInteger(piece.square) && piece.square >= 0 && piece.square < squareCount(data) && [0, 1, 2, 3].includes(piece.dir))
    && carried.every((type, i) => type === '' || known(data.junk.types, type) && ['belt', 'compactor'].includes(built[i].kind));
}

/** Could these be the cubes on someone's back? The number allowed in the data doesn't matter, so lowering it never breaks a save. */
const validCrunched = ({ crunched }) => Array.isArray(crunched) && crunched.length < 100 && crunched.every(value => Number.isSafeInteger(value) && value > 0);

/** Is this a complete save with possible values? junkCount: how many pieces the planet starts with. */
export function validSave(data, d, junkCount) {
  if (!d || typeof d !== 'object') return false;
  const highest = id => topLevel(data, id);
  const max = {
    cubes: Number.MAX_SAFE_INTEGER, cargo: Number.MAX_SAFE_INTEGER,
    scoop: highest('scoop'), belly: highest('belly'), wheels: highest('wheels'), squish: highest('squish'), golemTier: highest('golemTier'), golemCarry: highest('golemCarry'), golemSpeed: highest('golemSpeed'), golemCargo: Number.MAX_SAFE_INTEGER, wind: highest('wind'), magnet: highest('magnet'),
    done: 1, seen: 1, made: 1, zoom: 100,
  };
  const whole = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
  return Object.keys(max).every(k => whole(d[k], max[k])) && whole(d.slots, data.upgrades.belly.capacity[d.belly]) && whole(d.golemPieces, data.upgrades.golemCarry.pieces[d.golemCarry])
    && validLook(data, d, 'astronaut', d.look) && validLook(data, d, 'golem', d.golemLook) && validFactory(data, d) && validCrunched(d)
    && ['px', 'py', 'pz'].every(k => Number.isInteger(d[k])) && Math.abs(Math.hypot(d.px, d.py, d.pz) - SAVED_LENGTH) < 2 // on the ground
    && typeof d.alive === 'string' && d.alive.length === junkCount && /^[01]+$/.test(d.alive);
}

export const exportSave = save => JSON.stringify({ game: 'junk-golem', version: SAVE_VERSION, save });

/** Reads exported text. Returns {save} or {problem: what went wrong, in plain words}. */
export function readImport(data, text, junkCount) {
  text = text.trim();
  if (!text) return { problem: 'Nothing to load yet. Paste your save text in the box first.' };
  let d;
  try { d = JSON.parse(text); } catch (e) { return { problem: 'That isn\'t a Junk Golem save, or part of it is missing. Copy all of it and try again.' }; }
  if (!d || d.game !== 'junk-golem') return { problem: 'That isn\'t a Junk Golem save.' };
  if (d.version > SAVE_VERSION) return { problem: 'That save is from a newer version of the game. Update this game, then try again.' };
  // Each older format is brought up to date. Only the first may lack a zoom.
  if (d.version === 6) d = { ...d, version: SAVE_VERSION, save: addCrunched(d.save) };
  if ([1, 2, 3, 4, 5].includes(d.version)) d = { ...d, version: SAVE_VERSION, save: d.version === 1 || d.save?.zoom !== undefined ? updateSave(data, d.save) : null };
  if (d.version !== SAVE_VERSION || !validSave(data, d.save, junkCount)) return { problem: 'That save is damaged, so it can\'t be loaded.' };
  const save = {};
  for (const k in freshSave(data)) save[k] = d.save[k];
  return { save: migrateSave(data, save) };
}

/** Has anything been cleaned, earned or bought? */
export function hasProgress(data, d) {
  const fresh = freshSave(data);
  return d.alive.includes('0') || d.built.length > 0 || d.crunched.length > 0 || Object.keys(fresh).some(k => !['alive', 'px', 'py', 'pz', 'seen', 'zoom', 'made', 'look', 'golemLook', 'built', 'carried', 'crunched'].includes(k) && d[k] !== fresh[k]);
}

export const describeSave = d => Math.floor((1 - d.alive.replaceAll('0', '').length / d.alive.length) * 100) + '% green, ' + d.cubes + ' cubes';
