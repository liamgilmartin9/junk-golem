// Plays whole games with the run simulator, and compares them with Pacing in GAME_SPEC.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { incomeAtMoves, longestWait, playRun, readData } from '../scripts/run-simulator.js';

const HOUR = 3600, MINUTE = 60;
const { stdout, stderr } = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/simulate.js', import.meta.url)), '--json'], { encoding: 'utf8', maxBuffer: 1e8 });
const runs = Object.fromEntries(JSON.parse(stdout || assert.fail(stderr)).map(({ kind, run }) => [kind, run]));
const hours = run => run.seconds / HOUR, everyone = Object.entries(runs), { regions } = readData().rusty;

test('pacing: everyone can finish Rusty, also someone who shops carelessly', () => {
  for (const [kind, run] of everyone) assert.ok(run.finished && run.cleaned === 1, `${kind} cleaned ${run.cleaned}`);
});

test('income: cubes per minute never drop when the player moves to a new region', () => {
  for (const [kind, run] of everyone) {
    const moves = incomeAtMoves(run);
    assert.deepEqual(moves.map(m => m.region).sort(), regions.slice(1).map((_, z) => z + 1), kind);
    for (const { region, before, after } of moves) assert.ok(after >= before && before > 0, `${kind}: from ${before.toFixed()} to ${after.toFixed()} cubes a minute in ${regions[region].name}`);
  }
});

test('walking: taking the load home is never more than 25% of the play time', () => {
  for (const [kind, { seconds, spent }] of everyone) assert.ok(spent.home / seconds <= 0.25, `${kind}: ${(100 * spent.home / seconds).toFixed()}%`);
});

test('pacing: by hand and brisk the whole planet takes 6 to 8 hours, and Rust Flats about 15 minutes', () => {
  const { hand } = runs, flats = hand.regions.find(r => r.region === 0).at / MINUTE;
  assert.ok(hours(hand) >= 6 && hours(hand) <= 8, `${hours(hand).toFixed(2)} hours`);
  assert.ok(flats >= 12 && flats <= 19, `${flats.toFixed(1)} minutes`);
});

test('pacing: with golem upgrades and windmills it is not slower', () => {
  assert.ok(hours(runs.machines) < hours(runs.hand), `${hours(runs.machines).toFixed(2)} hours`);
});

test('pacing: with a good factory the whole planet takes 3 to 4 hours, and most cubes come from the machines', () => {
  const run = runs.automation, { factory } = run;
  assert.ok(hours(run) >= 3 && hours(run) <= 4, `${hours(run).toFixed(2)} hours`);
  assert.ok(factory.from < 1.5 * HOUR, `the first machine stands after ${(factory.from / HOUR).toFixed(2)} hours`);
  assert.ok(factory.cubes > run.marks.at(-1).worth / 2, `machines made ${factory.cubes} of ${run.marks.at(-1).worth}`);
});

test('pacing: several bites a second while sweeping, in every region from the first to the last', () => {
  for (const [kind, run] of everyone) run.worked.forEach(({ bites, sweeping }, z) => assert.ok(bites / sweeping >= 4, `${kind}: ${(bites / sweeping).toFixed(1)} in ${regions[z].name}`));
});

test('pacing: the first upgrade comes within 2 minutes, and rewards then come further apart', () => {
  // A reward is an upgrade, a sell pad, a clean region, a part, a vehicle or an upgrade for it.
  for (const [kind, run] of everyone) {
    assert.ok(run.bought[0].at < 2 * MINUTE, `${kind}: first upgrade after ${run.bought[0].at} s`);
    const waits = [[0, 15 * MINUTE, 4], [15 * MINUTE, 2 * HOUR, 10], [2 * HOUR, Infinity, 10]].map(([from, to, most]) => [longestWait(run, from, to) / MINUTE, most]);
    for (const [wait, most] of waits) assert.ok(wait <= most, `${kind}: waits of ${waits.map(([w]) => w.toFixed(1)).join(', ')} minutes`);
  }
});

test('numbers: nobody ever has a quadrillion cubes, so every sum stays exact', () => {
  for (const [kind, run] of everyone) assert.ok(run.mostCubes < 1e15, `${kind}: ${run.mostCubes}`);
});

test('the simulator uses everything a player has: sweeping, layers, crunched cubes, milestones, pads and the golem', () => {
  const { hand } = runs;
  assert.ok(hand.sweepBites > 1000 && hand.patches > 100 && hand.hauls > 0);
  assert.deepEqual([hand.milestones, hand.pads.length], [7 * regions.length, regions.length - 1]);
});

test('looks: whoever buys an upgrade sees its last look in a normal game', () => {
  const { items, tiers } = readData().lookladder, last = tiers.at(-1).id, full = Object.keys(items).filter(id => tiers.every(t => t.id in items[id]));
  assert.ok(full.length >= 8);
  for (const id of full) {
    const [vehicle, track] = id.split('.'), ends = run => track ? run.save.vehicles[vehicle][track] : run.save[id];
    const buyers = everyone.filter(([, run]) => track ? ends(run) > 0 : run.bought.some(one => one.id === id));
    assert.ok(buyers.length, `nobody buys ${id}`);
    for (const [kind, run] of buyers) assert.ok(ends(run) >= items[id][last], `${kind}: ${id} ends at level ${ends(run)}, and ${last} starts at ${items[id][last]}`);
  }
});

test('the simulator repeats: the same seed plays the same game', () => {
  const data = readData(), play = seed => { const r = playRun(data, { seed, stopAfter: 600 }); return JSON.stringify([r.bought, r.trips, r.cleaned]); };
  assert.equal(play(1), play(1));
  assert.notEqual(play(1), play(2));
});

test('vehicles: everyone builds the rover early in Scrap Canyon', () => {
  const springs = Object.keys(readData().vehicles.parts).length;
  for (const [kind, run] of everyone) {
    const canyon = run.arrived.find(a => a.region === 2).at, built = run.vehicles[0].at;
    assert.equal(run.parts.length, springs, kind);
    assert.ok(built >= canyon - 15 * MINUTE && built <= canyon + 25 * MINUTE, `${kind}: arrives at ${(canyon / MINUTE).toFixed()}, the rover at ${(built / MINUTE).toFixed()} minutes`);
  }
});
