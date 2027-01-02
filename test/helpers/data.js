// The real numbers from data/*.json, for tests to compare the built game with.
import fs from 'node:fs';
import { upgradeCosts } from '../../src/logic/ladder.js';

const read = name => JSON.parse(fs.readFileSync(new URL(`../../data/${name}.json`, import.meta.url), 'utf8'));

export const JUNK = read('junk');
export const RUSTY = read('rusty');
export const UPGRADES = read('upgrades');
export const BOTS = read('bots');
export const FEEL = read('feel');
export const VIEW = read('view3d');
export const OLD_RUSTY = read('oldrusty');
export const LOOKS = read('looks');
export const SPECIES = read('species');
export const AUTOMATION = read('automation');
export const CLEANING = read('cleaning');
export const TOOLS = read('tools');
export const VEHICLES = read('vehicles');
export const LADDER = read('lookladder');

/** The same bundle of data the game gives to its rules. */
export const DATA = { junk: JUNK, rusty: RUSTY, upgrades: UPGRADES, bots: BOTS, feel: FEEL, view3d: VIEW, oldrusty: OLD_RUSTY, looks: LOOKS, species: SPECIES, automation: AUTOMATION, cleaning: CLEANING, tools: TOOLS, vehicles: VEHICLES, lookladder: LADDER };

export const BASE = RUSTY.base;
export const TOTAL_JUNK = RUSTY.regions.flatMap(z => z.junk).reduce((sum, j) => sum + j.count, 0);
/** The upgrades of the Shop. `steps` says how their levels grow. */
export const IDS = Object.keys(UPGRADES).filter(id => id !== 'steps');
/** Everything with looks: {its name in data/lookladder.json: how many levels it has}. The tracks of a vehicle are called rover.speed and so on. */
export const LADDER_LEVELS = { ...Object.fromEntries(IDS.map(id => [id, UPGRADES[id].levels])), ...Object.fromEntries(Object.entries(VEHICLES.kinds).flatMap(([id, { tracks }]) => Object.entries(tracks).map(([track, { levels: n }]) => [`${id}.${track}`, n]))) };
export const costs = id => upgradeCosts(DATA, id);
/** An upgrade's top level. */
export const top = id => UPGRADES[id].levels;
/** Every level of an upgrade, starting at 0. */
export const levels = id => Array.from({ length: top(id) + 1 }, (_, i) => i);
