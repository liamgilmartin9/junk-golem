import { canCarry } from './belly.js';
import { bootSpeed } from './ladder.js';
import { atPadSpot, nearestPad, padSpot, padToBuild } from './pads.js';
import { BASE_FRAME, distanceBetween, localSpot } from './planet.js';
import { topSpeed } from './vehicle-ladder.js';

/* First person: which way things are from where the player looks. Angles are in
   radians. yaw 0 looks along `east` of the player's frame (see planet.js) and grows to the right; pitch
   grows upwards. */

/** The look {yaw, pitch} after turning right and up by these amounts. It stops before straight up or down. */
export function turnLook(data, look, right, up) {
  const most = data.view3d.maxPitchDegrees * Math.PI / 180;
  return { yaw: look.yaw + right, pitch: Math.max(-most, Math.min(most, look.pitch + up)) };
}

/** Turns a move on the screen (x: right, y: back) into a move over the ground, so forward is where the player looks. */
export function moveWhereLooking(move, yaw) {
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  return { x: -move.y * cos - move.x * sin, y: -move.y * sin + move.x * cos };
}

/** How far to turn right to face a place, from -π to π. */
export function turnTowards(data, { player }, at, yaw) {
  const { x, y } = localSpot(data, player, at), turn = Math.atan2(y, x) - yaw;
  return Math.atan2(Math.sin(turn), Math.cos(turn));
}

/** What the Home arrow points to: {kind, at, radius: how close counts as there}, or null on a pad. kind is 'home' or 'pad' for the nearest SQUISH pad,
    or 'spot' for the place of a new one, when there are cubes for it and room in the Backpack. */
export function homeTarget(data, game) {
  const { player, save } = game, region = padToBuild(data, game);
  if (region !== null && canCarry(data, save) && save.cubes >= data.rusty.regions[region].pad.cost && !atPadSpot(data, game, region)) return { kind: 'spot', at: padSpot(data, region).at, radius: data.cleaning.pads.buildWithin };
  const pad = nearestPad(data, save, player.at);
  return pad.away > pad.radius ? { kind: pad.region < 0 ? 'home' : 'pad', at: pad.at, radius: pad.radius } : null;
}
/** How far to turn right to face it, from -π to π, or null without an arrow. */
export function turnToHome(data, game, yaw) {
  const target = homeTarget(data, game);
  return target && turnTowards(data, game, target.at, yaw);
}
/** How many seconds it takes to get there, walking, or in the vehicle the player drives. */
export function secondsTo(data, { player, save }, { at, radius }) {
  return Math.max(0, distanceBetween(data, player.at, at) - radius) / (save.driving ? topSpeed(data, save, save.driving) : bootSpeed(data, save));
}

/** Is the player close enough to its base to use it? */
export const nearBase = (data, { player }) => distanceBetween(data, player.at, BASE_FRAME.at) < data.view3d.interactRadius;
