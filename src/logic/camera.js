import { RADIANS } from './planet.js';

/* The third-person camera: where it stands, and how it gets there. Numbers are
   in data/view3d.json under "camera". It works in the player's frame (see planet.js),
   as if the ground around the player were flat: x is ahead, z is right, and y is up, away
   from the middle of the planet. So up never flips, wherever the player walks. Angles are as in looking.js.
     zoom: whole steps from 0 (first person) to 100 (farthest), kept in the save
     distance: how far the camera is from the player's eyes, in map units
     round: things that can hide the player: junk, or {x, y, r, height}
     boxes: walls and blocks that can hide it: {x0, x1, y0, y1, z0, z1} */

const between = (low, high, n) => Math.max(low, Math.min(high, n));

export const limitZoom = zoom => between(0, 100, zoom || 0);

/** How far away the camera is at this zoom. Each step is the same share closer or farther. pull: how many times as far in a vehicle, up to the farthest there is. */
export function zoomDistance(data, zoom, pull = 1) {
  const { minDistance, maxDistance } = data.view3d.camera;
  return zoom > 0 ? Math.min(maxDistance, pull * minDistance * (maxDistance / minDistance) ** (zoom / 100)) : 0;
}

/** The change in zoom when two fingers get `ratio` times as far apart. */
export function pinchZoom(data, ratio) {
  const { minDistance, maxDistance, pinchZoom: speed } = data.view3d.camera;
  return ratio > 0 ? -100 * speed * Math.log(ratio) / Math.log(maxDistance / minDistance) : 0;
}

/** Are these fingers pinching? Each {ox, oy: where it began, x, y}. Both must move, straight apart or together, so walking with one thumb while looking with the other is not a pinch. */
export function isPinch(a, b) {
  const dx = b.ox - a.ox, dy = b.oy - a.oy, d = Math.hypot(dx, dy) || 1;
  const along = f => ((f.x - f.ox) * dx + (f.y - f.oy) * dy) / d;
  const one = along(a), two = along(b);
  return one * two < 0 && Math.min(Math.abs(one), Math.abs(two)) > 6;
}

/** The camera for this distance: {at: {x, y, z}, yaw, pitch}. It stands behind and above the player. lift: how much steeper than usual it looks down. */
export function orbitCamera(data, player, look, distance, lift = 0) {
  const { eyeHeight, camera: c } = data.view3d, { yaw } = look;
  if (!(distance > 0)) return { at: { x: player.x, y: eyeHeight, z: player.y }, yaw, pitch: look.pitch };
  const pitch = Math.max(-c.steepestDegrees * RADIANS, look.pitch - c.farTilt * distance / c.maxDistance - lift);
  const back = distance * Math.cos(pitch), cos = Math.cos(yaw), sin = Math.sin(yaw);
  // Close up, it looks over the player's right shoulder.
  const aside = c.shoulder * Math.min(distance / c.minDistance, c.minDistance / distance);
  return {
    at: { x: player.x - back * cos - aside * sin, y: eyeHeight - distance * Math.sin(pitch) + c.height * distance, z: player.y - back * sin + aside * cos },
    yaw, pitch,
  };
}

/** How much of the way from the player's head to the camera is free, from 0 to 1. */
export function clearShare(data, head, at, round, boxes) {
  const { junkHeight, camera: { padding } } = data.view3d;
  const dx = at.x - head.x, dy = at.y - head.y, dz = at.z - head.z, flat = dx * dx + dz * dz;
  let free = at.y < padding ? Math.max(0, (head.y - padding) / -dy) : 1;

  for (const j of round) {
    if (j.alive === 0 || !flat) continue;
    const x = head.x - j.x, z = head.z - j.y, r = j.r + padding;
    const half = x * dx + z * dz, inside = x * x + z * z - r * r, root = half * half - flat * inside;
    if (inside <= 0 || half >= 0 || root <= 0) continue; // the player stands in it, it is the other way, or the line misses it
    const enter = (-half - Math.sqrt(root)) / flat, leave = (-half + Math.sqrt(root)) / flat;
    const roof = (j.height ?? junkHeight[j.type]) + padding, heightAt = t => head.y + dy * t;
    if (enter < free && heightAt(enter) < roof) free = enter;
    else if (enter < free && heightAt(leave) < roof) free = Math.min(free, (roof - head.y) / dy); // comes down onto it
  }

  for (const b of boxes) {
    let enter = -Infinity, leave = Infinity;
    for (const [from, step, low, high] of [[head.x, dx, b.x0, b.x1], [head.y, dy, b.y0, b.y1], [head.z, dz, b.z0, b.z1]]) {
      const one = (low - padding - from) / (step || 1e-9), two = (high + padding - from) / (step || 1e-9);
      enter = Math.max(enter, Math.min(one, two)); leave = Math.min(leave, Math.max(one, two));
    }
    if (enter > 0 && enter <= leave && enter < free) free = enter;
  }
  return free;
}

const headOf = (data, player) => ({ x: player.x, y: data.view3d.eyeHeight, z: player.y });

/** The smallest lift that leaves the camera enough room, so it looks over high junk right behind the player instead of ending up inside the player. */
function chooseLift(data, player, look, distance, round, boxes) {
  const { keepDistance, minDistance } = data.view3d.camera;
  const enough = Math.min(1, Math.max(keepDistance, minDistance / distance)), head = headOf(data, player);
  let best = 0, most = 0;
  for (let lift = 0; lift < Math.PI / 2; lift += 0.05) {
    const free = clearShare(data, head, orbitCamera(data, player, look, distance, lift).at, round, boxes);
    if (free >= enough) return lift;
    if (free > most + 0.01) { most = free; best = lift; }
  }
  return best;
}

/** Part of the way from one number to another. The same speed at any frame rate. */
const ease = (from, to, speed, dt) => Math.abs(to - from) < 1e-3 ? to : to + (from - to) * Math.exp(-speed * dt);

/** A camera that is already where it should be, for a new or loaded game.
    scene: {player, look, zoom, pull, round, boxes} */
export function newCamera(data, scene) {
  const { player, look, zoom, pull } = scene;
  const still = { x: player.x, y: player.y, distance: zoomDistance(data, zoom, pull), lift: 0, liftGoal: 0, share: 1, lookPitch: look.pitch };
  return moveCamera(data, still, scene, Infinity);
}

/** The camera dt seconds later. Besides its own numbers it has {at, yaw, pitch} to draw with, and lookPitch: how far up the player may look now. */
export function moveCamera(data, camera, { player, look, zoom, pull, round, boxes }, dt) {
  const c = data.view3d.camera, goal = zoomDistance(data, zoom, pull);
  let distance = ease(camera.distance, goal, c.zoomSmoothing, dt);
  if (Math.abs(distance - goal) < 0.5) distance = goal;
  const x = ease(camera.x, player.x, c.followSmoothing, dt), y = ease(camera.y, player.y, c.followSmoothing, dt);
  const highest = c.lookUpDegrees * RADIANS;
  const lookPitch = goal > 0 && look.pitch > highest ? ease(look.pitch, highest, c.zoomSmoothing, dt) : look.pitch;
  const aim = { yaw: look.yaw, pitch: lookPitch };
  if (!distance) return { x, y, distance, lift: 0, liftGoal: 0, share: 1, lookPitch, ...orbitCamera(data, player, aim, 0) };

  // In first person the camera is fixed to the player. Farther out it follows a little later.
  const loose = Math.min(1, distance / c.minDistance);
  const followed = { x: player.x + (x - player.x) * loose, y: player.y + (y - player.y) * loose };
  // Eased twice, so tilting starts as gently as it ends. Coming back down is slower, or the camera would bob between two pieces of junk.
  const wanted = chooseLift(data, player, aim, distance, round, boxes);
  // Squeezed close to the player, it goes up faster, so the player doesn't fade for long.
  const speed = c.liftSmoothing * (wanted > camera.lift && camera.share * distance < c.minDistance ? c.squeezedLift : 1);
  const liftGoal = ease(camera.liftGoal, wanted, wanted > camera.liftGoal ? speed : speed / 4, dt);
  const lift = ease(camera.lift, liftGoal, speed, dt);
  const orbit = orbitCamera(data, followed, aim, distance, lift), head = headOf(data, player);
  const free = clearShare(data, head, orbit.at, round, boxes);
  const share = ease(camera.share, free, free < camera.share ? c.pullInSmoothing : c.letOutSmoothing, dt);
  const part = k => head[k] + (orbit.at[k] - head[k]) * share;
  return { x, y, distance, lift, liftGoal, share, lookPitch, at: { x: part('x'), y: Math.max(c.padding, part('y')), z: part('z') }, yaw: orbit.yaw, pitch: orbit.pitch };
}
