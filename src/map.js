/* the restore meter at the top, and the small round map. The map shows the whole planet, flattened around the base:
   the base in the middle, the far side all around the edge, and the crashed ship towards the top. */
const MAP_CELLS=42;let mapRegions=null,mapShown='';
/* the place on the map, from -1 to 1 */
function mapSpot(at){const {away,bearing}=fromBase(DATA,at);return{x:away/180*Math.sin(bearing*RADIANS),y:-away/180*Math.cos(bearing*RADIANS)}}

function regionMeter(){
  const segs=$('map').children,open=REGIONS.map((_,z)=>regionOpen(DATA,G.save,z));
  for(let z=0;z<REGIONS.length;z++){
    const share=Math.floor(frac(z)*100+1e-9);
    segs[z].style.background='linear-gradient(to right,#74c650 '+share+'%,'+REGIONS[z].ground+' '+share+'%)';
    segs[z].className=(open[z]?'':'closed')+(z===G.region?' here':'');
  }
  if(G.region>=0){$('whereName').textContent=REGIONS[G.region].name;$('wherePct').textContent=percentText(frac(G.region))}
  REGIONS.forEach((_,z)=>{const at=padSpot(DATA,z),s=$('padDots').children[z].style,one=at&&G.save.pads[z]?mapSpot(at.at):null;s.display=one?'':'none';if(one){s.left=50+50*one.x+'%';s.top=50+50*one.y+'%'}});
  $('partDots').innerHTML=glintSpots(DATA,G).filter(({region})=>open[region]).map(({patch})=>{const {x,y}=mapSpot(G.patches[patch].at);return'<i style="left:'+(50+50*x).toFixed(1)+'%;top:'+(50+50*y).toFixed(1)+'%"></i>'}).join('');
  drawMap(open);
}
function drawMap(open){
  const look=REGIONS.map((_,z)=>mix(Math.floor(frac(z)*20)/20,z)+(open[z]?'':'x')).join();
  if(look===mapShown)return;mapShown=look;
  const c=$('globe').getContext('2d'),n=MAP_CELLS,cell=$('globe').width/n||4;
  const at=(i,j)=>{const x=(i+.5)/n*2-1,y=(j+.5)/n*2-1,d=Math.hypot(x,y);return d>1?null:frameTowards(DATA,BASE_FRAME,{away:d*180,bearing:Math.atan2(x,-y)/RADIANS}).at};
  mapRegions??=Array.from({length:n*n},(_,k)=>{const place=at(k%n,Math.floor(k/n));return place?regionAt(DATA,place):-1});
  mapRegions.forEach((z,k)=>{
    if(z<0)return;
    c.globalAlpha=1;c.fillStyle='#16231d';c.fillRect(k%n*cell,Math.floor(k/n)*cell,cell,cell);
    c.globalAlpha=open[z]?1:.55;c.fillStyle=mix(frac(z),z);c.fillRect(k%n*cell,Math.floor(k/n)*cell,cell,cell);
  });
  c.globalAlpha=1;
}
function moveMapDots(){
  const {companion,player}=G,one=mapSpot(player.at),two=mapSpot(placeFrom(DATA,player,Math.cos(player.a)*60,Math.sin(player.a)*60)),s=$('dot').style;
  s.left=50+50*one.x+'%';s.top=50+50*one.y+'%';s.transform='translate(-50%,-50%) rotate('+(Math.atan2(two.x-one.x,one.y-two.y)).toFixed(2)+'rad)';
  const ride=G.parked[G.save.last],r=$('rideDot').style;r.display=ride&&!G.save.driving?'block':'none';if(ride){const at=mapSpot(ride.at);r.left=50+50*at.x+'%';r.top=50+50*at.y+'%'}
  const golem=mapSpot(companion.at),g=$('golemDot').style;g.left=50+50*golem.x+'%';g.top=50+50*golem.y+'%';
}
{const ship=mapSpot(frameTowards(DATA,BASE_FRAME,LANDMARK).at),s=$('shipDot').style;s.left=50+50*ship.x+'%';s.top=50+50*ship.y+'%'}
