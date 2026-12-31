/* short names for the numbers in data/*.json (the build puts them all in DATA) */
const {bots:BOTS,feel:FEEL,junk:JUNK,rusty:RUSTY,upgrades:UP}=DATA;
const ZONES=RUSTY.zones, ZW=RUSTY.zoneWidth, W=ZW*ZONES.length, H=RUSTY.height;
const BASE=RUSTY.base, MILLS=RUSTY.windmillSpots;
const T=JUNK.types, TIERNAME=JUNK.tierNames;
/* one 0 per zone */
const perZone=()=>ZONES.map(()=>0);
/* an upgrade's top level is the number of costs it has */
const topLevel=id=>UP[id].costs.length;
