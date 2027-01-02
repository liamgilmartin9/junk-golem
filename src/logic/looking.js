import { nearestPad } from './pads.js';
import { BASE_FRAME, distanceBetween, localSpot } from './planet.js';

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

/** How far to turn right to face the nearest SQUISH pad, from -π to π. null when no arrow is needed: the player carries nothing, or is on the pad. */
export function turnToHome(data, game, yaw) {
  const pad = nearestPad(data, game.save, game.player.at);
  return game.save.slots > 0 && pad.away > pad.radius ? turnTowards(data, game, pad.at, yaw) : null;
}

/** Is the player close enough to its base to use it? */
export const nearBase = (data, { player }) => distanceBetween(data, player.at, BASE_FRAME.at) < data.view3d.interactRadius;
