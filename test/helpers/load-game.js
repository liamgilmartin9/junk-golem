// Runs the real script from index.html inside Node, with a pretend web page
// around it. No game rules are copied here: index.html is read as it is, and
// only the copy in memory gets one extra line so tests can see the junk list.
import fs from 'node:fs';
import vm from 'node:vm';

const HTML = fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
export const SAVE_KEY = 'junk-golem-v1';

function gameScript() {
  const scripts = [...HTML.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  if (scripts.length !== 1) throw new Error(`Expected 1 game script in index.html, found ${scripts.length}`);
  const code = scripts[0][1];
  const end = code.lastIndexOf('}'); // the script is one { ... } block
  return new vm.Script(code.slice(0, end) + '\nglobalThis.__junk = junk;\n' + code.slice(end), {
    filename: 'index.html (game script)',
  });
}
const SCRIPT = gameScript();
const IDS = [...HTML.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);

function fakeElement(id) {
  const classes = new Set();
  const listeners = {};
  return {
    id, style: {}, textContent: '', innerHTML: '', children: [], listeners,
    classList: { add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c) },
    addEventListener: (type, fn) => (listeners[type] ??= []).push(fn),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }),
    setPointerCapture() {},
  };
}

/**
 * Start the game.
 *   save: the save in localStorage (object, or raw text)
 *   hot:  the data handed over by Claude's snapshot feature
 */
export function loadGame({ save, hot } = {}) {
  const storage = new Map();
  if (save !== undefined) storage.set(SAVE_KEY, typeof save === 'string' ? save : JSON.stringify(save));

  const els = Object.fromEntries(IDS.map(id => [id, fakeElement(id)]));
  els.map.children = Array.from({ length: 5 }, () => fakeElement());
  // Drawing commands do nothing.
  els.cv.getContext = () => new Proxy({}, { get: () => () => {}, set: () => true });

  const windowListeners = {};
  let frame, snapshot, now = 0, timers = [];
  const page = {
    document: { getElementById: id => els[id] ?? null, hidden: false },
    localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)) },
    addEventListener: (type, fn) => (windowListeners[type] ??= []).push(fn),
    requestAnimationFrame: fn => { frame = fn; },
    ResizeObserver: class { constructor(fn) { this.fn = fn; } observe() { this.fn(); } },
    setTimeout: (fn, ms) => timers.push({ fn, at: now + ms }),
    performance: { now: () => now },
    devicePixelRatio: 1,
  };
  page.window = page;
  if (hot) page.claude = { hot: { data: hot, snapshot: fn => { snapshot = fn; } } };

  vm.createContext(page);
  vm.runInContext('Math.random = () => 0.5', page); // only sparkles use it; keep runs repeatable
  SCRIPT.runInContext(page);

  const click = id => els[id].onclick();
  return {
    junk: page.__junk,
    /** Let the game run for this many seconds, in 1/20-second frames. */
    run(seconds) {
      for (let i = Math.round(seconds * 20); i > 0; i--) {
        now += 50;
        const due = timers.filter(t => t.at <= now);
        timers = timers.filter(t => t.at > now);
        due.forEach(t => t.fn());
        frame(now);
      }
    },
    key(name, down) { windowListeners[down ? 'keydown' : 'keyup'].forEach(fn => fn({ key: name })); },
    click,
    /** Press an item's button in the Shop. */
    buy(id) {
      const target = { closest: () => ({ dataset: { id } }) };
      els.rows.listeners.click.forEach(fn => fn({ target }));
    },
    /** What an item's Shop button shows. */
    shopButton(id) {
      const m = els.rows.innerHTML.match(new RegExp(`data-id="${id}"( disabled)?>([^<]*)<`));
      return m && { enabled: !m[1], label: m[2] };
    },
    text: id => String(els[id].textContent),
    isOpen: id => els[id].classList.contains('on'),
    /** Hide the page, which makes the game save, then read that save. */
    save() {
      page.document.hidden = true;
      windowListeners.visibilitychange.forEach(fn => fn());
      page.document.hidden = false;
      return this.stored();
    },
    stored: () => JSON.parse(storage.get(SAVE_KEY) ?? 'null'),
    snapshot: () => JSON.parse(JSON.stringify(snapshot())),
  };
}

const layout = loadGame().junk.map(({ type, zone, x, y }) => ({ type, zone, x, y }));
/** Every junk piece at the start of the game, in save-file order. */
export const LAYOUT = layout;

/** A complete save. `left` lists the junk pieces (by number) still on the ground. */
export function makeSave({ left = layout.keys(), ...changes } = {}) {
  const keep = new Set(left);
  return {
    cubes: 0, scoop: 0, belly: 0, wheels: 0, squish: 0, helpers: 0, wind: 0, magnet: 0,
    cargo: 0, slots: 0, alive: layout.map((_, i) => (keep.has(i) ? '1' : '0')).join(''),
    px: 1500, py: 450, done: 0, seen: 1, ...changes,
  };
}
