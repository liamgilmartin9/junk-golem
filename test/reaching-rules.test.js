// Tests third-person collecting directly: what the player can reach in front of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectInFront, junkInFront } from '../src/logic/reaching.js';
import { loadSave, newGame } from '../src/logic/game.js';
import { BASE_FRAME, frameTowards, placeFrom } from '../src/logic/planet.js';
import { freeze } from './helpers/freeze.js';
import { DATA, JUNK, VIEW } from './helpers/data.js';

const { aimReach, frontDegrees } = VIEW, AT = frameTowards(DATA, BASE_FRAME, { away: 70, bearing: 130 }), BACK = Math.PI;
const piece = (type, ahead, right = 0) => ({ type, region: 1, at: placeFrom(DATA, AT, ahead, right), r: JUNK.types[type].radius, rot: 0, alive: 1 });
/** A player that faces east, or `a`. */
function game(junk, { a = 0, ...save } = {}) {
  const g = loadSave(DATA, newGame(DATA, junk), save);
  return freeze({ ...g, player: { ...AT, a } });
}

test('rule: the player reaches junk in front of it, and nothing behind, beside or too far', () => {
  const r = JUNK.types.can.radius;
  assert.equal(junkInFront(DATA, game([piece('can', 50)]), 0), 0);
  assert.equal(junkInFront(DATA, game([piece('can', r + aimReach - 1)]), 0), 0);
  assert.equal(junkInFront(DATA, game([piece('can', r + aimReach + 1)]), 0), null, 'too far');
  const slant = (r + aimReach + 1) * Math.SQRT1_2;
  assert.equal(junkInFront(DATA, game([piece('can', slant, slant)]), 0), null, 'too far at an angle');
  assert.equal(junkInFront(DATA, game([piece('can', -50)]), 0), null, 'behind');
  assert.equal(junkInFront(DATA, game([{ ...piece('can', 50), alive: 0 }]), 0), null, 'gone');
  const at = degrees => piece('can', 50 * Math.cos(degrees * Math.PI / 180), 50 * Math.sin(degrees * Math.PI / 180));
  assert.equal(junkInFront(DATA, game([at(frontDegrees - 1)]), 0), 0);
  assert.equal(junkInFront(DATA, game([at(-frontDegrees + 1)]), 0), 0);
  assert.equal(junkInFront(DATA, game([at(frontDegrees + 25)]), 0), null, 'beside');
  assert.equal(junkInFront(DATA, game([at(180)], { a: 7 * Math.PI }), 7 * Math.PI), 0, 'after many turns');
  assert.equal(junkInFront(DATA, game([]), 0), null);
});

test('rule: in front of the player comes first, then where the camera looks', () => {
  assert.equal(junkInFront(DATA, game([piece('can', -40), piece('can', 60)]), BACK), 1);
  assert.equal(junkInFront(DATA, game([piece('can', -40), piece('can', 200)]), BACK), 0, 'nothing in front, so the one the player looks at');
});

test('rule: the nearest piece is chosen, but one that can be collected beats one that cannot', () => {
  assert.equal(junkInFront(DATA, game([piece('can', 60), piece('can', 40)]), 0), 1);
  assert.equal(junkInFront(DATA, game([piece('car', 55), piece('can', 40, 45)]), 0), 1, 'the car is too big');
  assert.equal(junkInFront(DATA, game([piece('car', 55)]), 0), 0, 'alone, the car is still shown as too big');
  assert.equal(junkInFront(DATA, game([piece('car', 55), piece('can', -40)]), BACK), 1, 'also when the player looks the other way');
});

test('rule: collecting in front follows the Scoop and Belly rules, and turns the player to the junk', () => {
  const car = JUNK.types.car, top = DATA.upgrades.belly.capacity.length - 1;
  const g = game([piece('car', 0, 55), piece('can', 900)], { scoop: car.tier, belly: top, a: Math.PI / 2 - 0.5 });
  const got = collectInFront(DATA, g, 0);
  assert.deepEqual(got.events, [{ type: 'collected', at: placeFrom(DATA, AT, 0, 55), value: car.value, kind: 'car' }, { type: 'patchCleared', patch: got.game.junk[0].patch, region: 1, at: g.patches[g.junk[0].patch].at, percent: 50 }]);
  assert.deepEqual([got.game.save.cargo, got.game.save.slots, got.game.junk[0].alive, got.game.junk[1].alive], [car.value, car.space, 0, 1]);
  assert.deepEqual({ ...got.game.player, a: 0 }, { ...AT, a: 0 });
  assert.ok(Math.abs(got.game.player.a - Math.PI / 2) < 1e-9);

  const small = game([piece('car', 60)], { scoop: car.tier - 1, belly: top });
  assert.deepEqual(collectInFront(DATA, small, 0), { game: small, events: [{ type: 'scoopTooSmall', tier: car.tier }] });
  const full = game([piece('can', 50)], { slots: DATA.upgrades.belly.capacity[0], cargo: 6, crunched: [6, 6, 6] });
  assert.deepEqual(collectInFront(DATA, full, 0), { game: full, events: [{ type: 'bellyFull' }] });
  const nothing = game([piece('can', 500)]);
  assert.deepEqual(collectInFront(DATA, nothing, 0), { game: nothing, events: [] });
});

test('rule: collecting the last piece in front finishes the planet too', () => {
  const { events, game: done } = collectInFront(DATA, { ...game([piece('can', 50)]), cleared: [1, 0, 1, 1, 1] }, 0);
  assert.deepEqual(events.map(e => e.type), ['collected', 'regionCleaned', 'planetCleaned']);
  assert.equal(done.save.done, 1);
});
