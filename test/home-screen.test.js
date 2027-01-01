// Adding the game to a phone's home screen: the icon, full screen, and staying clear of the notch and home bar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { buildGame } from '../scripts/build-game.js';
import { ICONS, drawIcon } from '../scripts/make-icons.js';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PUBLIC = new URL('../public/', import.meta.url);
const html = buildGame(ROOT);
const manifest = JSON.parse(fs.readFileSync(new URL('manifest.webmanifest', PUBLIC), 'utf8'));
const meta = name => html.match(new RegExp(`<meta name="${name}" content="([^"]*)">`))?.[1];
const link = rel => html.match(new RegExp(`<link rel="${rel}"[^>]* href="([^"]*)">`))?.[1];

test('home screen: the manifest opens the game full screen, either way up, in its own colors', () => {
  assert.equal(manifest.name, 'Junk Golem');
  assert.equal(manifest.short_name, 'Junk Golem');
  assert.equal(manifest.display, 'fullscreen');
  assert.equal(manifest.orientation, 'any');
  const background = html.match(/--bg:(#\w{6})/)[1];
  assert.equal(manifest.theme_color, background);
  assert.equal(manifest.background_color, background);
  assert.equal(meta('theme-color'), background);
});

test('home screen: the page tells iPhones to hide the Safari bars and use the icon', () => {
  assert.equal(meta('apple-mobile-web-app-capable'), 'yes');
  assert.equal(meta('apple-mobile-web-app-status-bar-style'), 'black-translucent');
  assert.equal(meta('apple-mobile-web-app-title'), 'Junk Golem');
  assert.match(meta('viewport'), /viewport-fit=cover/);
  assert.equal(link('manifest'), 'manifest.webmanifest');
  assert.equal(link('apple-touch-icon'), 'icons/apple-touch-icon.png');
});

test('home screen: every icon the page and manifest ask for is there', () => {
  for (const file of [link('icon'), link('apple-touch-icon'), ...manifest.icons.map(i => i.src)]) assert.ok(fs.existsSync(new URL(file, PUBLIC)), file);
  for (const { src, sizes } of manifest.icons) assert.equal(sizes, `${ICONS[src.replace('icons/', '')]}x${ICONS[src.replace('icons/', '')]}`);
  assert.deepEqual(Object.values(ICONS), [180, 192, 512]);
});

test('home screen: the saved icons match what the script draws', () => {
  for (const [file, size] of Object.entries(ICONS)) {
    const png = fs.readFileSync(new URL(`icons/${file}`, PUBLIC));
    assert.equal(png.readUInt32BE(16), size, file);
    assert.equal(png.readUInt32BE(20), size, file);
    // Compares the pixels, not the files: other Node versions may squeeze the same picture differently.
    const rows = zlib.inflateSync(png.subarray(41, 41 + png.readUInt32BE(33))), pixels = drawIcon(size), wide = size * 3;
    for (let y = 0; y < size; y++) {
      assert.ok(rows.subarray(y * (wide + 1) + 1, (y + 1) * (wide + 1)).equals(pixels.subarray(y * wide, (y + 1) * wide)), `${file} is out of date. Run: npm run icons`);
    }
  }
});

test('home screen: the HUD and menus stay clear of the notch and the home bar', () => {
  const rule = name => html.match(new RegExp(`^${name.replace(/[.#]/g, '\\$&')}\\{([^}]*)\\}`, 'm'))[1];
  const sides = { '#app': ['top', 'right', 'bottom', 'left'], '.over': ['top', 'right', 'left'], '.sheet': ['bottom'], '.card': ['bottom'], '.touch #stick': ['left', 'bottom'], '.touch #collectBtn': ['right', 'bottom'], '#stats': ['left', 'top'] };
  for (const [name, needed] of Object.entries(sides)) for (const side of needed) assert.ok(rule(name).includes(`env(safe-area-inset-${side})`), `${name} ignores the ${side} safe area`);
});
