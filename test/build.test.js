import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildGame } from '../scripts/build-game.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

test('the built index.html matches a fresh build', () => {
  const built = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/\r\n/g, '\n');
  // Not assert.equal: that would print the whole game twice.
  assert.ok(built === buildGame(ROOT), 'index.html is out of date. Run: npm run build');
});

test('npm run build writes the same game to index.html and dist/index.html', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'junk-golem-build-'));
  try {
    for (const name of ['src', 'data', 'public', 'scripts', 'vendor', 'package.json']) {
      fs.cpSync(path.join(ROOT, name), path.join(dir, name), { recursive: true });
    }
    const { build } = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).scripts;
    assert.equal(build, 'node scripts/build.js');
    const run = spawnSync(process.execPath, ['scripts/build.js'], { cwd: dir, encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    for (const file of ['index.html', 'dist/index.html']) {
      assert.ok(fs.readFileSync(path.join(dir, file), 'utf8') === buildGame(ROOT), file);
    }
    // The icon and manifest have to go online with the game.
    for (const file of ['manifest.webmanifest', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png']) {
      assert.ok(fs.existsSync(path.join(dir, 'dist', file)), `dist/${file} is missing`);
      assert.ok(fs.readFileSync(path.join(dir, 'dist', file)).equals(fs.readFileSync(path.join(ROOT, 'public', file))), file);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the build refuses code that would break when all files share one script', () => {
  const buildWith = (file, change) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'junk-golem-build-'));
    try {
      for (const name of ['src', 'data', 'vendor']) fs.cpSync(path.join(ROOT, name), path.join(dir, name), { recursive: true });
      const target = path.join(dir, 'src', file);
      fs.writeFileSync(target, change(fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : ''));
      return buildGame(dir);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  };
  assert.throws(() => buildWith('game.js', code => `${code}\nfunction golemPowers() {}\n`), /both have something called golemPowers/);
  assert.throws(() => buildWith('logic/random.js', code => `import { newGame } from './game.js';\n${code}`), /must come before/);
  assert.throws(() => buildWith('logic/random.js', code => `import * as regions from './regions.js';\n${code}`), /can't read/);
  assert.throws(() => buildWith('logic/extra.js', () => 'export const a = 1;\n'), /Add to SCRIPTS.*logic\/extra\.js/);
});

test('the built game is one file: no other scripts, styles or data to load', () => {
  // Three.js has unused code for downloading models, so the rest is checked without it.
  const whole = buildGame(ROOT);
  const html = whole.replace(/<script id="three">[\s\S]*?<\/script>/, '');
  assert.ok(whole.length - html.length > 300_000 && !html.includes('WebGLRenderer='), 'Three.js was not taken out');
  assert.doesNotMatch(html, /<script[^>]*\bsrc=|@import|\{\{|\bfetch\(/);
  const stylesheets = [...html.matchAll(/<link href="([^"]+)" rel="stylesheet">/g)].map(m => m[1]);
  // The web font was already there. The game still works without it.
  assert.ok(stylesheets.length <= 1 && stylesheets.every(url => url.startsWith('https://fonts.googleapis.com/')));
});
