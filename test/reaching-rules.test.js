// Tests third-person collecting directly: what the player can reach in front of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectInFront, junkInFront } from '../src/logic/reaching.js';
import { loadSave, newGame } from '../src/logic/game.js';
import { BASE_FRAME, frameTowards, placeFrom } from '../src/logic/planet.js';
import { takeBites } from '../src/logic/regions.js';
import { freeze } from './helpers/freeze.js';
import { carryLimit } from '../src/logic/belly.js';
import { toolPower } from '../src/logic/ladder.js';
import { DATA, JUNK, RUSTY, VIEW, top } from './helpers/data.js';

const { aimReach, frontDegrees } = VIEW, AT = frameTowards(DATA, BASE_FRAME, { away: 70, bearing: 130 }), BACK = Math.PI;
const piece = (type, ahead, right = 0) => ({ type, region: 1, at: placeFrom(DATA, AT, ahead, right), r: JUNK.types[type].radius, rot: 0, alive: 1 });
/** A player that faces east, or `a`. */
function game(junk, { a = 0, ...save } = {}) {
  const fresh = newGame(DATA, junk), g = loadSave(DATA, fresh, { ...fresh.save, ...save });
  return freeze({ ...g, save: { ...g.save, boosts: fresh.save.boosts }, player: { ...AT, a } }); // regions without junk count as clean, with all their milestones
}

test('rule: the player reaches junk in front of it, and nothing behind, beside or too far', () => {
  const r = JUNK.types.can.radius;
  assert.equal(junkInFront(DATA, game([piece('can', 50)]), 0), 0);
  assert.equal(junkInFront(DATA, game([piece('can', r + aimReach - 1)]), 0), 0);
  assert.equal(junkInFront(DATA, game([piece('can', r + aimReach + 1)]), 0), null, 'too far');
  const slant = (r + aimReach + 1) * Math.SQRT1_2;
  assert.equal(junkInFront(DATA, game([piece('can', slant, slant)]), 0), null, 'too far at an angle');
  assert.equal(junkInFront(DATA, game([piece('can', -50)]), 0), null, 'behind');
  assert.equal(junkInFront(DATA, takeBites(DATA, game([piece('can', 50)]), [{ i: 0, most: 1e9 }]).game, 0), null, 'gone');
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

/** The tool power for a kind of junk. */
const powerFor = type => JUNK.types[type].tier * DATA.tools.levelsEach;

test('rule: collecting in front takes one bite, follows the tool and Backpack rules, and turns the player to the junk', () => {
  const scoop = powerFor('box'), g = game([piece('box', 0, 55), piece('can', 900)], { scoop, belly: top('belly'), a: Math.PI / 2 - 0.5 });
  const got = collectInFront(DATA, g, 0), units = toolPower(DATA, g.save), [bite] = got.events;
  assert.ok(units > 1);
  assert.deepEqual({ ...bite, gone: undefined }, { type: 'collected', at: placeFrom(DATA, AT, 0, 55), units, worth: units * RUSTY.regions[1].worth, kind: 'box', gone: undefined });
  assert.deepEqual([got.game.save.slots, got.game.save.cargo], [units, units * RUSTY.regions[1].worth]);
  assert.equal(got.game.regionLeft[1], g.regionLeft[1] - units);
  assert.ok(Math.abs(got.game.player.a - Math.PI / 2) < 1e-9);
  assert.deepEqual(collectInFront(DATA, got.game, 0).events, [], 'tapping faster than the tool bites does not help');

  const small = game([piece('box', 60)], { scoop: scoop - 1 });
  assert.deepEqual(collectInFront(DATA, small, 0), { game: small, events: [{ type: 'scoopTooSmall', tier: JUNK.types.box.tier }] });
  const full = game([piece('can', 50)], { slots: carryLimit(DATA, small.save), cargo: 6 });
  assert.deepEqual(collectInFront(DATA, full, 0), { game: full, events: [{ type: 'bellyFull' }] });
  const nothing = game([piece('can', 500)]);
  assert.deepEqual(collectInFront(DATA, nothing, 0), { game: nothing, events: [] });
});

test('rule: a bite never takes more than there is room for', () => {
  const g = game([piece('can', 50)], { slots: carryLimit(DATA, newGame(DATA, []).save) - 1, cargo: 6 });
  assert.equal(collectInFront(DATA, g, 0).events[0].units, 1);
});
