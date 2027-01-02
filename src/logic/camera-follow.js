import { RADIANS } from './planet.js';

/* The camera turns by itself, so walking never needs a hand on it. Only to the left and right: up and down stay as the player chose.
   How fast it turns depends on how far to the side the player pushes. The move is always relative to the camera, so a push to
   the side walks in a wide, steady circle until the player pushes ahead again.
   The numbers are `follow` in data/view3d.json. A vehicle replaces some of them with `camera.follow` in data/vehicles.json.
     follow: {rate: how fast it turns now, in radians a second, strength: from 0 to 1, how much it may turn while it eases back in,
       wait: seconds until the player has let go of the camera long enough, hand: {x, y}: how far the player just moved it, in pixels,
       swing: null, or how many seconds ago the camera began to swing home} */

export const newFollow = () => ({ rate: 0, strength: 0, wait: 0, hand: { x: 0, y: 0 }, swing: null });

/** How far this move on the screen goes to the side, from -1 (left) to 1. 0 straight ahead, straight back, and for tiny pushes. */
export function pushAside({ backDegrees, deadZone, sideCurve, straightDegrees }, { x, y }) {
  const size = Math.min(1, Math.hypot(x, y));
  if (size <= deadZone) return 0;
  const fromMiddle = Math.atan2(Math.abs(x), Math.abs(y)) / RADIANS, still = y > 0 ? backDegrees : straightDegrees; // 0 is straight ahead or back, 90 is sideways
  const share = Math.max(0, (fromMiddle - still) / (90 - still));
  return Math.sign(x) * Math.sin(share * Math.PI / 2) ** sideCurve * (size - deadZone) / (1 - deadZone);
}

/** The player moved the camera by this many pixels. That takes over at once, and stops a swing. Trembling fingers and tiny bumps of the mouse don't count. */
export function handMoved(data, follow, { dx, dy, mouse }) {
  const { bump, resumeSeconds } = data.view3d.follow, hand = { x: follow.hand.x + dx, y: follow.hand.y + dy };
  if (!dx && !dy || Math.hypot(hand.x, hand.y) < (mouse ? bump.mouse : bump.touch)) return { ...follow, hand };
  return { rate: 0, strength: 0, wait: resumeSeconds, hand, swing: null };
}

export const startSwing = follow => ({ ...follow, rate: 0, swing: 0 });

/** Which share of the way home is left to go at this time of the swing. It starts and ends gently. */
const swingLeft = share => 1 - share * share * (3 - 2 * share);

/** The camera dt seconds later: {follow, yaw}.
      move: the push on the screen, {x: right, y: back}. on: may it follow now? speed: as the player set it, 1 is normal
      sweep: 'touch' or 'mouse' while sweeping with that. vehicle: in one, its speed as a share of its top speed
      home: how far to turn right to face home, if there is a way to show. calm: is motion reduced? */
export function stepFollow(data, follow, { yaw, move, dt, on, speed, sweep = null, vehicle = null, home = null, calm = false }) {
  const base = data.view3d.follow, n = vehicle === null ? base : { ...base, ...data.vehicles.camera.follow };
  const fade = Math.exp(-dt / base.bump.seconds), hand = { x: follow.hand.x * fade, y: follow.hand.y * fade }, wait = Math.max(0, follow.wait - dt);

  if (follow.swing !== null) {
    const age = follow.swing + dt, still = { rate: 0, strength: 0, wait: 0, hand };
    if (home === null) return { yaw, follow: { ...still, swing: null } };
    if (calm || age >= base.homeSeconds) return { yaw: yaw + home, follow: { ...still, swing: null } };
    return { yaw: yaw + home * (1 - swingLeft(age / base.homeSeconds) / swingLeft(follow.swing / base.homeSeconds)), follow: { ...still, swing: age } };
  }

  const most = !on || wait > 0 ? 0 : sweep ? base.sweep[sweep] : 1;
  if (!most) return { yaw, follow: { rate: 0, strength: 0, wait, hand, swing: null } };
  const strength = Math.min(most, follow.strength + dt / base.easeInSeconds);

  const fastest = n.turnDegrees + ((n.fastTurnDegrees ?? n.turnDegrees) - n.turnDegrees) * Math.min(1, vehicle ?? 0);
  const goal = pushAside(n, move) * strength * Math.min(n.mostDegrees, fastest * speed * (calm ? n.calmShare : 1)) * RADIANS;
  const smoothing = Math.abs(goal) < Math.abs(follow.rate) ? n.stopSmoothing : n.startSmoothing, left = Math.exp(-smoothing * dt);
  let rate = goal + (follow.rate - goal) * left;
  if (!goal && Math.abs(rate) < 0.5 * RADIANS) rate = 0;
  return { yaw: yaw + goal * dt + (follow.rate - goal) * (1 - left) / smoothing, follow: { rate, strength, wait, hand, swing: null } };
}
