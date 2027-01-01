/* Rusty used to be a flat strip of five zones. Each zone became a region of the
   round planet, in the same order and with the same pieces of junk in the same
   order, so the list of cleared junk still fits:
     Can Pile -> Rust Flats, Old Street -> Tire Swamp, Scrap Fields -> Scrap Canyon,
     Car Dump -> Car Graveyard, The Big Heap -> Junk Mountain */

/** Saves don't say how old they are, but a place on the flat map has two numbers, and one on the planet has three. */
export const isFlatRusty = d => Boolean(d) && typeof d === 'object' && d.px !== undefined && d.pz === undefined;

/** The same progress on the round planet, starting at the base. Leaves any other save as it is. */
export const movedToPlanet = (d, start) => isFlatRusty(d) ? { ...d, ...start } : d;
