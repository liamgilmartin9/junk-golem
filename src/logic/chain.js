/* Picking up one thing after another quickly is a chain, and every next pickup in it sounds a bit higher. chain: {count, at}, or null before the first one. */

/** The chain after one more pickup at this time. After a pause it starts again. */
export const nextInChain = (data, chain, time) => ({ count: chain && time - chain.at <= data.cleaning.chain.pauseSeconds ? chain.count + 1 : 0, at: time });

/** How many times higher the sound is at this point in the chain. The steps in the data are half notes on a piano. */
export function chainPitch(data, { count }) {
  const { pitchSteps } = data.cleaning.chain;
  return 2 ** (pitchSteps[Math.min(count, pitchSteps.length - 1)] / 12);
}
