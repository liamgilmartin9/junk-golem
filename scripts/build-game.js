// Puts src/ and data/ together into one web page. Used by `npm run build`, and
// by the test that checks the committed index.html is up to date.
import fs from 'node:fs';
import path from 'node:path';

// The game's code files, in the order they run.
// The rules in logic/ come first.
const SCRIPTS = [
  'logic/random.js', 'logic/layout.js', 'logic/moves.js', 'logic/zones.js', 'logic/driving.js', 'logic/belly.js', 'logic/magnet.js', 'logic/collecting.js',
  'logic/squish.js', 'logic/helpers.js', 'logic/windmills.js', 'logic/upgrades.js', 'logic/save-format.js', 'logic/game.js',
  'config.js', 'state.js', 'input.js', 'feedback.js', 'shop.js', 'saves.js', 'game.js', 'draw.js', 'main.js',
];

/** The rule files are modules, so tests can load them. In the page all files share one script, so this takes out `import` lines and the word `export`. */
function withoutModules(file, code) {
  const plain = code.replace(/^import \{[^}]*\} from '\.\/([\w-]+\.js)';\n/gm, (_, from) => {
    if (SCRIPTS.indexOf(`logic/${from}`) < 0 || SCRIPTS.indexOf(`logic/${from}`) > SCRIPTS.indexOf(file)) throw new Error(`In SCRIPTS in scripts/build-game.js, logic/${from} must come before ${file}`);
    return '';
  }).replace(/^export (?=const |function )/gm, '');
  if (/^\s*(import|export)\b/m.test(plain)) throw new Error(`src/${file} has an import or export the build can't read`);
  return plain;
}

/** Two files using one name would quietly replace each other's code. */
function checkNames(files) {
  const owner = new Map();
  for (const [file, code] of files) {
    for (const [, name] of code.matchAll(/^(?:const|let|function) ([\w$]+)/gm)) {
      if (owner.has(name)) throw new Error(`src/${file} and src/${owner.get(name)} both have something called ${name}`);
      owner.set(name, file);
    }
  }
}

/** Returns the finished index.html as text. `root` is the project folder. */
export function buildGame(root) {
  // Same result on Windows, where files may have different line endings.
  const read = (...file) => fs.readFileSync(path.join(root, ...file), 'utf8').replace(/\r\n/g, '\n');

  const forgotten = fs.readdirSync(path.join(root, 'src'), { recursive: true }).map(f => f.replaceAll('\\', '/')).filter(f => f.endsWith('.js') && !SCRIPTS.includes(f));
  if (forgotten.length) throw new Error(`Add to SCRIPTS in scripts/build-game.js: ${forgotten.join(', ')}`);

  const data = fs.readdirSync(path.join(root, 'data')).filter(f => f.endsWith('.json')).sort().map(f => {
    let value;
    try { value = JSON.parse(read('data', f)); }
    catch (e) { throw new Error(`data/${f} has a typo: ${e.message}`); }
    // "<" is escaped so no text in the data can end the script early.
    return `${JSON.stringify(path.basename(f, '.json'))}:${JSON.stringify(value).replaceAll('<', '\\u003c')}`;
  });

  const files = SCRIPTS.map(f => [f, withoutModules(f, read('src', f))]);
  checkNames(files);
  const script = [
    '{',
    `/* from data/ */\nconst DATA={\n${data.join(',\n')}\n};`,
    ...files.map(([f, code]) => `\n/* ===== src/${f} ===== */\n${code.trim()}`),
    '}',
  ].join('\n');
  const parts = { style: read('src', 'style.css').trim(), script };
  return read('src', 'index.html')
    .replace('<!DOCTYPE html>', () => '<!DOCTYPE html>\n<!-- Made by "npm run build". Edit src/ and data/ instead of this file. -->')
    .replace(/\{\{(style|script)\}\}/g, (_, name) => parts[name]);
}
