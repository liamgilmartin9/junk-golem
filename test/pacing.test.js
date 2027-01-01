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

test('pacing: by hand the whole planet takes 6 to 8 hours', () => {
  for (const kind of ['hand', 'careless', 'relaxed']) assert.ok(hours(runs[kind]) >= 6 && hours(runs[kind]) <= 8, `${kind}: ${hours(runs[kind]).toFixed(2)} hours`);
});

test('pacing: with helpers and windmills it is faster, but never under 3 hours', () => {
  assert.ok(hours(runs.machines) < hours(runs.hand) && hours(runs.machines) > 3, `${hours(runs.machines).toFixed(2)} hours`);
});

test('pacing: the first upgrade comes within 2 minutes, and rewards then come further apart', () => {
  // A little more than the targets in the spec, because those say "about". Someone in no hurry waits longer for everything.
  for (const [kind, run] of Object.entries(runs)) {
    assert.ok(run.bought[0].at < 2 * MINUTE, `${kind}: first upgrade after ${run.bought[0].at} s`);
    const waits = [[0, 15 * MINUTE, 7], [15 * MINUTE, 2 * HOUR, 20], [2 * HOUR, Infinity, 30]].map(([from, to, most]) => [longestWait(run, from, to) / MINUTE, kind === 'relaxed' ? most * 1.3 : most]);
    for (const [wait, most] of waits) assert.ok(wait <= most, `${kind}: waits of ${waits.map(([w]) => w.toFixed(1)).join(', ')} minutes`);
  }
});

test('the simulator repeats: the same seed plays the same game', () => {
  const data = readData(), play = seed => { const r = playRun(data, { seed, stopAfter: 600 }); return JSON.stringify([r.bought, r.trips, r.cleaned]); };
  assert.equal(play(1), play(1));
  assert.notEqual(play(1), play(2));
});
