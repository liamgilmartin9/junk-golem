// The real numbers from data/*.json, for tests to compare the built game with.
import fs from 'node:fs';

const read = name => JSON.parse(fs.readFileSync(new URL(`../../data/${name}.json`, import.meta.url), 'utf8'));

export const JUNK = read('junk');
export const RUSTY = read('rusty');
export const UPGRADES = read('upgrades');
export const BOTS = read('bots');
export const FEEL = read('feel');

export const BASE = RUSTY.base;
export const HEIGHT = RUSTY.height;
export const WIDTH = RUSTY.zoneWidth * RUSTY.zones.length;
export const TOTAL_JUNK = RUSTY.zones.flatMap(z => z.junk).reduce((sum, j) => sum + j.count, 0);
/** An upgrade's top level: one level for each cost. */
export const top = id => UPGRADES[id].costs.length;
/** Every level of an upgrade, starting at 0. */
export const levels = id => Array.from({ length: top(id) + 1 }, (_, i) => i);
