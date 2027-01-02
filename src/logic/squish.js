import { sell } from './earning.js';
import { nearestPad } from './pads.js';

/** Step: standing on a SQUISH pad turns everything the player carries into cubes. */
export function squishAtPad(data, game) {
  if (!(game.save.slots > 0)) return { game, events: [] };
  const pad = nearestPad(data, game.save, game.player.at);
  if (pad.away >= pad.radius) return { game, events: [] };
  const sold = sell(data, { ...game, save: { ...game.save, cargo: 0, slots: 0 } }, 'hand', game.save.cargo);
  return { game: sold.game, events: [{ type: 'squished', cubes: sold.cubes, at: pad.at, region: pad.region }] };
}
