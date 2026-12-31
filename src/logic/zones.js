/* Zones, and how clean they are. */

export const zonesWide = data => data.rusty.zoneWidth * data.rusty.zones.length;
export const zoneAt = (data, x) => Math.min(data.rusty.zones.length - 1, Math.floor(x / data.rusty.zoneWidth));

/** How many of these pieces are in each zone. */
export function countByZone(data, junk) {
  const counts = data.rusty.zones.map(() => 0);
  junk.forEach(j => counts[j.zone]++);
  return counts;
}
export const countLeft = (data, junk) => countByZone(data, junk.filter(j => j.alive));

/** How clean a zone is, from 0 to 1. */
export const cleanFraction = (game, z) => game.zoneTotal[z] ? 1 - game.zoneLeft[z] / game.zoneTotal[z] : 1;

/** The planet's cleaned percent. Rounds down, so 100 means nothing is left. */
export function cleanedPercent(game) {
  const left = game.zoneLeft.reduce((a, b) => a + b, 0);
  return Math.floor((1 - left / game.junk.length) * 100);
}

/** Takes junk piece number i off the ground. It counts as cleaned right away. */
export function takeJunk(data, game, i) {
  const junk = game.junk.slice();
  junk[i] = { ...junk[i], alive: 0 };
  const zone = junk[i].zone, zoneLeft = countLeft(data, junk);
  const next = { ...game, junk, zoneLeft };
  if (game.cleared[zone] || zoneLeft[zone] > 0) return { game: next, events: [] };

  next.cleared = game.cleared.map((c, z) => z === zone ? 1 : c);
  const events = [{ type: 'zoneCleaned', zone }];
  if (next.cleared.every(Boolean) && !game.save.done) {
    next.save = { ...game.save, done: 1 };
    events.push({ type: 'planetCleaned' });
  }
  return { game: next, events };
}
