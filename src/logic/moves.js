/* Turns keys or a drag into the same thing: a move {x, y}, at most 1 long. */

export function moveFromKeys(keys) {
  let x = 0, y = 0;
  if (keys.arrowleft || keys.a) x--;
  if (keys.arrowright || keys.d) x++;
  if (keys.arrowup || keys.w) y--;
  if (keys.arrowdown || keys.s) y++;
  if (x || y) { const m = Math.hypot(x, y); x /= m; y /= m; }
  return { x, y };
}

/** dx, dy: how far the finger or mouse is from where the drag began. */
export function moveFromDrag(dx, dy, radius) {
  const m = Math.hypot(dx, dy);
  if (m > radius) { dx *= radius / m; dy *= radius / m; }
  return { x: dx / radius, y: dy / radius };
}
