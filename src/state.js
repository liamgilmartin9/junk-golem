const $=id=>document.getElementById(id);
const cv=$('cv'),cx=cv.getContext('2d');
/* the running game (see src/logic/game.js), or null until it starts */
let G=null;

const planetRandom=seededRandom(RUSTY.layout.seed);
const startingJunk=layoutJunk(DATA,planetRandom), deco=layoutPlants(DATA,planetRandom);

const cap=()=>bellyCapacity(DATA,G.save), frac=z=>cleanFraction(G,z);
