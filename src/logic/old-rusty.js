import { cubesMissing, nextUnlock } from './saving-up.js';
import { topLevel } from './upgrades.js';

/* Rusty used to have 158 pieces of junk, and fewer upgrade levels. This moves a
   save from then to today's Rusty. data/oldrusty.json says what there was. */

const count = entries => entries.reduce((sum, entry) => sum + entry.count, 0);
const scaleUp = (level, oldTop, newTop) => oldTop > newTop ? Math.min(level, newTop) : Math.ceil(level * newTop / oldTop);

/** Saves don't say how old they are, but the length of their junk list does. */
export const isOldRusty = (data, d) => typeof d?.alive === 'string' && d.alive.length === count(data.oldrusty.junk.flat()) && /^[01]+$/.test(d.alive);

/** The same progress on today's Rusty. Leaves any other save as it is.
    Each region keeps the same share of each kind of junk cleared, rounded down, so only a clean region stays clean.
    Upgrades keep their level or go up, so the top level stays the top. Cubes are only ever added, when there would be too few to go on.
    The player starts at its base, because there may be junk where it stood. */
export function updateOldRusty(data, d, start) {
  if (!isOldRusty(data, d)) return d;
  let at = 0;
  const old = data.oldrusty.junk.map(region => region.map(({ type, count }) => {
    const left = d.alive.slice(at, at += count).replaceAll('0', '').length;
    return { type, count, cleared: count - left };
  }));
  const junk = data.rusty.regions.flatMap((region, z) => region.junk.flatMap(({ type, count: pieces }) => {
    const same = old[z].filter(entry => entry.type === type), from = same.length ? same : old[z];
    const cleared = Math.floor(pieces * from.reduce((sum, entry) => sum + entry.cleared, 0) / count(from));
    return Array.from({ length: pieces }, (_, i) => ({ type, region: z, alive: i < cleared ? 0 : 1 }));
  }));

  const save = { ...d, ...start, alive: junk.map(j => j.alive).join('') };
  const names = { helpers: 'helper' };
  for (const [id, oldTop] of Object.entries(data.oldrusty.topLevels)) if (d[id] > 0) save[id] = scaleUp(d[id], oldTop, topLevel(data, names[id] ?? id));
  const capacity = data.upgrades.belly.capacity[save.belly];
  if (save.slots > capacity) save.slots = capacity;
  // Plays ahead to the next Scoop: a bigger Belly may be needed on the way.
  for (let ahead = save; ;) {
    const missing = cubesMissing(data, ahead, junk), { ids } = nextUnlock(data, ahead, junk);
    save.cubes += missing;
    if (!ids.length || ids.includes('scoop')) return save;
    ahead = { ...ahead, cubes: ahead.cubes + missing - data.upgrades.belly.costs[ahead.belly], belly: ahead.belly + 1 };
  }
}
