import { canCarry } from './belly.js';
import { golemRoom } from './ladder.js';
import { distanceBetween } from './planet.js';

/* Handing the load to the golem, which takes it to the nearest pad and comes back.
     save.golemUnits, save.golemCargo: how much junk is in its bin, and what that is worth */

/** Why the golem can't take the load now, or null: 'notFull' (it only comes for a full Backpack), 'far', or 'busy' with a full bin. */
export function handOverProblem(data, { companion, player, save }) {
  if (canCarry(data, save)) return 'notFull';
  if (companion.homing || save.golemUnits >= golemRoom(data, save)) return 'busy';
  return distanceBetween(data, companion.at, player.at) > data.cleaning.haul.nearby ? 'far' : null;
}

/** Gives the golem as much of the load as fits in its bin. Returns {game, events}, like the steps in game.js. */
export function handOver(data, game) {
  if (handOverProblem(data, game)) return { game, events: [] };
  const { save } = game, units = Math.min(save.slots, golemRoom(data, save) - save.golemUnits), worth = units === save.slots ? save.cargo : Math.floor(save.cargo / save.slots * units);
  return {
    game: {
      ...game, companion: { ...game.companion, target: null, homing: true, resting: false },
      save: { ...save, slots: save.slots - units, cargo: save.cargo - worth, golemUnits: save.golemUnits + units, golemCargo: save.golemCargo + worth },
    },
    events: [{ type: 'handedOver', units, all: units === save.slots }],
  };
}
