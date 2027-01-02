/* feedback. Everything stays at its place on the planet; sparkles fly to x, y from there. */
const parts=[],texts=[];let toastT=0,rain=0,hudDue=false,runningPop=null,crunchTold=false;const hintT={};
function toast(msg){const t=$('toast');t.textContent=msg;t.classList.add('on');toastT=FEEL.messageSeconds}
function hint(msg){const now=performance.now();if(hintT[msg]&&now-hintT[msg]<FEEL.repeatHintAfterSeconds*1000)return;hintT[msg]=now;toast(msg)}
function pop(at,txt,c){texts.push({at,txt,c:c||'#fff',life:1})}
function burst(at,c,n){const frame=frameAt(at);for(let i=0;i<n&&parts.length<160;i++){const a=Math.random()*6.28,s=40+Math.random()*120;parts.push({frame,x:0,y:0,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:.6+Math.random()*.5,c,s:3+Math.random()*4})}}

function hud(){
  $('cubes').textContent=$('cubes2').textContent=shortNumber(G.save.cubes);
  const {driving,slots}=G.save; // while driving it shows everything on board, with the room in the bed
  $('packName').textContent=driving?'Load':'Pack';$('belly').textContent=driving?shortNumber(slots)+'/'+shortNumber(carryLimit(DATA,G.save)):shortNumber(looseJunk(DATA,G.save))+'/'+shortNumber(cap());
  const cubes=cubesOnBack(DATA,G.save),most=DATA.cleaning.pack.cubes;
  $('load').innerHTML=Array.from({length:most},(_,i)=>'<i'+(i<cubes?' class="f"':'')+'></i>').join('');
  $('pct').textContent=percentText(planetFraction(G));
  regionMeter();showTool();showActions();
}
/* the tool in hand, and cubes a minute */
const TOOL_PICTURES=[
  '<path d="M7 22v-9l-2.6-3.4 1.6-1.2L8 10.6V4h2v5h1V2.6h2V9h1V4h2v6.4l2-1.6 1.6 1.4L16 15v7z"/>',
  '<path d="M19.5 2 22 4.5l-9 9 1.6 1.6c.8 3-3.6 7-9.6 6.9C4.9 16 9 11.6 12 12.4z"/>',
  '<path d="M2 2h6v5H6.5v4H13V8h9v3h-6v5h6v3h-9v-4H3.5V7H2z"/>',
  '<path d="M2 8h11V5h3v2l6-3v14l-6-3v2h-3v-3h-2v6H7v-6H2zM4 10v2h7v-2z" fill-rule="evenodd"/>',
  '<path d="M9 2a7 7 0 0 1 7 7v5h2l4 8H10l4-8V9A5 5 0 0 0 9 4a4 4 0 0 0-4 4v2h2v12H1V10h2V8a6 6 0 0 1 6-6z"/>',
];
function showTool(){
  const tier=toolNow();
  setText('toolName',TOOLS[tier].short);setText('toolLevel','Tier '+(tier+1)+' · Lv '+G.save.scoop);
  if($('toolIcon').shows!==tier){$('toolIcon').shows=tier;$('toolIcon').innerHTML=TOOL_PICTURES[tier];$('tool').style.setProperty('--tool',TOOLS[tier].color)}
}
let incomeWait=0;
function keepIncomeFresh(dt){incomeWait-=dt;if(incomeWait>0)return;incomeWait=.5;setText('income','+'+shortNumber(incomePerMinute(DATA,G)));showActions()}
/* the ground color of region z when a share f of it is clean: from rust, through soil, to green */
function mix(f,z){
  const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)),{soil,grass}=VIEW.clean;
  const [a,b]=f<.5?[REGIONS[z].ground,soil]:[soil,grass],c=rgb(a),d=rgb(b),share=f<.5?f*2:f*2-1;
  return'rgb('+c.map((v,i)=>Math.round(v+(d[i]-v)*share)).join(',')+')';
}
/* Quick pickups in a row add up in one rising number: how much junk went into the Backpack. */
function popCollected(at,value){
  if(!runningPop||runningPop.life<.5||!texts.includes(runningPop)){pop(at,'',"#ffe08a");runningPop=texts[texts.length-1];runningPop.sum=0}
  runningPop.sum+=value;Object.assign(runningPop,{at,txt:'+'+shortNumber(runningPop.sum),life:1});
}

/* Sweeping on a pad sells every bite, so that is shown together, now and then. */
const soldPop={at:null,cubes:0,due:false,wait:0};
function showSold(dt){
  soldPop.wait-=dt;if(!soldPop.due||soldPop.wait>0)return;
  const {at,cubes}=soldPop;Object.assign(soldPop,{cubes:0,due:false,wait:.7});
  if(cubes){pop(at,'+'+shortNumber(cubes)+' cubes','#f2b632');burst(at,'#f2b632',16);sellSound(looksNow.squish?.tier)}
  renderShop();
}

/* what each event from the game rules looks like */
const SHOW={
  enteredRegion(e){toast(REGIONS[e.region].name);regionMeter()},
  regionClosed:e=>hint(REGIONS[e.region].name+' needs the '+TOOLS[toolFor(REGIONS[e.region].needsScoop)].name),
  collected(e){
    digging=1;popCollected(e.at,e.units);flyToPack(e);pickupSound(e.kind);nudge(FEEL.shake.pickup);hudDue=true;
    const metal=JUNK.types[e.kind].metal;burst(e.at,metal?'#ffd9a0':'#c9b79a',FEEL.pickup.dust);
  },
  crunched(e){
    golemCrunch=1;packPop=1;nudge(FEEL.shake.crunch);crunchSound();burst(G.player.at,'#f2b632',10);hudDue=true;
    if(!crunchTold){crunchTold=true;toast('Golem crunched it! You can carry '+DATA.cleaning.pack.cubes+' cubes of junk')}
    else pop(G.player.at,'Crunch!','#f2b632');
  },
  patchCleared(e){
    const first=padSpot(DATA,e.region)&&!G.save.pads[e.region]&&G.patches.filter((patch,p)=>patch.region===e.region&&G.piles[p].layers===0).length===1;
    toast(first?'You can build a sell pad in '+REGIONS[e.region].name+' now!':'Patch cleared, '+REGIONS[e.region].name+' '+e.percent+'%');
    const near=apart(e.at,G.player.at)<FEEL.glow.within;patchSound(near?1:.35);if(near)nudge(FEEL.shake.patch);
  },
  layerCleared(e){if(apart(e.at,G.player.at)<FEEL.glow.within){layerSound();nudge(FEEL.shake.pickup)}},
  milestone(e){
    if(e.percent===100)return; // the region is clean, and that is the bigger news
    toast(REGIONS[e.region].name+' '+e.percent+'% clean: '+UP[e.what].name+' ×'+e.times+' for good');milestoneSound();
  },
  handedOver(e){golemCrunch=1;handOverSound();toast(e.all?'Golem takes it to the nearest pad':'Golem takes '+shortNumber(e.units)+' of it');hud()},
  scoopTooSmall:e=>view3d?blockedHint():hint('You need the '+TOOLS[e.tier].name+' for '+TIERNAME[e.tier]),
  bellyFull:()=>hint(handOverProblem(DATA,G)?'Backpack full! Sell it at a pad':'Backpack full! Sell it, or give it to your golem'),
  regionCleaned(e){
    toast(REGIONS[e.region].name+' is clean!');regionSound();nudge(FEEL.shake.patch);
    for(let i=0;i<6;i++)burst(placeFrom(DATA,G.player,(Math.random()-.5)*400,(Math.random()-.5)*400),'#9be36a',10);
  },
  planetCleaned(){
    const people=Object.values(DATA.species).filter(s=>s.home==='Rusty').map(s=>s.name).join(' and the ');
    $('winSpecies').textContent='The '+people+' came home! You can now play as one: change your astronaut at your base.';
    rain=FEEL.rainSeconds;setTimeout(()=>$('win').classList.add('on'),FEEL.winMessageDelaySeconds*1000);
  },
  squished(e){slamPress();soldPop.cubes+=e.cubes;Object.assign(soldPop,{at:e.at,due:true});hudDue=true},
  golemCollected(e){burst(e.at,'#c9b79a',4);hud()},
  golemDelivered(e){pop(e.at,'Golem +'+shortNumber(e.cubes),'#f2b632');hud();renderShop()},
  helpedOut(e){toast('Your golem found '+shortNumber(e.cubes)+' old cubes. Enough for your next tool!');hud();renderShop();save()},
  powerTripped(){showFactoryButtons();save()},
  extracted(e){burst(e.at,'#c9b79a',3);hud()},
  compacted(e){pop(e.at,'+'+shortNumber(e.cubes),'#f2b632');hud()},
  windmillsPaid(){hud();if(Math.random()<.3)renderShop()}
};

/* sparkles, rising numbers, messages and rain move on by dt seconds */
function updateFeedback(dt){
  if(hudDue){hudDue=false;hud()}
  showSold(dt);
  for(const q of parts){q.x+=q.vx*dt;q.y+=q.vy*dt;q.vx*=.92;q.vy*=.92;q.life-=dt}
  for(let i=parts.length-1;i>=0;i--)if(parts[i].life<=0)parts.splice(i,1);
  for(const t of texts)t.life-=dt*.8;
  for(let i=texts.length-1;i>=0;i--)if(texts[i].life<=0)texts.splice(i,1);
  if(toastT>0){toastT-=dt;if(toastT<=0)$('toast').classList.remove('on')}
  if(rain>0)rain-=dt;
}
