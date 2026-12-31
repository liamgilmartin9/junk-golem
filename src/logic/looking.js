/* First person: which way things are from where the golem looks. Angles are in
   radians. yaw 0 looks along the zones (east) and grows to the right; pitch
   grows upwards. */

/** The look {yaw, pitch} after turning right and up by these amounts. It stops before straight up or down. */
export function turnLook(data, look, right, up) {
  const most = data.view3d.maxPitchDegrees * Math.PI / 180;
  return { yaw: look.yaw + right, pitch: Math.max(-most, Math.min(most, look.pitch + up)) };
}

/** Turns a move on the screen (x: right, y: back) into a move on the map, so forward is where the golem looks. */
export function moveWhereLooking(move, yaw) {
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  return { x: -move.y * cos - move.x * sin, y: -move.y * sin + move.x * cos };
}

/** How far to turn right to face home, from -π to π. null when no arrow is needed: the Belly is empty, or the golem is on the pad. */
export function turnToHome(data, game, yaw) {
  const { base } = data.rusty, dx = base.x - game.golem.x, dy = base.y - game.golem.y;
  if (!(game.save.cargo > 0) || Math.hypot(dx, dy) <= base.squishRadius) return null;
  const turn = Math.atan2(dy, dx) - yaw;
  return Math.atan2(Math.sin(turn), Math.cos(turn));
}

/** Is the golem close enough to its base to use it? */
export const nearBase = (data, { golem }) => Math.hypot(golem.x - data.rusty.base.x, golem.y - data.rusty.base.y) < data.view3d.interactRadius;
