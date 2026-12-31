function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const L=RUSTY.layout,R=rng(L.seed);
const junk=[];
/* pile: {x,y,radius} to heap junk there, or nothing to scatter it over the zone */
function place(type,zone,pile){
  const t=T[type];
  for(let k=0;k<L.triesPerPiece;k++){
    let x,y;
    if(pile){const a=R()*Math.PI*2,d=Math.sqrt(R())*pile.radius;x=pile.x+Math.cos(a)*d;y=pile.y+Math.sin(a)*d}
    else{x=zone*ZW+L.sideMargin+R()*(ZW-2*L.sideMargin);y=L.topMargin+R()*(H-2*L.topMargin)}
    if(Math.hypot(x-BASE.x,y-BASE.y)<L.clearAroundBase)continue;
    if(MILLS.some(m=>Math.hypot(m.x-x,m.y-y)<L.clearAroundWindmills))continue;
    if(junk.some(j=>Math.hypot(j.x-x,j.y-y)<j.r+t.radius+L.gapBetweenJunk))continue;
    junk.push({type,zone,x,y,r:t.radius,rot:R()*6.28,alive:1});return;
  }
}
ZONES.forEach((zone,z)=>zone.junk.forEach(({type,count,pile})=>{for(let i=0;i<count;i++)place(type,z,pile)}));
const ZT=perZone();junk.forEach(j=>ZT[j.zone]++);

const deco=[];
for(let z=0;z<ZONES.length;z++)for(let i=0;i<L.plantsPerZone;i++){const th=R();deco.push({z,x:z*ZW+15+R()*(ZW-30),y:25+R()*(H-50),th,k:th>.8?2:th>.45?1:0,c:['#ffd84a','#ff86b0','#ffffff','#9ad7ff'][i%4],s:.7+R()*.6})}
