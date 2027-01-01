import { updateOldRusty } from './old-rusty.js';
import { topLevel } from './upgrades.js';
import { zonesWide } from './zones.js';

/* What a save looks like, and how to read and check one. Storing it is src/saves.js's job. */
export const SAVE_VERSION = 3; // 2 added zoom, 3 has today's Rusty with much more junk

const startPlace = data => ({ px: data.rusty.base.x + data.bots.golem.startRightOfBase, py: data.rusty.base.y });

/** The save of a new game. */
export const freshSave = data => ({
  cubes: 0, scoop: 0, belly: 0, wheels: 0, squish: 0, helpers: 0, wind: 0, magnet: 0, cargo: 0, slots: 0, alive: '',
  ...startPlace(data), done: 0, seen: 0, zoom: data.view3d.camera.defaultZoom,
});

/** From format 1 to 2: a save from before the camera could zoom starts at the default zoom. Leaves anything else as it is. */
export const addZoom = (data, d) => d && typeof d === 'object' && d.zoom === undefined ? { ...d, zoom: data.view3d.camera.defaultZoom } : d;

/** Brings a save from any earlier version up to date. Leaves today's saves, and anything that isn't a save, as they are. */
export const updateSave = (data, d) => updateOldRusty(data, addZoom(data, d), startPlace(data));

/** Turns any stored save, or nothing, into a complete save in today's format.
    Fields that are missing, such as zoom in a format 1 save, get starting values. */
export const migrateSave = (data, saved) => Object.assign(freshSave(data), updateSave(data, { ...freshSave(data), ...saved, zoom: saved?.zoom }));

/** The running game as a save. */
export function packSave(game) {
  return JSON.parse(JSON.stringify({
    ...game.save, alive: game.junk.map(j => j.alive ? 1 : 0).join(''), px: Math.round(game.golem.x), py: Math.round(game.golem.y),
  }));
}

/** Is this a complete save with possible values? junkCount: how many pieces the planet starts with. */
export function validSave(data, d, junkCount) {
  if (!d || typeof d !== 'object') return false;
  const highest = id => topLevel(data, id);
  const max = {
    cubes: Number.MAX_SAFE_INTEGER, cargo: Number.MAX_SAFE_INTEGER,
    scoop: highest('scoop'), belly: highest('belly'), wheels: highest('wheels'), squish: highest('squish'), helpers: highest('helper'), wind: highest('wind'), magnet: highest('magnet'),
    px: zonesWide(data), py: data.rusty.height, done: 1, seen: 1, zoom: 100,
  };
  const whole = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
  return Object.keys(max).every(k => whole(d[k], max[k])) && whole(d.slots, data.upgrades.belly.capacity[d.belly])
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
  if (d.version === 1 || d.version === 2) d = { ...d, version: SAVE_VERSION, save: d.version === 1 ? updateSave(data, d.save) : updateOldRusty(data, d.save, startPlace(data)) };
  if (d.version !== SAVE_VERSION || !validSave(data, d.save, junkCount)) return { problem: 'That save is damaged, so it can\'t be loaded.' };
  const save = {};
  for (const k in freshSave(data)) save[k] = d.save[k];
  return { save };
}

/** Has anything been cleaned, earned or bought? */
export function hasProgress(data, d) {
  const fresh = freshSave(data);
  return d.alive.includes('0') || Object.keys(fresh).some(k => !['alive', 'px', 'py', 'seen', 'zoom'].includes(k) && d[k] !== fresh[k]);
}

export const describeSave = d => Math.floor((1 - d.alive.replaceAll('0', '').length / d.alive.length) * 100) + '% green, ' + d.cubes + ' cubes';
