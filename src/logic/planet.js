/* Places and ways on a round planet. Its middle is at 0,0,0.
     at: a place on the ground, as an arrow of length 1 from the middle of the planet, [x, y, z]
     frame: {at, east}: a place, and an arrow along the ground there. Angle 0 is that way, and angles
       grow to the right. A frame moves along with whoever walks, so a straight walk keeps its angle and there
       are no poles where directions go wrong.
     Close to a frame everything works as on a flat map: x along `east` and y to its right, in map units. */

export const RADIANS = Math.PI / 180;
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** s of one arrow and t of another, added up. */
const mix3 = (a, s, b, t) => [a[0] * s + b[0] * t, a[1] * s + b[1] * t, a[2] * s + b[2] * t];
/** The same arrow, 1 long. */
export const unit = a => { const d = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / d, a[1] / d, a[2] / d]; };
/** The arrow along the ground to the right of `east`. */
export const rightOf = ({ at, east }) => cross(east, at);

/** A frame at this place, when it doesn't matter which way it faces. Always the same one for the same place. */
export function frameAt(at) {
  const other = Math.abs(at[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1];
  return { at, east: unit(cross(other, at)) };
}

/** How far apart two places are, walking. */
export const distanceBetween = (data, a, b) => 2 * data.rusty.radius * Math.asin(Math.min(1, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 2));

/** A quick check whether two places are closer than `range`. nearness: see nearnessOf. */
export const isNear = (a, b, nearness) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] > nearness;
/** What isNear needs for this range in map units. */
export const nearnessOf = (data, range) => Math.cos(Math.min(Math.PI, range / data.rusty.radius));

/** Where a place is from this frame: {x, y}, in map units along the ground. The distance and direction are right however far it is. */
export function localSpot(data, frame, place) {
  const { at, east } = frame, right = rightOf(frame), x = dot(place, east), y = dot(place, right), side = Math.hypot(x, y), up = dot(place, at);
  if (side < 1e-12) return { x: up < 0 ? Math.PI * data.rusty.radius : 0, y: 0 };
  const stretch = data.rusty.radius * Math.atan2(side, up) / side;
  return { x: x * stretch, y: y * stretch };
}

/** The frame after moving x along `east` and y to the right, in one straight line over the ground. */
export function moveFrame(data, frame, x, y) {
  const d = Math.hypot(x, y);
  if (!d) return frame;
  const { at, east } = frame, right = rightOf(frame), cos = x / d, sin = y / d, angle = d / data.rusty.radius, c = Math.cos(angle), s = Math.sin(angle);
  const ahead = mix3(east, cos, right, sin), side = mix3(right, cos, east, -sin);
  const newAt = unit(mix3(at, c, ahead, s)), turned = mix3(mix3(ahead, c, at, -s), cos, side, -sin);
  return { at: newAt, east: unit(mix3(turned, 1, newAt, -dot(turned, newAt))) }; // exact again, so small errors don't add up
}
export const placeFrom = (data, frame, x, y) => moveFrame(data, frame, x, y).at;

/** The base is on top of the planet. Bearing 0 is its `east`. */
export const BASE_FRAME = { at: [0, 1, 0], east: [1, 0, 0] };
/** The frame at so many degrees away from a place, in the direction `bearing`, also in degrees. Used by the map in data/. */
export function frameTowards(data, from, { away, bearing }) {
  const d = away * RADIANS * data.rusty.radius;
  return moveFrame(data, from, d * Math.cos(bearing * RADIANS), d * Math.sin(bearing * RADIANS));
}
/** Where a place is from the base: {away, bearing from 0 to 360}, in degrees. */
export function fromBase(data, place, from = BASE_FRAME) {
  const { x, y } = localSpot(data, from, place);
  return { away: Math.hypot(x, y) / data.rusty.radius / RADIANS, bearing: (Math.atan2(y, x) / RADIANS + 360) % 360 };
}

/* Saves keep a place as three whole numbers from -10000 to 10000. */
export const SAVED_LENGTH = 10000;
export const savedPlace = at => ({ px: Math.round(at[0] * SAVED_LENGTH), py: Math.round(at[1] * SAVED_LENGTH), pz: Math.round(at[2] * SAVED_LENGTH) });
export const readPlace = ({ px, py, pz }) => unit([px, py, pz]);
