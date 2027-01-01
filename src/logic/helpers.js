import { BASE_FRAME, distanceBetween, dot, localSpot, moveFrame, placeFrom } from './planet.js';
import { regionOpen, takeJunk } from './regions.js';
import { squishPayout } from './squish.js';

/* A helper bot: {at, east: its frame on the planet, a: direction, target: the number of the junk it is going to, or null, carry: value of its load} */

/** Adds helpers at the base until there are as many as were bought. */
export function addHelpers(data, game) {
  const helpers = game.helpers.slice();
  while (helpers.length < game.save.helpers) helpers.push({ ...BASE_FRAME, target: null, carry: 0, a: 0 });
  return { ...game, helpers };
}

/** Which junk helper number `me` should go to: the nearest it can carry, in an open region, that no other helper is going to. Or null. */
export function chooseTarget(data, game, me) {
  const tier = Math.min(game.save.scoop, data.bots.helper.maxTier), { at } = game.helpers[me];
  let best = null, nearest = -Infinity; // the bigger this is, the nearer
  game.junk.forEach((j, i) => {
    if (!j.alive || data.junk.types[j.type].tier > tier || !regionOpen(data, game.save, j.region)) return;
    if (game.helpers.some((other, o) => o !== me && other.target === i)) return;
    const nearness = dot(j.at, at);
    if (nearness > nearest) { nearest = nearness; best = i; }
  });
  return best;
}

/** Step: helpers fetch junk one piece at a time, bring it home, and wait near the base when there is nothing to do. */
export function runHelpers(data, game, { dt }) {
  const { dropOffRadius, reach, speed, waitingCircle } = data.bots.helper, home = BASE_FRAME.at;
  const events = [];
  for (let i = 0; i < game.helpers.length; i++) {
    let h = { ...game.helpers[i] };
    if (!h.carry && !(h.target !== null && game.junk[h.target].alive)) h.target = chooseTarget(data, game, i);
    const target = h.carry || h.target === null ? null : game.junk[h.target];
    const goal = h.carry ? home : target?.at ?? placeFrom(data, BASE_FRAME, Math.cos(game.time + i) * waitingCircle, Math.sin(game.time + i) * waitingCircle);

    const { x, y } = localSpot(data, h, goal), d = Math.hypot(x, y) || 1;
    if (d > 4) h = { ...h, ...moveFrame(data, h, x / d * speed * dt, y / d * speed * dt), a: Math.atan2(y, x) };

    if (target && d < target.r + reach) {
      events.push({ type: 'helperCollected', at: target.at });
      const taken = takeJunk(data, game, h.target);
      game = taken.game;
      events.push(...taken.events);
      h.carry = data.junk.types[target.type].value; h.target = null;
    } else if (h.carry && distanceBetween(data, h.at, home) < dropOffRadius) {
      const cubes = squishPayout(data, game.save, h.carry);
      game = { ...game, save: { ...game.save, cubes: game.save.cubes + cubes } };
      events.push({ type: 'helperDelivered', cubes });
      h.carry = 0;
    }
    const helpers = game.helpers.slice(); helpers[i] = h;
    game = { ...game, helpers };
  }
  return { game, events };
}
