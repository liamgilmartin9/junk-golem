const $=id=>document.getElementById(id);
const cv=$('cv'),cx=cv.getContext('2d');
/* The game is in 3D. Add ?2d to the address for the old view from above, and ?stats to see the 3D view's speed. */
let view3d=!/[?&]2d\b/.test(location.search);
/* the running game (see src/logic/game.js), or null until it starts */
let G=null;

const planetRandom=seededRandom(RUSTY.layout.seed);
const startingJunk=layoutJunk(DATA,planetRandom), rocks=layoutRocks(DATA,planetRandom), deco=layoutPlants(DATA,planetRandom);
const stones=layoutStones(DATA,planetRandom), ridges=layoutRidges(DATA,planetRandom), signSpots=layoutBorders(DATA,RUSTY.ridge.signsEvery);

const cap=()=>bellyCapacity(DATA,G.save), frac=z=>cleanFraction(G,z);
const ridgeStands=ridge=>!regionOpen(DATA,G.save,ridge.region);
