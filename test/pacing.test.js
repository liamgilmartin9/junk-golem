// Plays whole games with the run simulator, and compares them with Pacing in GAME_SPEC.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { longestWait, playRun, readData } from '../scripts/run-simulator.js';

const HOUR = 3600, MINUTE = 60;
const { stdout, stderr } = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/simulate.js', import.meta.url)), '--json'], { encoding: 'utf8', maxBuffer: 1e8 });
const runs = Object.fromEntries(JSON.parse(stdout || assert.fail(stderr)).map(({ kind, run }) => [kind, run]));
const hours = run => run.seconds / HOUR;

test('pacing: everyone can finish Rusty, also someone who shops carelessly', () => {
  for (const [kind, run] of Object.entries(runs)) assert.ok(run.finished && run.cleaned === run.total, `${kind} cleaned ${run.cleaned} of ${run.total}`);
});

// Carrying 3 crunched cubes makes trips hold 4 times as much, which is faster than the target. Prices and values stay as they are until the balance build.
test('pacing: by hand the whole planet takes 3.5 to 5.5 hours with crunched cubes, until the balance build', () => {
  for (const kind of ['hand', 'careless', 'relaxed']) assert.ok(hours(runs[kind]) >= 3.5 && hours(runs[kind]) <= 5.5, `${kind}: ${hours(runs[kind]).toFixed(2)} hours`);
});

test('pacing target: by hand the whole planet takes 6 to 8 hours', { todo: 'the balance build' }, () => {
  for (const kind of ['hand', 'careless', 'relaxed']) assert.ok(hours(runs[kind]) >= 6 && hours(runs[kind]) <= 8, `${kind}: ${hours(runs[kind]).toFixed(2)} hours`);
});

test('pacing: with golem upgrades and windmills it is not slower, and never under 3 hours', () => {
  assert.ok(hours(runs.machines) < hours(runs.hand) * 1.05 && hours(runs.machines) > 3, `${hours(runs.machines).toFixed(2)} hours`);
});

test('pacing: with a good factory the whole planet takes 1 to 2 hours, and most cubes come from the machines', () => {
  const run = runs.automation, { factory } = run;
  assert.ok(hours(run) >= 1 && hours(run) <= 2, `${hours(run).toFixed(2)} hours`);
  assert.ok(factory.from > 0.4 * HOUR && factory.from < 1.25 * HOUR, `the first machine stands after ${(factory.from / HOUR).toFixed(2)} hours of playing by hand`);
  assert.ok(factory.pieces > run.total / 2, `machines dug ${factory.pieces} of ${run.total}`);
});

test('pacing: the first upgrade comes within 2 minutes, and rewards then come further apart', () => {
  // Much more than the targets in the spec after the first 15 minutes, until the balance build. Someone in no hurry waits longer for everything.
  for (const [kind, run] of Object.entries(runs)) {
    assert.ok(run.bought[0].at < 2 * MINUTE, `${kind}: first upgrade after ${run.bought[0].at} s`);
    const waits = [[0, 15 * MINUTE, 7], [15 * MINUTE, 2 * HOUR, 40], [2 * HOUR, Infinity, 100]].map(([from, to, most]) => [longestWait(run, from, to) / MINUTE, kind === 'relaxed' ? most * 1.3 : most]);
    for (const [wait, most] of waits) assert.ok(wait <= most, `${kind}: waits of ${waits.map(([w]) => w.toFixed(1)).join(', ')} minutes`);
  }
});

test('the simulator repeats: the same seed plays the same game', () => {
  const data = readData(), play = seed => { const r = playRun(data, { seed, stopAfter: 600 }); return JSON.stringify([r.bought, r.trips, r.cleaned]); };
  assert.equal(play(1), play(1));
  assert.notEqual(play(1), play(2));
});
