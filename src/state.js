const $=id=>document.getElementById(id);
const cv=$('cv'),cx=cv.getContext('2d');
let S,p,hs=[],zoneLeft=perZone(),cleared=perZone();
const fresh=()=>({cubes:0,scoop:0,belly:0,wheels:0,squish:0,helpers:0,wind:0,magnet:0,cargo:0,slots:0,alive:'',px:BASE.x+BOTS.golem.startRightOfBase,py:BASE.y,done:0,seen:0});

const cap=()=>UP.belly.capacity[S.belly], mult=()=>UP.squish.multiplier[S.squish];
function countZones(){zoneLeft=perZone();junk.forEach(j=>{if(j.alive)zoneLeft[j.zone]++})}
const frac=z=>ZT[z]?1-zoneLeft[z]/ZT[z]:1;
function totalPct(){const tot=junk.length,left=zoneLeft.reduce((a,b)=>a+b,0);return Math.floor((1-left/tot)*100)}
