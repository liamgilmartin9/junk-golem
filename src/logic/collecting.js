import { canCarry, carry, roomLeft } from './belly.js';
import { gather } from './earning.js';
import { toolOf, toolPower, toolTier } from './ladder.js';
import { playerReach, magnetPulls, pullJunk } from './magnet.js';
import { junkNear } from './patches.js';
import { localSpot, moveFrame } from './planet.js';
import { takeBites } from './regions.js';
import { playerRadius } from './vehicle-ladder.js';

/** Each new tool can handle one more kind of junk, which opens the next region. */
export const canScoop = (data, save, type) => data.junk.types[type].tier <= toolTier(data, save);

/** The radius of the widest kind of junk. */
export const widestJunk = data => Math.max(...Object.values(data.junk.types).map(type => type.radius));

/** One bite out of a piece of junk: as much as the tool is strong enough for and the Backpack has room for. Returns {game, events}. */
export function biteJunk(data, game, i) {
  const { at, region, type } = game.junk[i], taken = takeBites(data, game, [{ i, most: Math.min(toolPower(data, game.save), roomLeft(data, game.save)) }]);
  if (!taken.got.length) return { game, events: [] };
  const [{ gone, units }] = taken.got, worth = units * data.rusty.regions[region].worth, put = carry(data, taken.game.save, units, region);
  return { game: gather(data, { ...taken.game, save: put.save }, worth), events: [{ type: 'collected', at, units, worth, kind: type, gone }, ...put.events, ...taken.events] };
}

/** Is the player ready for the next bite? game.chew: how many bites are ready. It goes up by `bites` a second (data/tools.json), and never saves up more than one. */
export const readyToBite = game => game.chew > 0;

/** Step: takes bites out of the junk in reach, the nearest first, pulls metal with the magnet, and bumps into junk that is too big. */
export function collectJunk(data, game, { dt }) {
  const bodyRadius = playerRadius(data, game.save), { pullSpeed, range } = data.upgrades.magnet;
  const reach = playerReach(data, game.save), near = game.save.magnet ? Math.max(reach, range) : reach, events = [], inReach = [];
  let { junk, player } = game;
  for (const i of junkNear(data, game, player.at, near + widestJunk(data))) {
    let j = junk[i], { x: dx, y: dy } = localSpot(data, player, j.at), d = Math.hypot(dx, dy) || 1;
    if (d > j.r + near) continue;
    const can = canScoop(data, game.save, j.type), fits = canCarry(data, game.save);
    if (can && fits && magnetPulls(data, game.save, j, d)) {
      j = pullJunk(data, j, player, pullSpeed * dt);
      if (junk === game.junk) junk = junk.slice();
      junk[i] = j;
      ({ x: dx, y: dy } = localSpot(data, player, j.at)); d = Math.hypot(dx, dy) || 1;
    }
    if (!(d < j.r + reach)) continue;
    if (can && fits) inReach.push({ i, gap: d - j.r });
    else {
      events.push(can ? { type: 'bellyFull' } : { type: 'scoopTooSmall', tier: data.junk.types[j.type].tier });
      // Only junk that is too big blocks the way. With a full Belly the player can always walk home.
      const touching = j.r + bodyRadius;
      if (!can && d < touching) player = { ...player, ...moveFrame(data, player, dx - dx / d * touching, dy - dy / d * touching) };
    }
  }
  let chew = game.chew + dt * toolOf(data, game.save).bites;
  if (junk !== game.junk || player !== game.player) game = { ...game, junk, player };
  inReach.sort((a, b) => a.gap - b.gap || a.i - b.i);
  for (const { i } of inReach) {
    while (chew >= 1 && game.junk[i].alive && canCarry(data, game.save)) {
      const bite = biteJunk(data, game, i), rose = bite.events.some(({ type }) => type === 'layerCleared');
      ({ game } = bite); events.push(...bite.events); chew--;
      if (rose) break; // that is a new piece now
    }
  }
  return { game: { ...game, chew: Math.min(1, chew) }, events };
}
