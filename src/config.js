/* short names for the numbers in data/*.json (the build puts them all in DATA) */
const {bots:BOTS,feel:FEEL,junk:JUNK,rusty:RUSTY,upgrades:UP,view3d:VIEW}=DATA;
const REGIONS=RUSTY.regions, BASE=RUSTY.base, LANDMARK=RUSTY.landmark;
/* places in short: how far apart, and where something is from the golem */
const apart=(a,b)=>distanceBetween(DATA,a,b), fromGolem=at=>localSpot(DATA,G.golem,at);
const MILLS=RUSTY.windmillSpots.map(({x,y})=>placeFrom(DATA,BASE_FRAME,x,y));
const TIERNAME=JUNK.tierNames;
