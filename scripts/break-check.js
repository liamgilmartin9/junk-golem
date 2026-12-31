// Checks the tests themselves. Plants one bug at a time in a temporary copy of
// the game and confirms the right test fails. The real files are never edited.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const COPIED = ['index.html', 'package.json', 'test'];

// [the bug in plain words, code to find, broken code, start of the test that must fail]
const BUGS = [
  ['Scoop level 2 costs 5 instead of 50', 'SCOOP_COST=[15,50,', 'SCOOP_COST=[15,5,', 'scoop: costs'],
  ['Last Belly upgrade is cheaper', 'BELLY_COST=[10,30,90,270,800]', 'BELLY_COST=[10,30,90,270,700]', 'belly: costs'],
  ['First Wheels upgrade costs 9', 'WHEEL_COST=[8,', 'WHEEL_COST=[9,', 'wheels: costs'],
  ['Squisher level 3 costs 18', 'SQ_COST=[20,60,180,', 'SQ_COST=[20,60,18,', 'squish: costs'],
  ['Helper price triples instead of doubling', '100*2**S.helpers', '100*3**S.helpers', 'helper: costs'],
  ['Windmill level 2 costs 12', 'WIND_COST=[40,120,', 'WIND_COST=[40,12,', 'wind: costs'],
  ['Magnet Arm is free', 'max:1,cost:()=>100', 'max:1,cost:()=>0', 'magnet: costs'],
  ['Buying does not take cubes', 'S.cubes-=c;it.buy()', 'it.buy()', 'scoop: costs'],
  ['Shop sells without enough cubes', 'const c=it.cost();if(S.cubes<c)return;', 'const c=it.cost();', 'wheels: one cube short'],
  ['Shop button is off when you have exactly enough', '(mx||S.cubes<c?', '(mx||S.cubes<=c?', 'belly: costs'],
  ['Shop sells past the top level', "if(!it||it.lvl()>=it.max)return;", 'if(!it)return;', 'belly: stops'],
  ['A 7th helper can be bought', 'lvl:()=>S.helpers,max:6', 'lvl:()=>S.helpers,max:7', 'helper: stops'],
  ['Belly level 3 holds 30', 'CAPS=[5,10,20,40,', 'CAPS=[5,10,20,30,', 'Belly holds'],
  ['Belly can be overfilled by one', 'S.slots+t.slots<=cap()', 'S.slots+t.slots<=cap()+1', 'Belly holds'],
  ['Belly stops one space early', 'S.slots+t.slots<=cap()', 'S.slots+t.slots<cap()', 'Belly holds'],
  ['Big junk fits in any free space', 'S.slots+t.slots<=cap()', 'S.slots<cap()', 'big junk needs'],
  ['Any Scoop picks up everything', 'can=t.tier<=S.scoop', 'can=true', 'each Scoop level'],
  ['Scoop is one level too weak', 'can=t.tier<=S.scoop', 'can=t.tier<S.scoop', 'can: needs'],
  ['Cars need only Scoop level 2', 'car:{tier:3', 'car:{tier:2', 'car: needs'],
  ['Heap chunks are worth 8', 'val:80', 'val:8', 'chunk: needs'],
  ['Squisher level 2 multiplies by 2', 'MULTS=[1,1.5,2.25', 'MULTS=[1,1.5,2', 'SQUISH pays'],
  ['SQUISH ignores the multiplier', 'Math.round(S.cargo*mult())', 'Math.round(S.cargo)', 'SQUISH pays'],
  ['SQUISH rounds down', 'Math.round(S.cargo*mult())', 'Math.floor(S.cargo*mult())', 'SQUISH pays'],
  ['SQUISH has no minimum of 1', 'Math.max(1,Math.round(S.cargo*mult()))', 'Math.round(S.cargo*mult())', 'SQUISH pays'],
  ['SQUISH does not empty the Belly', 'S.cargo=0;S.slots=0;hud();renderShop();', 'S.cargo=0;hud();renderShop();', 'SQUISH pays'],
  ['SQUISH pad reaches twice as far', '<78&&S.cargo>0', '<156&&S.cargo>0', 'SQUISH works only'],
  ['SQUISH pays 1 cube for an empty Belly', '<78&&S.cargo>0', '<78', 'SQUISH works only'],
  ['Percent rounds to nearest, showing 100% early', 'Math.floor((1-left/tot)*100)', 'Math.round((1-left/tot)*100)', 'cleaned percent'],
  ['Picked-up junk is not counted', 'j.alive=0;countZones();', 'j.alive=0;', 'junk counts as cleaned'],
  ['A zone is clean with one piece left', '!cleared[z]&&zoneLeft[z]===0', '!cleared[z]&&zoneLeft[z]<=1', 'a zone is announced'],
  ['Rusty is finished after one clean zone', 'cleared.every(Boolean)', 'cleared.some(Boolean)', 'a zone is announced'],
  ['Finishing Rusty is not recorded', '{S.done=1;rain=7;', '{rain=7;', 'cleaning the last piece'],
  ['Old saves are looked up under a new name', "localStorage.getItem('junk-golem-v1')", "localStorage.getItem('junk-golem-v2')", 'a real junk-golem-v1 save'],
  ['Saves are written under a new name', "localStorage.setItem('junk-golem-v1'", "localStorage.setItem('junk-golem-v2'", 'the game saves by itself'],
  ['Loading brings all the junk back', "S.alive[i]==='1'?1:0", '1', 'a real junk-golem-v1 save'],
  ['Loading mixes up cleaned and uncleaned', "S.alive[i]==='1'?1:0", "S.alive[i]==='1'?0:1", 'a real junk-golem-v1 save'],
  ['Junk is laid out differently', 'R=rng(7)', 'R=rng(8)', 'the junk layout'],
  ['An unreadable save crashes the game', 'catch(e){d=null}', 'catch(e){throw e}', 'an unreadable save'],
  ['Missing save fields are not filled in', 'Object.assign(fresh(),d||{})', '(d||fresh())', 'a save with missing fields'],
  ['A junk list of the wrong length is used', 'S.alive&&S.alive.length===junk.length', 'S.alive', 'a junk list of the wrong length'],
  ['Claude snapshot is ignored', 'let d=data&&data.state;', 'let d=null;', "Claude's snapshot"],
  ['The game never saves by itself', 'if(saveAcc>2)', 'if(saveAcc>2e9)', 'the game saves by itself'],
  ['Start over needs only one tap', 'if(!resetArm){', 'if(false){', 'Start over needs'],
  ['Start over keeps the junk cleaned', 'junk.forEach(j=>j.alive=1);S=fresh()', 'S=fresh()', 'Start over needs'],
  ['Wheels level 1 is slower', 'SPEEDS=[130,170,', 'SPEEDS=[130,160,', 'Wheels drive'],
  ['Windmills make twice as much', 'dt*S.wind*.5', 'dt*S.wind', 'Windmills make'],
  ['Helpers collect cars', 'Math.min(S.scoop,2)', 'Math.min(S.scoop,3)', 'Helper bots'],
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
  ['Overfull Bellies are accepted', '&&whole(d.slots,CAPS[d.belly])', '', 'bad import (an overfull Belly)'],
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
];

function listFiles(p) {
  if (!fs.statSync(p).isDirectory()) return [p];
  return fs.readdirSync(p).sort().flatMap(name => listFiles(path.join(p, name)));
}
function fingerprint() {
  const hash = createHash('sha256');
  for (const f of [...COPIED, 'scripts'].flatMap(name => listFiles(path.join(ROOT, name)))) {
    hash.update(f).update(fs.readFileSync(f));
  }
  return hash.digest('hex');
}

/** Run some test files on a temporary copy; returns the names of passed and failed tests. */
async function testCopy(html, tests) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'junk-golem-break-'));
  try {
    for (const name of COPIED) fs.cpSync(path.join(ROOT, name), path.join(dir, name), { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html);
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
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

// Without any bug, everything must pass. This also learns which file holds each test.
const files = fs.readdirSync(path.join(ROOT, 'test')).filter(f => f.endsWith('.test.js')).map(f => `test/${f}`);
const clean = await Promise.all(files.map(async file => ({ file, ...await testCopy(html, [file]) })));
for (const { code, passed, out } of clean) {
  if (code === 0 && passed.length) continue;
  console.error('The tests must pass before bugs can be planted. Run npm test first.\n' + out);
  process.exit(1);
}
const total = clean.reduce((sum, c) => sum + c.passed.length, 0);
console.log(`Unbroken copy: all ${total} tests pass. Planting ${BUGS.length} bugs, one at a time.\n`);

async function check([, find, replace, expected]) {
  const count = html.split(find).length - 1;
  if (count !== 1) return `COULD NOT PLANT: code found ${count} times, expected 1. Update this bug: ${find}`;
  const home = clean.find(c => c.passed.some(name => name.startsWith(expected)));
  if (!home) return `NO SUCH TEST: "${expected}..."`;
  const { passed, failed } = await testCopy(html.replace(find, () => replace), [home.file]);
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
