// Puts src/, data/ and Three.js (vendor/) together into one web page. Used by `npm run build`, and
// by the test that checks the committed index.html is up to date.
import fs from 'node:fs';
import path from 'node:path';

// The game's code files, in the order they run.
// The rules in logic/ come first.
const SCRIPTS = [
  'logic/random.js', 'logic/numbers.js', 'logic/planet.js', 'logic/ladder.js', 'logic/look-ladder.js', 'logic/vehicle-ladder.js', 'logic/piles.js', 'logic/earning.js', 'logic/build-grid.js', 'logic/finds.js', 'logic/regions.js', 'logic/factory-net.js', 'logic/saving-up.js', 'logic/pads.js', 'logic/layout.js', 'logic/moves.js', 'logic/garage-place.js', 'logic/driving.js', 'logic/riding.js', 'logic/garage.js', 'logic/belly.js', 'logic/magnet.js', 'logic/patches.js', 'logic/collecting.js', 'logic/sweeping.js', 'logic/chain.js', 'logic/settings.js', 'logic/aiming.js', 'logic/reaching.js', 'logic/looking.js', 'logic/nearest-thing.js', 'logic/camera.js', 'logic/camera-follow.js',
  'logic/squish.js', 'logic/hauling.js', 'logic/companion.js', 'logic/factory.js', 'logic/income.js', 'logic/building.js', 'logic/looks.js', 'logic/windmills.js', 'logic/upgrades.js', 'logic/old-rusty.js', 'logic/old-numbers.js', 'logic/flat-rusty.js', 'logic/old-helpers.js', 'logic/save-format.js', 'logic/game.js',
  'config.js', 'state.js', 'input.js', 'map.js', 'settings.js', 'sound.js', 'feedback.js', 'garage-screen.js', 'actions.js', 'shop.js', 'production.js', 'creator.js', 'saves.js', 'game.js', 'draw.js',
  'shapes3d.js', 'ladder3d.js', 'squisher3d.js', 'windmills3d.js', 'scene3d.js', 'figures3d.js', 'player3d.js', 'golem3d.js', 'vehicles3d.js', 'factory3d.js', 'cleaning3d.js', 'build-mode.js', 'input3d.js', 'draw3d.js', 'looks-debug.js', 'main.js',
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

/** Three.js comes as two modules. This turns them into one plain script that makes a single THREE, with nothing to install or download. */
export function bundleThree(core, main) {
  // "a as Vector2,Box3" becomes "Vector2:a,Box3"
  const list = (names, write) => names.split(',').map(n => n.split(' as ')).map(([from, to]) => to ? write(from, to) : from).join(',');
  const swap = (code, pattern, text) => {
    if (code.match(new RegExp(pattern, 'g'))?.length !== 1) throw new Error(`vendor/three has changed: can't find ${pattern} exactly once`);
    return code.replace(pattern, text);
  };
  const exported = /\bexport\{([^}]*)\};?\s*$/;
  const returned = (_, names) => list(names, (from, to) => `${to}:${from}`);
  core = swap(core, exported, (...m) => `return{${returned(...m)}};`);
  main = swap(main, /\bimport\{([^}]*)\}from"\.\/three\.core\.min\.js";/, (_, names) => `const{${list(names, (from, to) => `${from}:${to}`)}}=core;`);
  main = swap(main, /\bexport\{[^}]*\}from"\.\/three\.core\.min\.js";/, '');
  main = swap(main, exported, (...m) => `return{...core,${returned(...m)}};`);
  return `const THREE=(()=>{'use strict';\nconst core=(()=>{${core.trim()}})();\n${main.trim()}\n})();`;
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
  const three = bundleThree(read('vendor', 'three', 'three.core.min.js'), read('vendor', 'three', 'three.module.min.js'));
  const parts = { style: read('src', 'style.css').trim(), three, script };
  return read('src', 'index.html')
    .replace('<!DOCTYPE html>', () => '<!DOCTYPE html>\n<!-- Made by "npm run build". Edit src/ and data/ instead of this file. -->')
    .replace(/\{\{(style|three|script)\}\}/g, (_, name) => parts[name]);
}
