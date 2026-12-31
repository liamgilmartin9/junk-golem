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
  ['Start over needs only one tap', 'if(!resetArm){', 'if(false){', 'Start over'],
  ['Start over keeps the junk cleaned', 'junk.forEach(j=>j.alive=1);S=fresh()', 'S=fresh()', 'Start over'],
  ['Wheels level 1 is slower', 'SPEEDS=[130,170,', 'SPEEDS=[130,160,', 'Wheels drive'],
  ['Windmills make twice as much', 'dt*S.wind*.5', 'dt*S.wind', 'Windmills make'],
  ['Helpers collect cars', 'Math.min(S.scoop,2)', 'Math.min(S.scoop,3)', 'Helper bots'],
  ['Helpers ignore the multiplier', 'Math.round(h.carry*mult())', 'Math.round(h.carry)', 'Helper bots'],
  ['Magnet pulls junk that is not metal', 'S.magnet&&t.metal&&can', 'S.magnet&&can', 'Magnet Arm'],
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

/** Run the tests on a temporary copy; returns the names of passed and failed tests. */
async function testCopy(html) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'junk-golem-break-'));
  try {
    for (const name of COPIED) fs.cpSync(path.join(ROOT, name), path.join(dir, name), { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html);
    const tests = fs.readdirSync(path.join(dir, 'test')).filter(f => f.endsWith('.test.js')).map(f => `test/${f}`);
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

const clean = await testCopy(html);
if (clean.code !== 0 || !clean.passed.length) {
  console.error('The tests must pass before bugs can be planted. Run npm test first.\n' + clean.out);
  process.exit(1);
}
console.log(`Unbroken copy: all ${clean.passed.length} tests pass. Planting ${BUGS.length} bugs, one at a time.\n`);

async function check([, find, replace, expected]) {
  const count = html.split(find).length - 1;
  if (count !== 1) return `COULD NOT PLANT: code found ${count} times, expected 1. Update this bug: ${find}`;
  const { passed, failed } = await testCopy(html.replace(find, () => replace));
  if (!passed.length) return 'INVALID: every test failed, so this bug breaks the whole game and proves nothing';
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
