import { earn } from './earning.js';

/** Step: windmills make cubes. Part of a cube waits in windmillCubes until it is a whole one. */
export function runWindmills(data, game, { dt }) {
  const { save } = game;
  if (!save.wind) return { game, events: [] };
  const made = game.windmillCubes + dt * save.wind * data.upgrades.wind.cubesPerSecond;
  if (!(made >= 1)) return { game: { ...game, windmillCubes: made }, events: [] };
  const cubes = Math.floor(made);
  return {
    game: earn({ ...game, windmillCubes: made - cubes }, 'windmills', cubes),
    events: [{ type: 'windmillsPaid', cubes }],
  };
}
