// Puts src/ and data/ together into one web page. Used by `npm run build`, and
// by the test that checks the committed index.html is up to date.
import fs from 'node:fs';
import path from 'node:path';

// The game's code files, in the order they run.
const SCRIPTS = ['config.js', 'layout.js', 'state.js', 'input.js', 'feedback.js', 'shop.js', 'saves.js', 'game.js', 'draw.js', 'main.js'];

/** Returns the finished index.html as text. `root` is the project folder. */
export function buildGame(root) {
  // Same result on Windows, where files may have different line endings.
  const read = (...file) => fs.readFileSync(path.join(root, ...file), 'utf8').replace(/\r\n/g, '\n');

  const forgotten = fs.readdirSync(path.join(root, 'src')).filter(f => f.endsWith('.js') && !SCRIPTS.includes(f));
  if (forgotten.length) throw new Error(`Add to SCRIPTS in scripts/build-game.js: ${forgotten.join(', ')}`);

  const data = fs.readdirSync(path.join(root, 'data')).filter(f => f.endsWith('.json')).sort().map(f => {
    let value;
    try { value = JSON.parse(read('data', f)); }
    catch (e) { throw new Error(`data/${f} has a typo: ${e.message}`); }
    // "<" is escaped so no text in the data can end the script early.
    return `${JSON.stringify(path.basename(f, '.json'))}:${JSON.stringify(value).replaceAll('<', '\\u003c')}`;
  });

  const script = [
    '{',
    `/* from data/ */\nconst DATA={\n${data.join(',\n')}\n};`,
    ...SCRIPTS.map(f => `\n/* ===== src/${f} ===== */\n${read('src', f).trim()}`),
    '}',
  ].join('\n');
  const parts = { style: read('src', 'style.css').trim(), script };
  return read('src', 'index.html')
    .replace('<!DOCTYPE html>', () => '<!DOCTYPE html>\n<!-- Made by "npm run build". Edit src/ and data/ instead of this file. -->')
    .replace(/\{\{(style|script)\}\}/g, (_, name) => parts[name]);
}
