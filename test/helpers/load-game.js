// Runs the real script from index.html inside Node, with a pretend web page
// around it. No game rules are copied here: index.html is read as it is, and
// only the copy in memory gets extra lines so tests can see the junk list and
// where the player looks. Three.js is the real one from index.html. Only the
// part that needs a graphics card is replaced.
import fs from 'node:fs';
import vm from 'node:vm';
import { BASE_FRAME, distanceBetween, frameAt, frameTowards, localSpot, moveFrame, placeFrom, readPlace, savedPlace } from '../../src/logic/planet.js';
import { BOTS, DATA, LOOKS, RUSTY, VIEW } from './data.js';

const HTML = fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
export const SAVE_KEY = 'junk-golem-v1';
export const BACKUP_KEY = 'junk-golem-backup';

function gameScript() {
  const scripts = [...HTML.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  if (scripts.length !== 1) throw new Error(`Expected 1 game script in index.html, found ${scripts.length}`);
  const code = scripts[0][1];
  const end = code.lastIndexOf('}'); // the script is one { ... } block
  // Looking up Math in a pretend page is slow, so the script gets it once.
  return new vm.Script('const Math = globalThis.Math; ' + code.slice(0, end) + '\nglobalThis.__junk = G.junk; globalThis.__see = () => ({ view3d, look, view, game: G, target: collectTarget(), building });\n' + code.slice(end), {
    filename: 'index.html (game script)',
  });
}
const SCRIPT = gameScript();

// Loaded once and shared, because it is big.
const THREE = (() => {
  const code = HTML.match(/<script id="three">([\s\S]*?)<\/script>/)[1];
  const page = vm.createContext({ console, setTimeout, performance });
  return vm.runInContext(`${code}\nTHREE`, page);
})();
class PretendRenderer {
  constructor() { this.info = { render: { calls: 0, triangles: 0 } }; this.pictures = 0; }
  setPixelRatio() {}
  setSize() {}
  render(scene) { scene.updateMatrixWorld(); this.pictures++; }
}
const IDS = [...HTML.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);

// Drawing commands do nothing.
const PRETEND_PEN = new Proxy({}, { get: () => () => {}, set: () => true });

function fakeElement(id) {
  const classes = new Set();
  const listeners = {};
  return {
    id, style: { setProperty(name, value) { this[name] = value; } }, textContent: '', innerHTML: '', value: '', children: [], listeners,
    classList: {
      add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c),
      toggle: (c, on = !classes.has(c)) => { classes[on ? 'add' : 'delete'](c); return on; },
    },
    getContext: () => PRETEND_PEN,
    addEventListener: (type, fn) => (listeners[type] ??= []).push(fn),
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600 }),
    setPointerCapture() {}, focus() {}, select() {},
  };
}

/**
 * Start the game.
 *   save: the save in localStorage (object, or raw text)
 *   backup: the backup slot in localStorage (object, or raw text)
 *   hot:  the data handed over by Claude's snapshot feature
 *   storageWorks: false for a browser that refuses to store anything
 *   clipboardWorks: false for a browser that refuses to copy
 *   address: the end of the web address, such as '?2d' for the view from above
 *   touch: true for a phone
 *   graphicsWork: false for a browser that can't show 3D
 *   captureWorks: false for a page that is not allowed to capture the mouse
 *   sound: true for a browser with (pretend) sound. `sounds` then counts what was made.
 */
export function loadGame({ save, backup, hot, storageWorks = true, clipboardWorks = true, address = '', touch = false, graphicsWork = true, captureWorks = true, sound = false } = {}) {
  const storage = new Map();
  if (save !== undefined) storage.set(SAVE_KEY, typeof save === 'string' ? save : JSON.stringify(save));

  if (backup !== undefined) storage.set(BACKUP_KEY, typeof backup === 'string' ? backup : JSON.stringify(backup));

  const els = Object.fromEntries(IDS.map(id => [id, fakeElement(id)]));
  for (const id of ['map', 'padDots']) els[id].children = RUSTY.regions.map(() => fakeElement());
  els.pops.children = Array.from({ length: 8 }, () => fakeElement());
  // Where the joystick rests on a phone. In build mode only a finger that lands on it walks.
  els.stick.getBoundingClientRect = () => ({ left: 30, top: 400, width: 110, height: 110 });

  const windowListeners = {}, documentListeners = {};
  const tell = (listeners, type, e = {}) => (listeners[type] ?? []).forEach(fn => fn(e));
  const setCapture = el => { page.document.pointerLockElement = el; tell(documentListeners, 'pointerlockchange'); };
  els.cv3.requestPointerLock = () => { if (captureWorks) setCapture(els.cv3); else tell(documentListeners, 'pointerlockerror'); };
  const downloads = [], copied = [];
  let frame, snapshot, now = 0, timers = [];
  const page = {
    document: { getElementById: id => els[id] ?? null, hidden: false,
      createElement: () => ({
        ...fakeElement(),
        click() { downloads.push({ name: this.download, text: this.href.parts.join('') }); },
      }),
      execCommand: () => false,
      body: fakeElement('body'),
      pointerLockElement: null,
      exitPointerLock: () => setCapture(null),
      addEventListener: (type, fn) => (documentListeners[type] ??= []).push(fn),
    },
    Blob: class { constructor(parts) { this.parts = parts; } },
    URL: { createObjectURL: blob => blob, revokeObjectURL() {} },
    navigator: {
      clipboard: {
        writeText: async t => {
          if (!clipboardWorks) throw new Error('copying is not allowed');
          copied.push(t);
        },
      },
    },
    localStorage: {
      getItem: k => storage.get(k) ?? null,
      setItem: (k, v) => {
        if (!storageWorks) throw new Error('storage is not allowed');
        storage.set(k, String(v));
      },
    },
    addEventListener: (type, fn) => (windowListeners[type] ??= []).push(fn),
    requestAnimationFrame: fn => { frame = fn; },
    ResizeObserver: class { constructor(fn) { this.fn = fn; } observe() { this.fn(); } },
    setTimeout: (fn, ms) => timers.push({ fn, at: now + ms }),
    performance: { now: () => now },
    devicePixelRatio: 1,
    location: { search: address },
    matchMedia: () => ({ matches: touch }),
    THREE: { ...THREE, WebGLRenderer: graphicsWork ? PretendRenderer : class { constructor() { throw new Error('no WebGL'); } } },
  };
  const sounds = { contexts: 0, played: 0 };
  if (sound) page.AudioContext = class {
    constructor() {
      sounds.contexts++;
      const param = { setValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} };
      const part = () => ({ gain: { ...param }, frequency: { ...param }, Q: {}, connect() {}, start() { sounds.played++; }, stop() {} });
      for (const kind of ['Gain', 'DynamicsCompressor', 'Oscillator', 'BufferSource', 'BiquadFilter']) this['create' + kind] = part;
      Object.assign(this, { state: 'running', currentTime: 0, sampleRate: 100, createBuffer: () => ({ getChannelData: () => new Float32Array(100) }) });
    }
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
    key(name, down, tagName = 'BODY') {
      windowListeners[down ? 'keydown' : 'keyup'].forEach(fn => fn({ key: name, target: { tagName } }));
    },
    /** Drag on the view from above (?2d) from one spot to another, and hold. */
    drag(dx, dy) {
      const send = (type, x, y) => els.cv.listeners[type].forEach(fn => fn({ pointerId: 1, clientX: x, clientY: y }));
      send('pointerdown', 400, 300);
      send('pointermove', 400 + dx, 300 + dy);
    },
    /** One finger or mouse event in the 3D view, which is 800 wide and 600 high here. on: 'cv3' or 'collectBtn' */
    pointer(type, x, y, { id = 1, mouse = false, on = 'cv3', button = 0, buttons = 1 } = {}) {
      const e = { type, pointerId: id, pointerType: mouse ? 'mouse' : 'touch', button, buttons, clientX: x, clientY: y, target: els[on] };
      if (type === 'pointerdown') tell(windowListeners, type, e);
      tell(els[on].listeners, type, e);
    },
    /** A finger moving anywhere on the page. */
    movePointer(x, y, id = 1) { tell(windowListeners, 'pointermove', { pointerId: id, clientX: x, clientY: y }); },
    /** Turn the mouse wheel. Away from you is negative, as in browsers. */
    wheel(deltaY, deltaMode = 0) { tell(els.cv3.listeners, 'wheel', { deltaY, deltaMode, preventDefault() {} }); },
    /** Move the captured mouse. */
    mouse(dx, dy) { tell(documentListeners, 'mousemove', { movementX: dx, movementY: dy }); },
    /** What a real click does after the button's own work. */
    clickAnywhere(id) { tell(documentListeners, 'click', { target: els[id], pointerType: 'mouse' }); },
    isCaptured: () => Boolean(page.document.pointerLockElement),
    escape() { if (page.document.pointerLockElement) setCapture(null); else this.key('Escape', true); },
    see: () => page.__see(),
    has: (id, name) => (id === 'body' ? page.document.body : els[id]).classList.contains(name),
    style: id => els[id].style,
    /** The parts of the meter, one for each region. */
    segments: () => els.map.children,
    click,
    /** Press a button in the character creator: a choice {part, pick}, or {color} to choose which color to pick. */
    choose(dataset) { els.creatorParts.listeners.click.forEach(fn => fn({ target: { closest: () => ({ dataset }) } })); },
    /** Press Change or Restyle in the Shop. */
    restyle(make) { els.rows.listeners.click.forEach(fn => fn({ target: { closest: () => ({ dataset: { make } }) } })); },
    /** Press a button in the Garage: {build: vehicle}, {vehicle, track} or {make: vehicle}. */
    garage(dataset) { els.garageRows.listeners.click.forEach(fn => fn({ target: { closest: () => ({ dataset }) } })); },
    /** Pick a piece in the build bar, or press Rotate there. */
    tool(kind) { els.tools.listeners.click.forEach(fn => fn({ target: { closest: () => ({ dataset: { tool: kind } }) } })); },
    rotate() { tell(els.rotateBuild.listeners, 'pointerdown', {}); },
    /** Press an item's button in the Shop. */
    buy(id) {
      const target = { closest: () => ({ dataset: { id } }) };
      els.rows.listeners.click.forEach(fn => fn({ target }));
    },
    /** Press its "Buy max" button. */
    buyMax(id) { els.rows.listeners.click.forEach(fn => fn({ target: { closest: () => ({ dataset: { max: id } }) } })); },
    /** Tap one of the buttons that come up on the main screen: 'buyBtn', 'golemBtn' or 'padBtn'. */
    act(id) { for (const type of ['pointerdown', 'pointerup']) tell(els[id].listeners, type, { type, pointerId: 9, clientX: 5, clientY: 5 }); },
    /** A plain click on something that listens for clicks. */
    press(id) { tell(els[id].listeners, 'click', { target: els[id], detail: 1 }); },
    /** What an item's Shop button shows. */
    shopButton(id) {
      const m = els.rows.innerHTML.match(new RegExp(`data-id="${id}"( disabled)?>([^<]*)<`));
      return m && { enabled: !m[1], label: m[2] };
    },
    text: id => String(els[id].textContent),
    /** The rising numbers on the screen now. */
    pops: () => els.pops.children.filter(one => one.textContent && one.style.display !== 'none').map(one => one.textContent),
    html: id => els[id].innerHTML,
    isOpen: id => els[id].classList.contains('on'),
    /** Hide the page, which makes the game save, then read that save. */
    save() {
      page.document.hidden = true;
      windowListeners.visibilitychange.forEach(fn => fn());
      page.document.hidden = false;
      return this.stored();
    },
    storedBackup: () => JSON.parse(storage.get(BACKUP_KEY) ?? 'null'),
    /** The copy of a save from before Rusty got more junk, and from before it was round. */
    storedOld: () => JSON.parse(storage.get('junk-golem-old-rusty') ?? 'null'),
    storedFlat: () => JSON.parse(storage.get('junk-golem-flat-rusty') ?? 'null'),
    /** And from before junk had layers and the numbers got big. */
    storedBeforeLayers: () => JSON.parse(storage.get('junk-golem-before-layers') ?? 'null'),
    downloads,
    copied,
    importText(text) { els.saveText.value = text; click('importText'); },
    /** Pick a file. `read` can be replaced to imitate a file that can't be opened. */
    importFile(text, read = async () => text) {
      els.saveFile.files = [{ size: text.length, text: read }];
      return els.saveFile.onchange();
    },
    fieldText: id => els[id].value,
    isDisabled: id => Boolean(els[id].disabled),
    stored: () => JSON.parse(storage.get(SAVE_KEY) ?? 'null'),
    sounds,
    /** Move a slider in the settings. */
    change(id, { value }) { els[id].value = value; els[id].oninput?.(); els[id].onchange?.(); },
    tick(id, on) { els[id].checked = on; els[id].onchange(); },
    storedFeel: () => JSON.parse(storage.get('junk-golem-feel') ?? 'null'),
    snapshot: () => JSON.parse(JSON.stringify(snapshot())),
  };
}

/** Where the player starts a new game, as saved. */
export const START = savedPlace(placeFrom(DATA, BASE_FRAME, BOTS.player.startRightOfBase, 0));

const layout = loadGame().junk.map(({ type, region, at }) => ({ type, region, at }));
/** Every junk piece at the start of the game, in save-file order. */
export const LAYOUT = layout;

/** An open spot in Rust Flats with nothing near, where makeSave puts the player. */
const { rocks } = loadGame().see().game;
export const MIDDLE = (() => {
  for (let bearing = 0; bearing < 360; bearing += 5) for (const away of [7, 9, 11, 13]) {
    const { at } = frameTowards(DATA, BASE_FRAME, { away, bearing });
    if (rocks.every(r => distanceBetween(DATA, r.at, at) > r.r + 330) && layout.every(j => distanceBetween(DATA, j.at, at) > 330)) return savedPlace(at);
  }
  throw new Error('No open spot in Rust Flats');
})();
/** The player's frame right after loading a save with this place. */
export const loadedFrame = place => { const { x, y } = localSpot(DATA, BASE_FRAME, readPlace(place)); return moveFrame(DATA, BASE_FRAME, x, y); };
/** How far a save's player is from where another one started: [ahead, right] in whole map units, as that one sees it. */
export function movedFrom(place, save) { const { x, y } = localSpot(DATA, loadedFrame(place), readPlace(save)); return [x, y]; }
/** Checks a move, to within the rounding of saves. */
export const closeTo = (a, b, room = 1.5) => a.length === b.length && a.every((n, i) => Math.abs(n - b[i]) <= room);
/** The place this far from another one, on the side away from the crashed ship. A loaded player looks at the ship, so it looks at that place too. */
export function before(at, distance) {
  const frame = frameAt(at), ship = localSpot(DATA, frame, frameTowards(DATA, BASE_FRAME, RUSTY.landmark).at), d = Math.hypot(ship.x, ship.y);
  return savedPlace(placeFrom(DATA, frame, -ship.x / d * distance, -ship.y / d * distance));
}
/** Right on top of a place. */
export const on = at => savedPlace(at);

const PATCHES = [...loadGame().see().game.patches]; // a list of this page, not of the pretend one
/** How much junk every region starts with. */
export const REGION_JUNK = RUSTY.regions.map((_, z) => PATCHES.reduce((sum, { region, sizes }) => region === z ? sum + sizes.reduce((a, b) => a + b, 0) : sum, 0));

/** A complete save. `left` lists the junk pieces (by number) still on the ground, in the last layer of their pile, with `each` junk in every one.
    Without `left`, all piles are as on a new planet, except in the `clean` regions, by number. Milestones are reached as far as the junk that is gone says. */
export function makeSave({ left, each = 1, clean: cleaned = [], ...changes } = {}) {
  const keep = left && new Set(left), gone = RUSTY.regions.map(() => 0);
  const piles = PATCHES.map(({ pieces, region, sizes }) => {
    const layers = sizes.length - 1, all = sizes.reduce((a, b) => a + b, 0);
    if (!keep && !cleaned.includes(region)) return [layers, sizes[layers], all - sizes[layers]];
    if (!keep) { gone[region] += all; return [0, 0, 0]; }
    const some = pieces.filter(i => keep.has(i)).length;
    gone[region] += all - some * each;
    return some ? [layers, pieces.length * each, 0] : [0, 0, 0];
  });
  const clean = z => Math.min(1, gone[z] / REGION_JUNK[z]);
  return {
    cubes: 0, crumbs: 0, scoop: 0, belly: 0, wheels: 0, squish: 0, golem: 0, wind: 0, magnet: 0,
    golemCargo: 0, golemUnits: 0, made: 1, look: { ...LOOKS.astronaut.start }, golemLook: { ...LOOKS.golem.start },
    cargo: 0, slots: 0, alive: layout.map(({ region }, i) => ((keep ? keep.has(i) : !cleaned.includes(region)) ? '1' : '0')).join(''), piles, bitten: [],
    ...MIDDLE, done: 0, seen: 1, zoom: VIEW.camera.defaultZoom, built: [], carried: [], worths: [], tripped: 0,
    parts: [], vehicles: {}, driving: '', last: '', pads: RUSTY.regions.map(() => 0), boosts: RUSTY.regions.map((_, z) => DATA.cleaning.milestones.filter(({ percent }) => clean(z) * 100 >= percent).length), ...changes,
  };
}
/** A complete save in format 7, from before junk had layers: one piece after another, and small numbers. */
export function makeOldSave({ left = layout.keys(), ...changes } = {}) {
  const keep = new Set(left);
  return {
    cubes: 0, scoop: 0, belly: 0, wheels: 0, squish: 0, golemTier: 0, golemCarry: 0, golemSpeed: 0, wind: 0, magnet: 0,
    golemCargo: 0, golemPieces: 0, made: 1, look: { ...LOOKS.astronaut.start }, golemLook: { ...LOOKS.golem.start },
    cargo: 0, slots: 0, alive: layout.map((_, i) => (keep.has(i) ? '1' : '0')).join(''),
    ...MIDDLE, done: 0, seen: 1, zoom: VIEW.camera.defaultZoom, built: [], carried: [], tripped: 0, crunched: [], ...changes,
  };
}
/** A format 7 save as it was in format 4, when there were helper bots and no looks. */
export function inFormat4({ golemTier, golemCarry, golemSpeed, golemCargo, golemPieces, made, look, golemLook, built, carried, tripped, crunched, ...save }, helpers = 0) { return { ...save, helpers }; }
