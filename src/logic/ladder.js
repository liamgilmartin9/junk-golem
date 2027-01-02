/* The long ladders of upgrades. Each has many small levels, and every 10th is a big jump. data/upgrades.json has the numbers:
     levels: how many there are, start: what it does at level 0
     steps: most levels multiply that by `most`, and every `every`th level by `big`
     costs: the first level costs `first`, and each next one a number of times as much. `grows` has that number for levels 1 to 10, for 11 to 20, and so on.
   Boots don't multiply. They add the same for every level, so walking stays easy to steer.
   data/tools.json has the tools. The tool power decides which one is held: a new one for every big jump. */

const neat = (n, digits) => Number(n.toPrecision(digits));

const ladders = new WeakMap();
/** {costs: one for each level, does: what it does at each level, from 0}. Kept, because it is asked for all the time. */
function ladder(data, id) {
  const upgrade = data.upgrades[id];
  if (!ladders.has(upgrade)) {
    const { costs: { first, grows }, each, levels, start } = upgrade, { big, every, most } = data.upgrades.steps;
    const costs = [], does = [start ?? 0];
    let exact = start ?? 0, cost = first;
    for (let i = 0; i < levels; i++) {
      if (i) cost *= grows[Math.min(grows.length - 1, Math.floor(i / every))];
      costs.push(neat(cost, 2));
      exact = each ? exact + each : exact * ((i + 1) % every ? most : big);
      does.push(each ? exact : neat(exact, 3));
    }
    ladders.set(upgrade, { costs: costs.map(Math.round), does });
  }
  return ladders.get(upgrade);
}

/** An upgrade's top level. */
export const topLevel = (data, id) => data.upgrades[id].levels;
export const upgradeCosts = (data, id) => ladder(data, id).costs;
/** Is this level one of the big jumps? */
export const isBigLevel = (data, level) => level > 0 && level % data.upgrades.steps.every === 0;

/** How much all milestones reached so far multiply this upgrade. save.boosts: how many were reached in each region, see milestones in data/cleaning.json. */
export const boostOf = (data, save, id) => save.boosts.reduce((product, reached) => data.cleaning.milestones.slice(0, reached).reduce((p, { times, what }) => what === id ? p * times : p, product), 1);

/** What an upgrade does at its level, or at another one: junk for each piece, room in the Backpack, and so on. */
export const powerOfUpgrade = (data, save, id, level = save[id]) => ladder(data, id).does[level] * boostOf(data, save, id);

/** Junk taken with every bite. */
export const toolPower = (data, save, level) => Math.round(powerOfUpgrade(data, save, 'scoop', level));
/** How many times its worth junk sells for. */
export const sellValue = (data, save, level) => powerOfUpgrade(data, save, 'squish', level);
/** How much junk the golem's bin holds. */
export const golemRoom = (data, save, level) => Math.round(powerOfUpgrade(data, save, 'golem', level));
/** How fast the golem drives with a load. This adds up, like Boots. */
export const golemPace = (data, save, level = save.golem) => data.upgrades.golem.speed.start + data.upgrades.golem.speed.each * level;
export const bootSpeed = (data, save, level) => powerOfUpgrade(data, save, 'wheels', level);

/** Which tool is held, from 0 for bare hands. */
export const toolTier = (data, save, level = save.scoop) => Math.min(data.tools.tiers.length - 1, Math.floor(level / data.tools.levelsEach));
/** A tool gets one more part halfway to the next one. Does it have that now? The last tool has no next one. */
export const toolHasPart = (data, { scoop }) => scoop < (data.tools.tiers.length - 1) * data.tools.levelsEach && scoop % data.tools.levelsEach >= data.tools.newPartAfter;
export const toolOf = (data, save, level) => data.tools.tiers[toolTier(data, save, level)];
