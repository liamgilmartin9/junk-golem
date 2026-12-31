// npm run test:purity: checks that the rule files in src/logic/ only work with
// what they are given. They may not touch the page, storage, timers, the clock,
// sound, the network or Math.random, or reach those in a roundabout way.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FORBIDDEN = {
  'the web page (DOM)': ['document', 'window', 'navigator', 'location', 'history', 'screen', 'devicePixelRatio', 'getComputedStyle', 'matchMedia', '$',
    'alert', 'confirm', 'prompt', 'addEventListener', 'removeEventListener', 'dispatchEvent', 'Event', 'CustomEvent', 'EventTarget', 'Element', 'HTMLElement', 'Node', 'Image',
    'DOMParser', 'ResizeObserver', 'MutationObserver', 'IntersectionObserver', 'AudioContext', 'webkitAudioContext', 'Audio', 'OffscreenCanvas'],
  storage: ['localStorage', 'sessionStorage', 'indexedDB', 'caches', 'cookieStore'],
  timers: ['setTimeout', 'setInterval', 'setImmediate', 'clearTimeout', 'clearInterval', 'clearImmediate', 'requestAnimationFrame', 'cancelAnimationFrame',
    'requestIdleCallback', 'cancelIdleCallback', 'queueMicrotask', 'scheduler'],
  'the clock': ['Date', 'performance', 'Temporal', 'Intl'],
  randomness: ['crypto'],
  'the network or computer': ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'BroadcastChannel', 'Worker', 'SharedWorker', 'process', 'require', 'module'],
  'a back door to everything': ['globalThis', 'self', 'global', 'top', 'parent', 'frames', 'eval', 'Function', 'Reflect', 'with'],
};
const REASON = new Map(Object.entries(FORBIDDEN).flatMap(([reason, names]) => names.map(name => [name, reason])));

/** Splits code into words, strings and symbols, leaving out comments. Code inside `${}` is included. */
function tokenize(code) {
  const tokens = [];
  let i = 0, line = 1;
  const add = (kind, text) => tokens.push({ kind, text, line });
  const take = text => { line += text.split('\n').length - 1; i += text.length; };
  /** Reads until the } that ends a `${}`, or to the end of the file. */
  function readCode(insideTemplate) {
    let depth = 0;
    while (i < code.length) {
      const rest = code.slice(i);
      const skip = rest.match(/^(?:\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/)/);
      if (skip) { take(skip[0]); continue; }
      if (rest[0] === '`') { readTemplate(); continue; }
      const string = rest.match(/^(?:'(?:\\[\s\S]|[^'\\\n])*'|"(?:\\[\s\S]|[^"\\\n])*")/);
      if (string) { add('string', string[0].slice(1, -1)); take(string[0]); continue; }
      const last = tokens.at(-1);
      // After a value, / divides. Anywhere else it starts a pattern such as /^[01]+$/.
      const afterValue = last && (last.kind === 'word' ? !/^(return|typeof|case|in|of|do|else|void|delete)$/.test(last.text) : last.kind === 'string' || last.kind === 'number' || /^[)\]}]$/.test(last.text));
      const pattern = !afterValue && rest.match(/^\/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\[\n])+\/[a-z]*/);
      if (pattern) { add('string', pattern[0]); take(pattern[0]); continue; }
      const number = rest.match(/^\.?\d(?:[eE][+-]\d|[\w.])*/);
      if (number) { add('number', number[0]); take(number[0]); continue; }
      const word = rest.match(/^[\p{L}\p{N}_$]+/u);
      if (word) { add('word', word[0]); take(word[0]); continue; }
      if (insideTemplate && rest[0] === '}' && depth === 0) { take('}'); return; }
      if (rest[0] === '{') depth++;
      if (rest[0] === '}') depth--;
      const symbol = rest.match(/^(?:\.\.\.|\?\.(?!\d)|[\s\S])/)[0];
      add('symbol', symbol); take(symbol);
    }
  }
  function readTemplate() {
    add('string', '`'); take('`');
    while (i < code.length && code[i] !== '`') {
      if (code.startsWith('${', i)) { take('${'); add('symbol', '('); readCode(true); add('symbol', ')'); }
      else take(code[i] === '\\' ? code.slice(i, i + 2) : code[i]);
    }
    take('`');
  }
  readCode(false);
  return tokens;
}

/** Everything in this code that a rule file may not use, as {line, problem}. */
export function findImpure(code) {
  const tokens = tokenize(code), found = [];
  tokens.forEach(({ kind, text, line }, i) => {
    const before = tokens[i - 1]?.text, after = tokens[i + 1], report = problem => found.push({ line, problem });
    if (text === '\\' && kind === 'symbol') report('a name written with \\ codes, which hides what it is');
    if (kind === 'string' && (before === 'from' || before === 'import') && tokens[i - 1].kind === 'word' && !/^\.\/[\w-]+\.js$/.test(text)) report(`imports ${text}, which is not a file in src/logic/`);
    if (kind !== 'word') return;
    if (text === 'constructor') return report('uses constructor, which can run hidden code');
    if (before === '.' || before === '?.') return; // a part of something, such as game.top
    if (REASON.has(text)) report(`uses ${text}: ${REASON.get(text)}`);
    if (text === 'import' && (after?.text === '(' || after?.text === '.')) report('uses import() or import.meta');
    if (text === 'Math') {
      const part = tokens[i + 2];
      if (after?.text !== '.' && after?.text !== '?.' || part?.kind !== 'word') report('uses Math without naming the part, which could hide Math.random');
      else if (part.text === 'random') report('uses Math.random: randomness');
    }
  });
  return found;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = fileURLToPath(new URL('../src/logic/', import.meta.url));
  const files = fs.readdirSync(dir, { recursive: true }).filter(f => fs.statSync(path.join(dir, f)).isFile()).sort();
  let problems = files.length ? 0 : 1;
  if (!files.length) console.log('✖ There are no files in src/logic/ to check');
  for (const file of files) {
    const found = findImpure(fs.readFileSync(path.join(dir, file), 'utf8'));
    problems += found.length;
    console.log(`${found.length ? '✖' : '✔'} src/logic/${file}`);
    for (const { line, problem } of found) console.log(`    line ${line}: ${problem}`);
  }
  console.log(problems ? '\nRule files must get these from outside: pass in state, time and randomness.' : `\nAll ${files.length} rule files are pure.`);
  process.exit(problems ? 1 : 0);
}
