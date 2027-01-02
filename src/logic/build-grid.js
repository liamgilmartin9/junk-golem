import { cross, dot, unit } from './planet.js';

/* The grid that machines and belts snap to. The planet is wrapped in the six sides of a cube, and each side is cut into
   data.automation.grid.squares by the same number of squares. A square is one whole number. Each has four sides, 0 to 3,
   and side + 2 is the opposite one. Squares are about 55 map units wide at the base, and a bit smaller towards the edges of a side. */

const SIDES = [[[0, 1, 0], [1, 0, 0]], [[0, -1, 0], [1, 0, 0]], [[1, 0, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1]], [[0, 0, 1], [0, 1, 0]], [[0, 0, -1], [0, 1, 0]]]
  .map(([out, right]) => ({ out, right, down: cross(out, right) }));
const STEP = [[1, 0], [0, 1], [-1, 0], [0, -1]];

const across = data => data.automation.grid.squares;
export const squareCount = data => 6 * across(data) ** 2;

/** The place on a side of the cube, for x and y from -1 to 1 over that side. */
function onSide({ out, right, down }, x, y) {
  const u = Math.tan(x * Math.PI / 4), v = Math.tan(y * Math.PI / 4);
  return unit(out.map((o, k) => o + right[k] * u + down[k] * v));
}
/** A square as {side, i, j}. */
function readSquare(data, square) {
  const n = across(data), side = Math.floor(square / (n * n)), rest = square - side * n * n;
  return { side, i: rest % n, j: Math.floor(rest / n) };
}

/** The square this place is in. */
export function squareAt(data, at) {
  const n = across(data);
  let side = 0, most = -Infinity;
  SIDES.forEach(({ out }, k) => { const d = dot(out, at); if (d > most) { most = d; side = k; } });
  const index = way => Math.max(0, Math.min(n - 1, Math.floor((Math.atan(dot(way, at) / most) * 4 / Math.PI + 1) / 2 * n)));
  return side * n * n + index(SIDES[side].down) * n + index(SIDES[side].right);
}

/** The middle of a square. */
export function squarePlace(data, square) {
  const n = across(data), { side, i, j } = readSquare(data, square);
  return onSide(SIDES[side], (i + 0.5) / n * 2 - 1, (j + 0.5) / n * 2 - 1);
}

/** The square next to this one, on its side `dir`. Also over the edges of the cube. */
export function nextSquare(data, square, dir) {
  const n = across(data), { side, i, j } = readSquare(data, square), [x, y] = STEP[dir], a = i + x, b = j + y;
  if (a >= 0 && a < n && b >= 0 && b < n) return side * n * n + b * n + a;
  const over = (way, k) => way ? way * (1 + 1e-7) : (k + 0.5) / n * 2 - 1;
  return squareAt(data, onSide(SIDES[side], over(x, i), over(y, j)));
}

/** Which side of square a is square b on? null when they are not next to each other. */
export const sideTowards = (data, a, b) => [0, 1, 2, 3].find(dir => nextSquare(data, a, dir) === b) ?? null;

/** Turned a quarter to the right, as seen from above. */
export const turnRight = dir => (dir + 3) % 4;

/** The squares from one to another, both included: straight, then around one corner. turn: 1 for the corner at the other end.
    Around an edge of the cube it goes straight on for as long as that comes nearer. */
export function squarePath(data, from, to, turn = 0, longest = 400) {
  const a = readSquare(data, from), b = readSquare(data, to), path = [from];
  let now = from;
  const go = (dir, times) => { for (let k = 0; k < times && path.length <= longest; k++) path.push(now = nextSquare(data, now, dir)); };
  if (a.side === b.side) {
    const x = b.i - a.i, y = b.j - a.j, legs = [[x > 0 ? 0 : 2, Math.abs(x)], [y > 0 ? 1 : 3, Math.abs(y)]];
    if (Math.abs(y) > Math.abs(x) !== Boolean(turn)) legs.reverse();
    for (const [dir, times] of legs) go(dir, times);
    return path;
  }
  const goal = squarePlace(data, to), near = square => dot(squarePlace(data, square), goal);
  let before = null;
  while (now !== to && path.length <= longest) {
    const ways = [0, 1, 2, 3].map(dir => nextSquare(data, now, dir)).map(square => ({ square, near: near(square) })).filter(way => way.near > near(now));
    if (!ways.length) break;
    // Straight on is the side opposite to where it came from.
    const on = before === null ? null : nextSquare(data, now, (sideTowards(data, now, before) + 2) % 4);
    const next = ways.find(({ square }) => square === on) ?? ways.sort((p, q) => q.near - p.near)[0];
    before = now; path.push(now = next.square);
  }
  return path;
}
