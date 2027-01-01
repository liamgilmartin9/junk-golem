// npm run icons: draws the app icon (the golem's face) and saves it in public/icons/.
// Everything is drawn with simple shapes here, so there is no image file to edit and nothing to install.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

export const ICONS = { 'apple-touch-icon.png': 180, 'icon-192.png': 192, 'icon-512.png': 512 };

// Sizes and places go from 0 to 1 across the icon, with 0,0 at the top left.
// Everything that matters stays inside the middle 80%, because some phones cut icons into a circle.
const hex = text => [1, 3, 5].map(i => parseInt(text.slice(i, i + 2), 16));
const clamp = n => Math.max(0, Math.min(1, n));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * clamp(t));

// How far a point is from the edge of a shape: below 0 is inside.
const circle = (x, y, cx, cy, r) => Math.sqrt((x - cx) ** 2 + (y - cy) ** 2) - r;
const box = (x, y, cx, cy, halfW, halfH, round) => {
  const dx = Math.abs(x - cx) - halfW + round, dy = Math.abs(y - cy) - halfH + round;
  return Math.sqrt(Math.max(dx, 0) ** 2 + Math.max(dy, 0) ** 2) + Math.min(Math.max(dx, dy), 0) - round;
};

const SKY = hex('#e2b283'), DUST = hex('#c27a45'), GROUND = hex('#8a4f2e'), FAR_JUNK = hex('#b4704a');
const BODY = hex('#d9a93f'), BODY_LIGHT = hex('#edc76a'), BODY_DARK = hex('#a8742c'), PATCH = hex('#b98a54');
const OUTLINE = hex('#3a2418'), VISOR = hex('#2a211d'), EYE = hex('#ffe9a8'), EYE_CORE = hex('#fffdf0'), GLOW = hex('#ffc24d');

// Crooked towers of squished junk in the dust behind the golem: [middle, top, half the width]
const TOWERS = [[.07, .5, .075], [.2, .62, .07], [.84, .58, .07], [.96, .43, .08]];
const EYES = [{ x: .375, r: .108 }, { x: .625, r: .108 }], EYE_Y = .49;

/** The color at one spot of the icon. `soft` is the width of one pixel, used to smooth the edges. */
function colorAt(x, y, soft) {
  let color = mix(SKY, DUST, y / .8);
  const paint = (distance, paintColor, strength = 1) => { color = mix(color, paintColor, clamp(.5 - distance / soft) * strength); };
  const blur = (distance, width, paintColor, strength) => { color = mix(color, paintColor, clamp(1 - distance / width) ** 2 * strength); };

  for (const [cx, top, halfW] of TOWERS) paint(box(x, y, cx, (top + 1) / 2, halfW, (1 - top) / 2, .012), FAR_JUNK, .55);
  paint(.81 - y, GROUND);
  blur(box(x, y, .5, .8, .25, .012, .012), .09, OUTLINE, .55); // shadow on the ground

  // antenna, a little bent
  paint(box(x - (.3 - y) * .25, y, .6, .24, .011, .075, .008), OUTLINE);
  blur(circle(x, y, .628, .165, .026), .05, GLOW, .5);
  paint(circle(x, y, .628, .165, .032), OUTLINE);
  paint(circle(x, y, .628, .165, .021), GLOW);

  // ears
  for (const side of [.178, .822]) { paint(box(x, y, side, .53, .037, .085, .02), OUTLINE); paint(box(x, y, side, .53, .023, .071, .012), BODY_DARK); }

  // the boxy head, lighter on top and darker at the bottom
  const head = box(x, y, .5, .535, .31, .25, .06);
  paint(head, OUTLINE);
  paint(head + .016, mix(BODY_LIGHT, BODY, (y - .3) / .12));
  paint(Math.max(head + .016, .715 - y), BODY_DARK);

  // a patch panel with two screws
  const patch = box(x, y, .715, .675, .062, .05, .012);
  paint(patch, BODY_DARK); paint(patch + .008, PATCH);
  paint(circle(x, y, .672, .647, .008), OUTLINE); paint(circle(x, y, .758, .703, .008), OUTLINE);

  // a small, hopeful smile
  paint(Math.max(Math.abs(circle(x, y, .47, .645, .05)) - .009, .662 - y), OUTLINE);

  // visor, then glowing eyes with lids that tilt up in the middle
  paint(box(x, y, .5, EYE_Y, .262, .137, .11), OUTLINE);
  paint(box(x, y, .5, EYE_Y, .25, .125, .1), VISOR);
  const visor = box(x, y, .5, EYE_Y, .25, .125, .1);
  for (const eye of EYES) {
    const d = circle(x, y, eye.x, EYE_Y, eye.r - .022);
    const lid = EYE_Y - .066 + Math.abs(x - .5) * .28 - .035 - y; // above this line the eye is closed
    const shape = Math.max(d, lid);
    if (visor < 0) blur(shape, .05, GLOW, .75);
    paint(shape, GLOW);
    paint(shape + .012, EYE);
    blur(circle(x, y, eye.x, EYE_Y + .012, .02), .05, EYE_CORE, 1);
    paint(circle(x, y, eye.x + (.5 - eye.x) * .12, EYE_Y + .012, .03), VISOR);
    paint(circle(x, y, eye.x + (.5 - eye.x) * .12 - .011, EYE_Y, .011), EYE_CORE);
  }
  return color;
}

/** The icon's pixels: red, green, blue for each one, row by row. No see-through parts, because iPhones turn those black. */
export function drawIcon(size) {
  const pixels = Buffer.alloc(size * size * 3);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    colorAt((x + .5) / size, (y + .5) / size, 1 / size).forEach((v, i) => { pixels[(y * size + x) * 3 + i] = Math.round(v); });
  }
  return pixels;
}

/** Packs pixels into a PNG file. */
export function makePng(size, pixels) {
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(zlib.crc32(body), body.length + 4);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0); header.writeUInt32BE(size, 4); header[8] = 8; header[9] = 2; // 8 bits each of red, green, blue
  const rows = Buffer.alloc(size * (size * 3 + 1)); // each row starts with a 0
  for (let y = 0; y < size; y++) pixels.copy(rows, y * (size * 3 + 1) + 1, y * size * 3, (y + 1) * size * 3);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', zlib.deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const folder = fileURLToPath(new URL('../public/icons/', import.meta.url));
  fs.mkdirSync(folder, { recursive: true });
  for (const [file, size] of Object.entries(ICONS)) {
    fs.writeFileSync(path.join(folder, file), makePng(size, drawIcon(size)));
    console.log(`Drew public/icons/${file} (${size}x${size})`);
  }
}
