/** The game with these cubes, and a note of who made them: 'hand' (the player and their golem), 'machines' or 'windmills'. */
export const earn = (game, who, cubes) => ({ ...game, save: { ...game.save, cubes: game.save.cubes + cubes }, earned: { ...game.earned, [who]: (game.earned?.[who] ?? 0) + cubes } });
