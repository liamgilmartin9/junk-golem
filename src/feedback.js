/* feedback. Everything stays at its place on the planet; sparkles fly to x, y from there. */
const parts=[],texts=[];let toastT=0,rain=0;const hintT={};
function toast(msg){const t=$('toast');t.textContent=msg;t.classList.add('on');toastT=FEEL.messageSeconds}
function hint(msg){const now=performance.now();if(hintT[msg]&&now-hintT[msg]<FEEL.repeatHintAfterSeconds*1000)return;hintT[msg]=now;toast(msg)}
function pop(at,txt,c){texts.push({at,txt,c:c||'#fff',life:1})}
function burst(at,c,n){const frame=frameAt(at);for(let i=0;i<n;i++){const a=Math.random()*6.28,s=40+Math.random()*120;parts.push({frame,x:0,y:0,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:.6+Math.random()*.5,c,s:3+Math.random()*4})}}

function hud(){
  $('cubes').textContent=G.save.cubes;$('cubes2').textContent=G.save.cubes;
  $('belly').textContent=G.save.slots+'/'+cap();
  $('pct').textContent=cleanedPercent(G)+'%';
  regionMeter();
}
/* the ground color of region z when a share f of it is clean */
function mix(f,z){const a=[1,3,5].map(i=>parseInt(REGIONS[z].ground.slice(i,i+2),16)),b=[100,178,76];return'rgb('+a.map((v,i)=>Math.round(v+(b[i]-v)*f)).join(',')+')'}

/* what each event from the game rules looks like */
const SHOW={
  enteredRegion(e){toast(REGIONS[e.region].name);regionMeter()},
  regionClosed:e=>hint(REGIONS[e.region].name+' needs Scoop level '+REGIONS[e.region].needsScoop),
  collected(e){digging=1;pop(e.at,'+'+e.value,'#ffe08a');burst(e.at,'#c9b79a',5);hud()},
  scoopTooSmall:e=>view3d?blockedHint():hint('Need a bigger scoop for '+TIERNAME[e.tier]),
  bellyFull:()=>hint('Backpack full! Walk home to squish'),
  regionCleaned(e){
    toast(REGIONS[e.region].name+' is clean!');
    for(let i=0;i<6;i++)burst(placeFrom(DATA,G.player,(Math.random()-.5)*400,(Math.random()-.5)*400),'#9be36a',10);
  },
  planetCleaned(){
    const people=Object.values(DATA.species).filter(s=>s.home==='Rusty').map(s=>s.name).join(' and the ');
    $('winSpecies').textContent='The '+people+' came home! You can now play as one: change your astronaut at your base.';
    rain=FEEL.rainSeconds;setTimeout(()=>$('win').classList.add('on'),FEEL.winMessageDelaySeconds*1000);
  },
  squished(e){pop(BASE_FRAME.at,'+'+e.cubes+' cubes','#f2b632');burst(BASE_FRAME.at,'#f2b632',16);hud();renderShop()},
  golemCollected(e){burst(e.at,'#c9b79a',4);hud()},
  golemDelivered(e){pop(BASE_FRAME.at,'Golem +'+e.cubes,'#f2b632');hud();renderShop()},
  powerTripped(){showFactoryButtons();save()},
  extracted(e){burst(e.at,'#c9b79a',3);hud()},
  compacted(e){pop(e.at,'+'+e.cubes,'#f2b632');hud()},
  windmillsPaid(){hud();if(Math.random()<.3)renderShop()}
};

/* sparkles, rising numbers, messages and rain move on by dt seconds */
function updateFeedback(dt){
  for(const q of parts){q.x+=q.vx*dt;q.y+=q.vy*dt;q.vx*=.92;q.vy*=.92;q.life-=dt}
  for(let i=parts.length-1;i>=0;i--)if(parts[i].life<=0)parts.splice(i,1);
  for(const t of texts)t.life-=dt*.8;
  for(let i=texts.length-1;i>=0;i--)if(texts[i].life<=0)texts.splice(i,1);
  if(toastT>0){toastT-=dt;if(toastT<=0)$('toast').classList.remove('on')}
  if(rain>0)rain-=dt;
}
