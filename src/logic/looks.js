/* What the astronaut, the Junk Golem and the vehicles look like. A look is a list of choices, such as
   {species: 'nubbin', body: 'round', ...}. What there is to choose from is in data/looks.json and data/species.json. */

/** Every vehicle has the same choices, each with its own list. */
function vehicleChoices(id) {
  return { paint: data => data.looks.colors, trim: data => data.looks.colors, decal: data => data.looks[id].decal, ornament: data => data.looks[id].ornament };
}
const CHOICES = {
  astronaut: {
    species: data => data.species, body: data => data.looks.astronaut.body,
    primary: data => data.looks.colors, secondary: data => data.looks.colors, accent: data => data.looks.colors,
    helmet: data => data.looks.astronaut.helmet, visor: data => data.looks.glows, backpack: data => data.looks.astronaut.backpack,
  },
  golem: {
    body: data => data.looks.golem.body, paint: data => data.looks.colors, trim: data => data.looks.colors,
    eyes: data => data.looks.glows, extra: data => data.looks.golem.extra,
  },
  rover: vehicleChoices('rover'),
};

/** What can be chosen for one part of a look: {id: {name, ...}}. who: 'astronaut', 'golem' or a vehicle */
export const choicesFor = (data, who, part) => CHOICES[who][part](data);
export const startLook = (data, who) => ({ ...data.looks[who].start });

/** Each planet has its own people. Restoring their planet unlocks them. Rusty is the only planet so far, so `done` is enough. */
export const speciesOpen = (data, save, id) => !data.species[id].home || Boolean(save.done);

export const canChoose = (data, save, who, part, id) => typeof id === 'string' && Object.hasOwn(choicesFor(data, who, part), id)
  && (part !== 'species' || speciesOpen(data, save, id));

/** Is this a complete look, with only choices this save can make? */
export const validLook = (data, save, who, look) => Boolean(look) && typeof look === 'object'
  && Object.keys(CHOICES[who]).every(part => canChoose(data, save, who, part, look[part]));

/** The same look, with starting choices for everything that is missing or can't be chosen. */
export const fixLook = (data, save, who, look) => Object.fromEntries(Object.entries(startLook(data, who))
  .map(([part, start]) => [part, canChoose(data, save, who, part, look?.[part]) ? look[part] : start]));
