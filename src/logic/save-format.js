import { squareCount } from './build-grid.js';
import { carriedBy, worthsOf } from './factory.js';
import { movedToPlanet } from './flat-rusty.js';
import { fixLook, startLook, validLook } from './looks.js';
import { addLooks, helpersToGolem } from './old-helpers.js';
import { updateOldRusty } from './old-rusty.js';
import { toBigNumbers } from './old-numbers.js';
import { mostCarried } from './belly.js';
import { ownedVehicles } from './vehicle-ladder.js';
import { golemRoom, toolOf, topLevel } from './ladder.js';
import { shortNumber } from './numbers.js';
import { topPieces } from './piles.js';
import { BASE_FRAME, SAVED_LENGTH, placeFrom, savedPlace } from './planet.js';

/* What a save looks like, and how to read and check one. Storing it is src/saves.js's job. */
export const SAVE_VERSION = 9; // 2 added zoom, 3 has much more junk, 4 is the round planet with regions, 5 has the astronaut and golem, 6 has what was built, 7 has crunched cubes on the player's back, 8 has layers, big numbers, sell pads and milestones, 9 has vehicles and their parts

const startPlace = data => savedPlace(placeFrom(data, BASE_FRAME, data.bots.player.startRightOfBase, 0));

/** The save of a new game. made: has the player been through the character creator? look, golemLook: see looks.js.
    scoop: the tool power, belly: the Backpack, wheels: the Boots, squish: the sell value, golem: Golem power. What they do is in ladder.js.
    slots, cargo: how much junk the player carries and what it is worth, see belly.js. golemUnits, golemCargo: the same for the golem's bin.
    crumbs: hundredths of a cube, see earning.js
    alive: 1 or 0 for every piece, is it on the ground? piles: [layers left, junk the top one rose with, junk below it] for every patch, see piles.js.
    bitten: [piece, junk left in it] for pieces that are partly gone. Without piles, `alive` alone says how much is left.
    pads: is the sell pad of each region built? boosts: how many milestones each region reached
    parts: what was found for vehicles, see finds.js. vehicles: {name: {speed, cargo, power, look, px, py, pz: where it stands}}, driving, last: see riding.js
    built: machines and belts, see factory-net.js. carried, worths: the type of junk on each of them, or '', and what it is worth. tripped: is the power out? */
export const freshSave = data => ({
  cubes: 0, crumbs: 0, scoop: 0, belly: 0, wheels: 0, squish: 0, golem: 0, wind: 0, magnet: 0, cargo: 0, slots: 0, alive: '', piles: [], bitten: [],
  ...startPlace(data), done: 0, seen: 0, zoom: data.view3d.camera.defaultZoom,
  golemCargo: 0, golemUnits: 0, made: 0, look: startLook(data, 'astronaut'), golemLook: startLook(data, 'golem'),
  built: [], carried: [], worths: [], tripped: 0, pads: data.rusty.regions.map(() => 0), boosts: data.rusty.regions.map(() => 0),
  parts: [], vehicles: {}, driving: '', last: '',
});

/** From format 1 to 2: a save from before the camera could zoom starts at the default zoom. Leaves anything else as it is. */
export const addZoom = (data, d) => d && typeof d === 'object' && d.zoom === undefined ? { ...d, zoom: data.view3d.camera.defaultZoom } : d;

/** From format 5 to 6: nothing was built yet. Leaves anything else as it is. */
export const addFactory = d => d && typeof d === 'object' && d.built === undefined ? { ...d, built: [], carried: [], tripped: 0 } : d;

/** From format 6 to 7: nothing was crunched yet. Leaves anything else as it is. Format 8 has pads, and counts cubes on the back in `slots`. */
export const addCrunched = d => d && typeof d === 'object' && d.crunched === undefined && d.pads === undefined ? { ...d, crunched: [] } : d;

/** From format 8 to 9: there were no vehicles yet. Parts from patches that are already clear are found when it is loaded, see loadSave in game.js. */
export const addVehicles = d => d && typeof d === 'object' && d.parts === undefined ? { ...d, parts: [], vehicles: {}, driving: '', last: '' } : d;

/** Brings a save from any earlier version up to date. Leaves today's saves, and anything that isn't a save, as they are. */
export const updateSave = (data, d) => addVehicles(toBigNumbers(data, addCrunched(addFactory(addLooks(data, helpersToGolem(data, movedToPlanet(updateOldRusty(data, addZoom(data, d), startPlace(data)), startPlace(data))))))));

/** Turns any stored save, or nothing, into a complete save in today's format.
    Fields that are missing, such as zoom in a format 1 save, get starting values. So do looks that don't exist. A factory that can't be right is left out. */
export function migrateSave(data, saved) {
  const fresh = freshSave(data), save = Object.assign(freshSave(data), updateSave(data, { ...fresh, ...saved, zoom: saved?.zoom, pz: saved?.pz, pads: saved ? saved.pads : fresh.pads }));
  const factory = validFactory(data, save) ? {} : { built: [], carried: [], worths: [], tripped: 0 };
  const vehicles = mendVehicles(data, save), owned = id => Object.hasOwn(vehicles, id) ? id : '';
  const whole = { ...save, ...factory, parts: validParts(data, save.parts) ? save.parts : [], vehicles, driving: owned(save.driving), last: owned(save.last) || owned(save.driving), ...validRegionList(data, save.pads, 1) ? {} : { pads: fresh.pads }, ...validRegionList(data, save.boosts, data.cleaning.milestones.length) ? {} : { boosts: fresh.boosts }, ...validPiles(save) ? {} : { piles: [], bitten: [] },
    look: fixLook(data, save, 'astronaut', save.look), golemLook: fixLook(data, save, 'golem', save.golemLook) };
  return Object.fromEntries(Object.keys(fresh).map(k => [k, whole[k]])); // leaves out what only older formats had
}

/** The pieces that are partly gone. */
const bittenPieces = ({ junk, patches, piles }) => patches.flatMap((patch, p) => topPieces(patch, piles[p]).filter(([i, full]) => junk[i].alive && junk[i].left < full).map(([i]) => [i, junk[i].left]));

/** The running game as a save. */
export function packSave(game) {
  return JSON.parse(JSON.stringify({
    ...game.save, alive: game.junk.map(j => j.alive ? 1 : 0).join(''), piles: game.piles.map(({ below, layers, upper }) => [layers, upper, below]), bitten: bittenPieces(game),
    ...savedPlace(game.player.at), vehicles: Object.fromEntries(Object.entries(game.save.vehicles).map(([id, vehicle]) => [id, { ...vehicle, ...savedPlace((id === game.save.driving ? game.player : game.parked[id]).at) }])), carried: carriedBy(game.line), worths: worthsOf(game.line),
  }));
}

const wholeNumber = (n, max = Number.MAX_SAFE_INTEGER) => Number.isInteger(n) && n >= 0 && n <= max;
const validRegionList = (data, list, most) => Array.isArray(list) && list.length === data.rusty.regions.length && list.every(n => wholeNumber(n, most));
/** Do these look like piles? Whether they fit the planet is checked when they are loaded (see loadSave in game.js). */
const validPiles = ({ bitten, piles }) => Array.isArray(piles) && piles.every(pile => Array.isArray(pile) && pile.length === 3 && pile.every(n => wholeNumber(n)))
  && Array.isArray(bitten) && bitten.every(one => Array.isArray(one) && one.length === 2 && one.every(n => wholeNumber(n)));

/** Is this a place on the ground? */
const validPlace = d => ['px', 'py', 'pz'].every(k => Number.isInteger(d[k])) && Math.abs(Math.hypot(d.px, d.py, d.pz) - SAVED_LENGTH) < 2;
/** Only parts that exist, each once. */
const validParts = (data, parts) => Array.isArray(parts) && new Set(parts).size === parts.length && parts.every(id => typeof id === 'string' && Object.hasOwn(data.vehicles.parts, id));
const validVehicle = (data, d, id) => Object.hasOwn(data.vehicles.kinds, id) && Boolean(d.vehicles[id]) && typeof d.vehicles[id] === 'object' && validPlace(d.vehicles[id]) && validLook(data, d, id, d.vehicles[id].look)
  && Object.entries(data.vehicles.kinds[id].tracks).every(([track, { levels }]) => wholeNumber(d.vehicles[id][track], levels));
const isObject = d => Boolean(d) && typeof d === 'object' && !Array.isArray(d);
const validVehicles = (data, d) => isObject(d.vehicles) && ownedVehicles(d).every(id => validVehicle(data, d, id)) && [d.driving, d.last].every(id => id === '' || typeof id === 'string' && Object.hasOwn(d.vehicles, id));
/** The vehicles of a save, without what can't be right. A look that doesn't exist becomes the starting one. */
const mendVehicles = (data, d) => {
  const known = Object.entries(isObject(d.vehicles) ? d.vehicles : {}).filter(([id, one]) => isObject(one) && Object.hasOwn(data.vehicles.kinds, id));
  const vehicles = Object.fromEntries(known.map(([id, one]) => [id, { ...one, look: fixLook(data, d, id, one.look) }]));
  return Object.fromEntries(Object.entries(vehicles).filter(([id]) => validVehicle(data, { ...d, vehicles }, id)));
};

/** Could this factory have been built? Each piece on its own square, no more than the limits, and only belts and compactors carry junk. */
export function validFactory(data, { built, carried, tripped, worths }) {
  const { limits, pieces } = data.automation;
  if (!Array.isArray(built) || !Array.isArray(carried) || carried.length !== built.length || !Array.isArray(worths) || worths.length !== built.length || !worths.every(n => wholeNumber(n)) || ![0, 1].includes(tripped)) return false;
  const belts = built.filter(piece => piece?.kind === 'belt').length, known = (list, id) => typeof id === 'string' && Object.hasOwn(list, id);
  return belts <= limits.belts && built.length - belts <= limits.machines && new Set(built.map(piece => piece?.square)).size === built.length
    && built.every(piece => piece && known(pieces, piece.kind) && Number.isInteger(piece.square) && piece.square >= 0 && piece.square < squareCount(data) && [0, 1, 2, 3].includes(piece.dir))
    && carried.every((type, i) => type === '' || known(data.junk.types, type) && ['belt', 'compactor'].includes(built[i].kind));
}

/** Is this a complete save with possible values? junkCount: how many pieces the planet starts with. */
export function validSave(data, d, junkCount) {
  if (!d || typeof d !== 'object') return false;
  const highest = id => topLevel(data, id);
  const max = {
    cubes: data.cleaning.mostCubes, crumbs: 99, cargo: Number.MAX_SAFE_INTEGER, golemCargo: Number.MAX_SAFE_INTEGER, done: 1, seen: 1, made: 1, zoom: 100,
    ...Object.fromEntries(['scoop', 'belly', 'wheels', 'squish', 'golem', 'wind', 'magnet'].map(id => [id, highest(id)])),
  };
  return Object.keys(max).every(k => wholeNumber(d[k], max[k])) && validRegionList(data, d.pads, 1) && validRegionList(data, d.boosts, data.cleaning.milestones.length) && validPiles(d)
    && validParts(data, d.parts) && validVehicles(data, d) && wholeNumber(d.slots, mostCarried(data, d)) && wholeNumber(d.golemUnits, golemRoom(data, d))
    && validLook(data, d, 'astronaut', d.look) && validLook(data, d, 'golem', d.golemLook) && validFactory(data, d)
    && validPlace(d)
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
  if ([1, 2, 3, 4, 5, 6, 7, 8].includes(d.version)) d = { ...d, version: SAVE_VERSION, save: d.save?.parts === undefined && (d.save?.pads === undefined) === (d.version < 8) && (d.version === 1 || d.save?.zoom !== undefined) ? updateSave(data, d.save) : null };
  if (d.version !== SAVE_VERSION || !validSave(data, d.save, junkCount)) return { problem: 'That save is damaged, so it can\'t be loaded.' };
  return { save: migrateSave(data, d.save) };
}

/** Has anything been cleaned, earned or bought? */
export function hasProgress(data, d) {
  const fresh = freshSave(data), counts = Object.keys(fresh).filter(k => typeof fresh[k] === 'number' && !['px', 'py', 'pz', 'seen', 'zoom', 'made'].includes(k));
  return d.alive.includes('0') || d.built.length > 0 || d.parts.length > 0 || d.bitten.length > 0 || counts.some(k => d[k] !== fresh[k]);
}

export const describeSave = (data, d) => `${toolOf(data, d).name}, tool power level ${d.scoop}, ${shortNumber(d.cubes)} cubes`;
