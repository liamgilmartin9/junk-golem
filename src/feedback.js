/* feedback. Everything stays at its place on the planet; sparkles fly to x, y from there. */
const parts=[],texts=[];let toastT=0,rain=0,hudDue=false,runningPop=null,crunchTold=false;const hintT={};
function toast(msg){const t=$('toast');t.textContent=msg;t.classList.add('on');toastT=FEEL.messageSeconds}
function hint(msg){const now=performance.now();if(hintT[msg]&&now-hintT[msg]<FEEL.repeatHintAfterSeconds*1000)return;hintT[msg]=now;toast(msg)}
function pop(at,txt,c){texts.push({at,txt,c:c||'#fff',life:1})}
function burst(at,c,n){const frame=frameAt(at);for(let i=0;i<n&&parts.length<160;i++){const a=Math.random()*6.28,s=40+Math.random()*120;parts.push({frame,x:0,y:0,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:.6+Math.random()*.5,c,s:3+Math.random()*4})}}

function hud(){
  $('cubes').textContent=G.save.cubes;$('cubes2').textContent=G.save.cubes;
  $('belly').textContent=G.save.slots+'/'+cap();
  const cubes=G.save.crunched.length,most=Math.max(cubes,DATA.cleaning.pack.cubes);
  $('load').innerHTML=Array.from({length:most},(_,i)=>'<i'+(i<cubes?' class="f"':'')+'></i>').join('');
  $('pct').textContent=cleanedPercent(G)+'%';
  regionMeter();
}
/* the ground color of region z when a share f of it is clean: from rust, through soil, to green */
function mix(f,z){
  const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)),{soil,grass}=VIEW.clean;
  const [a,b]=f<.5?[REGIONS[z].ground,soil]:[soil,grass],c=rgb(a),d=rgb(b),share=f<.5?f*2:f*2-1;
  return'rgb('+c.map((v,i)=>Math.round(v+(d[i]-v)*share)).join(',')+')';
}
/* Quick pickups in a row add up in one rising number. */
function popCollected(at,value){
  if(!runningPop||runningPop.life<.5||!texts.includes(runningPop)){pop(at,'',"#ffe08a");runningPop=texts[texts.length-1];runningPop.sum=0}
  runningPop.sum+=value;Object.assign(runningPop,{at,txt:'+'+runningPop.sum,life:1});
}

/* what each event from the game rules looks like */
const SHOW={
  enteredRegion(e){toast(REGIONS[e.region].name);regionMeter()},
  regionClosed:e=>hint(REGIONS[e.region].name+' needs Scoop level '+REGIONS[e.region].needsScoop),
  collected(e){
    digging=1;popCollected(e.at,e.value);flyToPack(e);pickupSound(e.kind);nudge(FEEL.shake.pickup);hudDue=true;
    const metal=JUNK.types[e.kind].metal;burst(e.at,metal?'#ffd9a0':'#c9b79a',FEEL.pickup.dust);
  },
  crunched(e){
    golemCrunch=1;packPop=1;nudge(FEEL.shake.crunch);crunchSound();burst(G.player.at,'#f2b632',10);hudDue=true;
    if(!crunchTold){crunchTold=true;toast('Golem crunched it! You can carry '+DATA.cleaning.pack.cubes+' cubes')}
    else pop(G.player.at,'Crunch!','#f2b632');
  },
  patchCleared(e){
    toast('Patch cleared, '+REGIONS[e.region].name+' '+e.percent+'%');
    const near=apart(e.at,G.player.at)<FEEL.glow.within;patchSound(near?1:.35);if(near)nudge(FEEL.shake.patch);
  },
  scoopTooSmall:e=>view3d?blockedHint():hint('Need a bigger scoop for '+TIERNAME[e.tier]),
  bellyFull:()=>hint('Backpack full! Walk home to squish'),
  regionCleaned(e){
    toast(REGIONS[e.region].name+' is clean!');regionSound();nudge(FEEL.shake.patch);
    for(let i=0;i<6;i++)burst(placeFrom(DATA,G.player,(Math.random()-.5)*400,(Math.random()-.5)*400),'#9be36a',10);
  },
  planetCleaned(){
    const people=Object.values(DATA.species).filter(s=>s.home==='Rusty').map(s=>s.name).join(' and the ');
    $('winSpecies').textContent='The '+people+' came home! You can now play as one: change your astronaut at your base.';
    rain=FEEL.rainSeconds;setTimeout(()=>$('win').classList.add('on'),FEEL.winMessageDelaySeconds*1000);
  },
  squished(e){pop(BASE_FRAME.at,'+'+e.cubes+' cubes','#f2b632');burst(BASE_FRAME.at,'#f2b632',16);sellSound();hud();renderShop()},
  golemCollected(e){burst(e.at,'#c9b79a',4);hud()},
  golemDelivered(e){pop(BASE_FRAME.at,'Golem +'+e.cubes,'#f2b632');hud();renderShop()},
  powerTripped(){showFactoryButtons();save()},
  extracted(e){burst(e.at,'#c9b79a',3);hud()},
  compacted(e){pop(e.at,'+'+e.cubes,'#f2b632');hud()},
  windmillsPaid(){hud();if(Math.random()<.3)renderShop()}
};

/* sparkles, rising numbers, messages and rain move on by dt seconds */
function updateFeedback(dt){
  if(hudDue){hudDue=false;hud()}
  for(const q of parts){q.x+=q.vx*dt;q.y+=q.vy*dt;q.vx*=.92;q.vy*=.92;q.life-=dt}
  for(let i=parts.length-1;i>=0;i--)if(parts[i].life<=0)parts.splice(i,1);
  for(const t of texts)t.life-=dt*.8;
  for(let i=texts.length-1;i>=0;i--)if(texts[i].life<=0)texts.splice(i,1);
  if(toastT>0){toastT-=dt;if(toastT<=0)$('toast').classList.remove('on')}
  if(rain>0)rain-=dt;
}
