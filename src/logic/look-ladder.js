/* How things that can be upgraded look. There are 5 looks for everything, from Scrap to Legendary, in data/lookladder.json:
     tiers: what belongs to each look: how it moves, sparks, steam, glow and hum
     items: from which level on each upgrade has which look. One with few levels can skip some looks
   Everything new that can be upgraded must be in there too. A look follows from the level, so it is not in the save. */

/** The looks of one thing, from the first to the last: [{tier: its number, from 0 for Scrap, level: where it starts}]. */
export const looksOf = (data, item) => data.lookladder.tiers.flatMap(({ id }, tier) => id in data.lookladder.items[item] ? [{ tier, level: data.lookladder.items[item][id] }] : []);

/** The number of the look at this level, or null when there is nothing to see yet. */
export const lookTier = (data, item, level) => looksOf(data, item).findLast(look => look.level <= level)?.tier ?? null;

/** The next look: {tier, level, levelsLeft}, or null when this is the last one. */
export function nextLook(data, item, level) {
  const next = looksOf(data, item).find(look => look.level > level);
  return next ? { ...next, levelsLeft: next.level - level } : null;
}

/* The moment something gets a new look. `state` is what the player sees of one thing:
     tier: the look that is shown, from: the one before, age: how many seconds the moment has run, or null */
export const calmLook = tier => ({ tier, from: tier, age: null });

/** One frame of that. goal: the look that belongs to its level, near: can the player see it well now? skip: does the player want to go on? calm: reduced motion.
    Until the player is near, the old look stays. A few new looks at once are one moment, for the last of them. Returns {state, started, ended}. */
export function stepLook(data, state, { calm = false, dt, goal, near, skip = false }) {
  const playing = state.age !== null;
  if (playing) {
    const age = state.age + dt, ended = skip || age >= data.lookladder.tierUp.seconds;
    return { state: ended ? calmLook(state.tier) : { ...state, age }, started: false, ended };
  }
  if (goal === state.tier) return { state, started: false, ended: false };
  // Something taken back, such as after starting over, is no moment.
  if (goal === null || goal < (state.tier ?? 0)) return { state: calmLook(goal), started: false, ended: false };
  if (!near) return { state, started: false, ended: false };
  return { state: calm ? calmLook(goal) : { tier: goal, from: state.tier, age: 0 }, started: true, ended: calm };
}

/** How far parts have flown in, from 0 to 1. 1 when nothing is going on. */
export const lookProgress = (data, { age }) => age === null ? 1 : Math.min(1, age / data.lookladder.tierUp.seconds);

/** How fast something turns now, in turns a second: clunky ones stop and go. Reduced motion is slow and even. */
export function turnSpeed(data, tier, time, calm) {
  const { jerk, turnsPerSecond } = data.lookladder.tiers[tier];
  return calm ? turnsPerSecond * 0.3 : turnsPerSecond * (1 - jerk + jerk * 2 * Math.max(0, Math.sin(time * 5)) ** 2);
}
