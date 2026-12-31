import { squishPayout } from './squish.js';
import { takeJunk } from './zones.js';

/* A helper bot: {x, y, a: direction, target: the number of the junk it is going to, or null, carry: value of its load} */

/** Adds helpers at the base until there are as many as were bought. */
export function addHelpers(data, game) {
  const { x, y } = data.rusty.base, helpers = game.helpers.slice();
  while (helpers.length < game.save.helpers) helpers.push({ x, y, target: null, carry: 0, a: 0 });
  return { ...game, helpers };
}

/** Which junk helper number `me` should go to: the nearest it can carry that no other helper is going to, or null. */
export function chooseTarget(data, game, me) {
  const tier = Math.min(game.save.scoop, data.bots.helper.maxTier), { x, y } = game.helpers[me];
  let best = null, bestDistance = Infinity;
  game.junk.forEach((j, i) => {
    if (!j.alive || data.junk.types[j.type].tier > tier) return;
    if (game.helpers.some((other, o) => o !== me && other.target === i)) return;
    const distance = Math.hypot(j.x - x, j.y - y);
    if (distance < bestDistance) { bestDistance = distance; best = i; }
  });
  return best;
}

/** Step: helpers fetch junk one piece at a time, bring it home, and wait near the base when there is nothing to do. */
export function runHelpers(data, game, { dt }) {
  const { base } = data.rusty, { dropOffRadius, reach, speed, waitingCircle } = data.bots.helper;
  const events = [];
  for (let i = 0; i < game.helpers.length; i++) {
    const h = { ...game.helpers[i] };
    if (!h.carry && !(h.target !== null && game.junk[h.target].alive)) h.target = chooseTarget(data, game, i);
    const target = h.carry || h.target === null ? null : game.junk[h.target];
    const goal = h.carry ? base : target
      ?? { x: base.x + Math.cos(game.time + i) * waitingCircle, y: base.y + Math.sin(game.time + i) * waitingCircle };

    const dx = goal.x - h.x, dy = goal.y - h.y, d = Math.hypot(dx, dy) || 1;
    if (d > 4) { h.x += dx / d * speed * dt; h.y += dy / d * speed * dt; h.a = Math.atan2(dy, dx); }

    if (target && d < target.r + reach) {
      events.push({ type: 'helperCollected', x: target.x, y: target.y });
      const taken = takeJunk(data, game, h.target);
      game = taken.game;
      events.push(...taken.events);
      h.carry = data.junk.types[target.type].value; h.target = null;
    } else if (h.carry && Math.hypot(h.x - base.x, h.y - base.y) < dropOffRadius) {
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
