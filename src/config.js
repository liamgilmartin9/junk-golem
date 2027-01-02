/* short names for the numbers in data/*.json (the build puts them all in DATA) */
const {bots:BOTS,feel:FEEL,junk:JUNK,rusty:RUSTY,upgrades:UP,view3d:VIEW}=DATA;
const REGIONS=RUSTY.regions, BASE=RUSTY.base, LANDMARK=RUSTY.landmark;
/* places in short: how far apart, and where something is from the player */
const apart=(a,b)=>distanceBetween(DATA,a,b), fromPlayer=at=>localSpot(DATA,G.player,at);
const MILLS=RUSTY.windmillSpots.map(({x,y})=>placeFrom(DATA,BASE_FRAME,x,y));
const TIERNAME=JUNK.tierNames, TOOLS=DATA.tools.tiers;
const toolNow=()=>toolTier(DATA,G.save); // the number of the tool in hand, from 0 for bare hands
const toolFor=level=>toolTier(DATA,null,level); // the tool that comes with this tool power
