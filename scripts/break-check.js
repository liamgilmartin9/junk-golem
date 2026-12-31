// Checks the tests themselves. Plants one bug at a time in a temporary copy of
// the built game and confirms the right test fails. The real files are never
// edited. The tests read the right numbers from data/, so a wrong number planted
// in the built game shows that the tests notice when the two disagree.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const COPIED = ['index.html', 'package.json', 'test', 'src', 'data', 'scripts'];

// [the bug in plain words, code to find, broken code, start of the test that must fail,
//  file to plant it in (index.html if left out)]
const BUGS = [
  ['Scoop level 2 costs 5 instead of 50', '"Scoop","costs":[15,50,', '"Scoop","costs":[15,5,', 'scoop: costs'],
  ['Last Belly upgrade is cheaper', '"costs":[10,30,90,270,800]', '"costs":[10,30,90,270,700]', 'belly: costs'],
  ['First Wheels upgrade costs 9', '"costs":[8,', '"costs":[9,', 'wheels: costs'],
  ['Squisher level 3 costs 18', '"costs":[20,60,180,', '"costs":[20,60,18,', 'squish: costs'],
  ['Helper price triples instead of doubling', '"costs":[100,200,400,800,1600,3200]', '"costs":[100,300,900,2700,8100,24300]', 'helper: costs'],
  ['Windmill level 2 costs 12', '"costs":[40,120,', '"costs":[40,12,', 'wind: costs'],
  ['Magnet Arm is free', '"costs":[100],', '"costs":[0],', 'magnet: costs'],
  ['Buying does not take cubes', 'S.cubes-=c;it.buy()', 'it.buy()', 'scoop: costs'],
  ['Shop sells without enough cubes', 'const c=it.cost();if(S.cubes<c)return;', 'const c=it.cost();', 'wheels: one cube short'],
  ['Shop button is off when you have exactly enough', '(mx||S.cubes<c?', '(mx||S.cubes<=c?', 'belly: costs'],
  ['Shop sells past the top level', "if(!it||it.lvl()>=it.max)return;", 'if(!it)return;', 'belly: stops'],
  ['A 7th helper can be bought', '1600,3200]', '1600,3200,6400]', 'helper: stops'],
  ['Belly level 3 holds 30', '"capacity":[5,10,20,40,', '"capacity":[5,10,20,30,', 'Belly holds'],
  ['Belly can be overfilled by one', 'S.slots+t.space<=cap()', 'S.slots+t.space<=cap()+1', 'Belly holds'],
  ['Belly stops one space early', 'S.slots+t.space<=cap()', 'S.slots+t.space<cap()', 'Belly holds'],
  ['Big junk fits in any free space', 'S.slots+t.space<=cap()', 'S.slots<cap()', 'big junk needs'],
  ['Any Scoop picks up everything', 'can=t.tier<=S.scoop', 'can=true', 'each Scoop level'],
  ['Scoop is one level too weak', 'can=t.tier<=S.scoop', 'can=t.tier<S.scoop', 'can: needs'],
  ['Cars need only Scoop level 2', '"car":{"tier":3', '"car":{"tier":2', 'car: needs'],
  ['Heap chunks are worth 8', '"value":80', '"value":8', 'chunk: needs'],
  ['Squisher level 2 multiplies by 2', '"multiplier":[1,1.5,2.25', '"multiplier":[1,1.5,2', 'SQUISH pays'],
  ['SQUISH ignores the multiplier', 'Math.round(S.cargo*mult())', 'Math.round(S.cargo)', 'SQUISH pays'],
  ['SQUISH rounds down', 'Math.round(S.cargo*mult())', 'Math.floor(S.cargo*mult())', 'SQUISH pays'],
  ['SQUISH has no minimum of 1', 'Math.max(1,Math.round(S.cargo*mult()))', 'Math.round(S.cargo*mult())', 'SQUISH pays'],
  ['SQUISH does not empty the Belly', 'S.cargo=0;S.slots=0;hud();renderShop();', 'S.cargo=0;hud();renderShop();', 'SQUISH pays'],
  ['SQUISH pad reaches twice as far', '<BASE.squishRadius&&S.cargo>0', '<2*BASE.squishRadius&&S.cargo>0', 'SQUISH works only'],
  ['SQUISH pays 1 cube for an empty Belly', '<BASE.squishRadius&&S.cargo>0', '<BASE.squishRadius', 'SQUISH works only'],
  ['Percent rounds to nearest, showing 100% early', 'Math.floor((1-left/tot)*100)', 'Math.round((1-left/tot)*100)', 'cleaned percent'],
  ['Picked-up junk is not counted', 'j.alive=0;countZones();', 'j.alive=0;', 'junk counts as cleaned'],
  ['A zone is clean with one piece left', '!cleared[z]&&zoneLeft[z]===0', '!cleared[z]&&zoneLeft[z]<=1', 'a zone is announced'],
  ['Rusty is finished after one clean zone', 'cleared.every(Boolean)', 'cleared.some(Boolean)', 'a zone is announced'],
  ['Finishing Rusty is not recorded', '{S.done=1;rain=', '{rain=', 'cleaning the last piece'],
  ['Old saves are looked up under a new name', "localStorage.getItem('junk-golem-v1')", "localStorage.getItem('junk-golem-v2')", 'a real junk-golem-v1 save'],
  ['Saves are written under a new name', "localStorage.setItem('junk-golem-v1'", "localStorage.setItem('junk-golem-v2'", 'the game saves by itself'],
  ['Loading brings all the junk back', "S.alive[i]==='1'?1:0", '1', 'a real junk-golem-v1 save'],
  ['Loading mixes up cleaned and uncleaned', "S.alive[i]==='1'?1:0", "S.alive[i]==='1'?0:1", 'a real junk-golem-v1 save'],
  ['Junk is laid out differently', '"seed":7', '"seed":8', 'the junk layout'],
  ['An unreadable save crashes the game', 'catch(e){d=null}', 'catch(e){throw e}', 'an unreadable save'],
  ['Missing save fields are not filled in', 'Object.assign(fresh(),d||{})', '(d||fresh())', 'a save with missing fields'],
  ['A junk list of the wrong length is used', 'S.alive&&S.alive.length===junk.length', 'S.alive', 'a junk list of the wrong length'],
  ['Claude snapshot is ignored', 'let d=data&&data.state;', 'let d=null;', "Claude's snapshot"],
  ['The game never saves by itself', 'if(saveAcc>FEEL.autosaveSeconds)', 'if(false)', 'the game saves by itself'],
  ['Start over needs only one tap', 'if(!resetArm){', 'if(false){', 'Start over needs'],
  ['Start over keeps the junk cleaned', 'junk.forEach(j=>j.alive=1);S=fresh()', 'S=fresh()', 'Start over needs'],
  ['Wheels level 1 is slower', '"speed":[130,170,', '"speed":[130,160,', 'Wheels drive'],
  ['Windmills make twice as much', 'dt*S.wind*UP.wind.cubesPerSecond', 'dt*S.wind', 'Windmills make'],
  ['Helpers collect cars', 'Math.min(S.scoop,helper.maxTier)', 'S.scoop', 'Helper bots'],
  ['Helpers ignore the multiplier', 'Math.round(h.carry*mult())', 'Math.round(h.carry)', 'Helper bots'],
  ['Magnet pulls junk that is not metal', 'S.magnet&&t.metal&&can', 'S.magnet&&can', 'Magnet Arm'],
  ['Loading a save keeps no backup', 'const warning=keepBackup(why);', "const warning='';", 'importing keeps the current progress'],
  ['Backup is made after the game is replaced', "const warning=keepBackup(why);\n  applySave(d);", 'applySave(d);const warning=keepBackup(why);', 'importing keeps the current progress'],
  ['Start over keeps no backup', "keepBackup('starting over');", '', 'Start over keeps the old progress'],
  ['An empty new game replaces a real backup', "if(!hasProgress(d))return'';", '', 'an empty new game never'],
  ['Backup is only in memory, not stored', "localStorage.setItem('junk-golem-backup',JSON.stringify(backup))", '0', 'Start over keeps the old progress'],
  ['Backup is not read when the game opens', "localStorage.getItem('junk-golem-backup')", "'null'", 'the backup is still there'],
  ['An unreadable backup is offered anyway', 'if(!backup||!validSave(backup.save))backup=null;', '', 'with no backup, or an unreadable'],
  ['Backup is left out of the Claude snapshot', 'backup?{state:pack(),backup}:', '', 'the backup travels'],
  ['No warning when the backup cannot be stored', "it only lasts until you close the game.'", "'", 'if nothing can be stored'],
  ['Restore does not swap', "replaceGame(backup.save,'restoring a backup','Backup restored:')", '(applySave(backup.save),save())', 'Restore swaps'],
  ['Damaged saves are accepted', '||!validSave(d.save))return', ')return', 'bad import (negative cubes)'],
  ['Cubes written as text are accepted', 'Number.isInteger(n)&&', '', 'bad import (cubes as text)'],
  ['Negative numbers are accepted', '&&n>=0&&n<=max', '&&n<=max', 'bad import (negative cubes)'],
  ['Levels past the top are accepted', '&&n>=0&&n<=max', '&&n>=0', 'bad import (a Scoop level'],
  ['Overfull Bellies are accepted', '&&whole(d.slots,UP.belly.capacity[d.belly])', '', 'bad import (an overfull Belly)'],
  ['Short junk lists are accepted', '&&d.alive.length===junk.length', '', 'bad import (a junk list that is too short)'],
  ['Odd junk lists are accepted', '&&/^[01]+$/.test(d.alive)', '', 'bad import (a junk list with odd'],
  ['Saves from newer versions are not recognised', 'd.version>SAVE_VERSION', 'false', 'bad import (a save from a newer game)'],
  ['Any JSON counts as a save', "!d||d.game!=='junk-golem'", '!d', 'bad import (other JSON)'],
  ['Extra fields are kept', 'for(const k in fresh())save[k]', 'for(const k in d.save)save[k]', 'unknown extra fields'],
  ['Huge files are read', 'f.size>100000', 'false', 'a file that is huge'],
  ['Loaded save is not stored at once', 'applySave(d);save();renderBackup();', 'applySave(d);renderBackup();', 'Copy as text copies'],
  ['Old helpers stay after loading a save', 'a:0};hs=[];lastZone=-1', 'a:0};lastZone=-1', 'helpers from the old game'],
  ['Clean zones in a loaded save are forgotten', 'cleared=zoneLeft.map(n=>n===0?1:0)', 'cleared=cleared', 'zones already clean'],
  ['Copy fallback does not show the text', "t.value=text;t.focus()", 't.focus()', 'if copying is blocked'],
  ['Typing in the save box drives the golem', "if(e.target.tagName==='TEXTAREA')return;", '', 'typing in the save box'],
  // The shop, zones and limits must follow the data files.
  ['Shop charges the price of the first level every time', 'UP[it.id].costs[it.lvl()]', 'UP[it.id].costs[0]', 'scoop: costs'],
  ['A piece of junk is missing from a zone', '"type":"box","count":30', '"type":"box","count":29', 'Rusty starts with'],
  ['A zone has the wrong kind of junk', '"type":"bike","count":12', '"type":"tire","count":12', 'Rusty starts with'],
  // The build.
  ['index.html was edited by hand', '<title>Junk Golem</title>', '<title>Junk Golem!</title>', 'the built index.html matches'],
  ['A data file was changed without rebuilding', '[15, 50,', '[15, 60,', 'the built index.html matches', 'data/upgrades.json'],
  ['A source file was changed without rebuilding', 'Math.floor(windAcc)', 'Math.round(windAcc)', 'the built index.html matches', 'src/game.js'],
  ['The build forgets the copy in dist/', "['index.html', 'dist/index.html']", "['index.html']", 'npm run build writes', 'scripts/build.js'],
  ['The build leaves the style in a separate file', '<style>\n{{style}}\n</style>', '<link href="style.css" rel="stylesheet">', 'the built game is one file', 'src/index.html'],
  // Typos in the data files.
  ['An upgrade costs less than the level before', '[10, 30, 90, 270, 800]', '[10, 30, 90, 27, 800]', 'every upgrade has', 'data/upgrades.json'],
  ['A Belly size is missing', '80, 160]', '80]', 'Belly, Wheels and Squisher', 'data/upgrades.json'],
  ['A junk name is misspelled in a zone', '"type": "bike"', '"type": "bkie"', 'zones use junk types', 'data/rusty.json'],
  ['A windmill has nowhere to stand', ', { "x": 240, "y": 110 }', '', 'there is a place', 'data/rusty.json'],
];

function listFiles(p) {
  if (!fs.statSync(p).isDirectory()) return [p];
  return fs.readdirSync(p).sort().flatMap(name => listFiles(path.join(p, name)));
}
function fingerprint() {
  const hash = createHash('sha256');
  for (const f of COPIED.flatMap(name => listFiles(path.join(ROOT, name)))) {
    hash.update(f).update(fs.readFileSync(f));
  }
  return hash.digest('hex');
}

/** Run some test files on a temporary copy, with one file changed if given; returns the names of passed and failed tests. */
async function testCopy(tests, changedFile, changedText) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'junk-golem-break-'));
  try {
    for (const name of COPIED) fs.cpSync(path.join(ROOT, name), path.join(dir, name), { recursive: true });
    if (changedFile) fs.writeFileSync(path.join(dir, changedFile), changedText);
    const child = spawn(process.execPath, ['--test', '--test-concurrency=1', '--test-reporter=tap', ...tests], { cwd: dir });
    let out = '';
    child.stdout.on('data', d => { out += d; });
    child.stderr.on('data', d => { out += d; });
    const code = await new Promise((done, fail) => child.on('close', done).on('error', fail));
    const names = word => [...out.matchAll(new RegExp(`^${word} \\d+ - (.*)$`, 'gm'))].map(m => m[1]);
    return { code, out, passed: names('ok'), failed: names('not ok') };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const before = fingerprint();

// Without any bug, everything must pass. This also learns which file holds each test.
const files = fs.readdirSync(path.join(ROOT, 'test')).filter(f => f.endsWith('.test.js')).map(f => `test/${f}`);
const clean = await Promise.all(files.map(async file => ({ file, ...await testCopy([file]) })));
for (const { code, passed, out } of clean) {
  if (code === 0 && passed.length) continue;
  console.error('The tests must pass before bugs can be planted. Run npm test first.\n' + out);
  process.exit(1);
}
const total = clean.reduce((sum, c) => sum + c.passed.length, 0);
console.log(`Unbroken copy: all ${total} tests pass. Planting ${BUGS.length} bugs, one at a time.\n`);

async function check([, find, replace, expected, target = 'index.html']) {
  const text = fs.readFileSync(path.join(ROOT, target), 'utf8');
  const count = text.split(find).length - 1;
  if (count !== 1) return `COULD NOT PLANT: code found ${count} times in ${target}, expected 1. Update this bug: ${find}`;
  const home = clean.find(c => c.passed.some(name => name.startsWith(expected)));
  if (!home) return `NO SUCH TEST: "${expected}..."`;
  const { passed, failed } = await testCopy([home.file], target, text.replace(find, () => replace));
  if (!passed.length) return `INVALID: every test in ${home.file} failed, so this bug breaks the whole game and proves nothing`;
  const hit = failed.find(name => name.startsWith(expected));
  if (hit) return null;
  return `MISSED: the test "${expected}..." did not fail` + (failed.length ? ` (failed instead: ${failed.join('; ')})` : '');
}

// Each bug has its own copy, so several can be checked at the same time.
const results = Array(BUGS.length);
let next = 0;
const workers = Math.max(1, Math.min(8, os.availableParallelism()));
await Promise.all(Array.from({ length: workers }, async () => {
  while (next < BUGS.length) {
    const i = next++;
    results[i] = await check(BUGS[i]);
  }
}));

let problems = 0;
BUGS.forEach(([name, , , expected], i) => {
  if (results[i]) problems++;
  console.log(results[i] ? `✖ ${name}\n    ${results[i]}` : `✔ caught: ${name}  [${expected}]`);
});

const unchanged = fingerprint() === before;
console.log(`\n${BUGS.length - problems} of ${BUGS.length} bugs caught.`);
console.log(unchanged ? 'Working files unchanged.' : '✖ WORKING FILES CHANGED during the check!');
process.exit(problems || !unchanged ? 1 : 0);
