// npm run simulate: how long does Rusty take? Plays whole games with several kinds
// of players and fixed seeds, and compares them with Pacing in GAME_SPEC.md.
//   npm run simulate -- 5        five games for each kind of player (normally 2)
//   npm run simulate -- --no-crunch   without crunching the load when the Backpack is full
//   npm run simulate -- --no-sweep    picking up one piece at a time, as before sweeping
//   npm run simulate -- --json   one game each, as data for the tests
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { shortNumber } from '../src/logic/numbers.js';
import { PLAYERS, incomeAtMoves, incomeByRegion, longestWait, playRun, readData } from './run-simulator.js';

const MINUTE = 60, HOUR = 3600;

if (!isMainThread) {
  const data = readData(), { crunch, sweep } = workerData;
  if (!crunch) data.cleaning.pack.cubes = 0;
  parentPort.on('message', ({ i, kind, seed }) => parentPort.postMessage({ i, run: playRun(data, { seed, player: { ...PLAYERS[kind], sweeps: sweep } }) }));
} else {
  const args = process.argv.slice(2), json = args.includes('--json'), games = json ? 1 : Number(args.find(a => /^\d+$/.test(a)) ?? 2);
  const jobs = Object.keys(PLAYERS).flatMap(kind => Array.from({ length: games }, (_, i) => ({ kind, seed: i + 1 })));
  await playAll(jobs);
  if (json) console.log(JSON.stringify(jobs)); else report(jobs);
}

/** Plays them at the same time, one on each processor core. */
async function playAll(jobs) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(jobs.length, os.availableParallelism()) }, () => new Promise((done, fail) => {
    const has = flag => !process.argv.includes(flag), worker = new Worker(fileURLToPath(import.meta.url), { workerData: { crunch: has('--no-crunch'), sweep: has('--no-sweep') } });
    const more = () => { if (next < jobs.length) { worker.postMessage({ i: next, ...jobs[next] }); next++; } else { worker.terminate(); done(); } };
    worker.on('message', ({ i, run }) => { jobs[i].run = run; more(); }).on('error', fail);
    more();
  })));
}

function report(jobs) {
  const data = readData(), { regions } = data.rusty, time = s => `${Math.floor(s / HOUR)}:${String(Math.floor(s / MINUTE % 60)).padStart(2, '0')}`, minutes = s => `${(s / MINUTE).toFixed(1)} min`;
  const table = rows => rows.forEach(row => console.log('  ' + row.map((cell, i) => i ? String(cell).padStart(13) : String(cell).padEnd(16)).join(' ')));
  for (const kind in PLAYERS) {
    const runs = jobs.filter(j => j.kind === kind).map(j => j.run), run = runs[0], share = what => `${Math.round(100 * run.spent[what] / run.seconds)}%`;
    console.log(`\n${PLAYERS[kind].name}`);
    console.log(`  Whole planet: ${runs.map(r => r.finished ? time(r.seconds) : `NOT FINISHED, ${r.stuck ? 'stuck' : 'stopped'} at ${time(r.seconds)}`).join(', ')}   (hours:minutes, one for each game)`);
    console.log(`  First upgrade: ${runs.map(r => `${Math.round(r.bought[0]?.at)} s`).join(', ')}. ${run.bought.length} upgrades, ${run.pads.length} sell pads, ${run.milestones} milestones, ${run.patches} patches.`);
    console.log(`  Parts found at ${run.parts.map(p => time(p.at)).join(', ')}. Rover built at ${run.vehicles.map(v => time(v.at)).join(', ')}, with ${run.bought.filter(b => b.id.startsWith('rover')).length} upgrades. All of these count as rewards.`);
    console.log(`  Longest wait for a reward: ${minutes(longestWait(run, 0, 15 * MINUTE))} in the first 15 minutes, ${minutes(longestWait(run, 15 * MINUTE, 2 * HOUR))} up to 2 hours, ${minutes(longestWait(run, 2 * HOUR, Infinity))} after`);
    console.log(`  Time: ${share('home')} walking home to sell, ${share('walking')} walking to junk, ${share('sweeping')} sweeping, ${share('standing')} standing (shopping, looking around, waiting)`);
    console.log(`  ${run.trips} trips to a pad and ${run.hauls} loads given to the golem. ${(run.sweepBites / run.spent.sweeping).toFixed(1)} bites a second while sweeping, ${(run.pieces / run.spent.sweeping).toFixed(1)} pieces a second gone for good. Most cubes at once: ${shortNumber(run.mostCubes)}.`);
    const income = incomeByRegion(run), moves = incomeAtMoves(run), move = z => moves.find(m => m.region === z);
    table([['Region', 'clean at', 'cubes a min', 'before moving', 'after moving', 'bites a second'], ...regions.map(({ name }, z) => [name, time(run.regions.find(r => r.region === z)?.at ?? 0), shortNumber(income[z]), move(z) ? shortNumber(move(z).before) : '-', move(z) ? shortNumber(move(z).after) : '-', (run.worked[z].bites / (run.worked[z].sweeping || 1)).toFixed(1)])]);
    if (run.factory.outposts) console.log(`  Factory: first machine at ${time(run.factory.from)}, ${run.factory.outposts} places dug, ${run.factory.pieces} digs and ${shortNumber(run.factory.cubes)} cubes by machines`);
  }
}
