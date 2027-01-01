import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { findImpure } from '../scripts/purity-check.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

test('npm run test:purity finds nothing wrong in src/logic/', () => {
  const { scripts } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.equal(scripts['test:purity'], 'node scripts/purity-check.js');
  const run = spawnSync(process.execPath, ['scripts/purity-check.js'], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /src\/logic\/collecting\.js/);
});

const IMPURE = {
  'the page': ["document.getElementById('cv')", 'const w = window;', "$('cv')"],
  storage: ["localStorage.setItem('a', 1)", 'const { a } = sessionStorage;', 'indexedDB.open("a")'],
  timers: ['setTimeout(f, 10)', 'const wait = setInterval;', 'requestAnimationFrame(loop)'],
  'the clock': ['Date.now()', 'new Date()', 'performance.now()'],
  'Math.random': ['Math.random()', 'const r = Math . random;', 'Math?.random()', "Math['random']()", 'const { random } = Math;', 'const m = Math;', 'crypto.getRandomValues(a)'],
  'a back door': ["globalThis['local' + 'Storage']", "eval('1')", "new Function('return 1')", "f.constructor('return 1')", "import('./a.js')", 'D\\u0061te.now()'],
  'other files': ["import { a } from '../saves.js';", "import fs from 'node:fs';", "export { a } from '../saves.js';", "import '../main.js';"],
  'tricky places': ['`${Date.now()}`', '`${`${Date.now()}`}`', '`a ${ {b: 1}.b } ${Math.random()}`', '[...document.children]', 'a / 2; Date.now() / 3', "f('//'); Date.now()", "/'/.test(a); Date.now(); /'/.test(b)", '/* a */ Date.now()'],
};
for (const [what, examples] of Object.entries(IMPURE)) {
  test(`the purity check catches ${what}`, () => {
    for (const code of examples) assert.equal(findImpure(`const ok = 1;\n${code}`)[0]?.line, 2, code);
  });
}

test('the purity check allows ordinary rules', () => {
  for (const code of [
    'export const a = (state, dt, random) => Math.floor(random() * state.top) + dt;',
    "import { a } from './regions.js';",
    "// Date.now() and Math.random() are not allowed\n/* nor document */ const s = 'window', t = `Date ${s} document`;",
    '/^document$/.test(s) && s.length / 2 > Math.PI',
    'const update = game.window, { x } = game?.location;',
  ]) assert.deepEqual(findImpure(code), [], code);
});
