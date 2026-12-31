/* feedback */
const parts=[],texts=[];let toastT=0,rain=0;const hintT={};
function toast(msg){const t=$('toast');t.textContent=msg;t.classList.add('on');toastT=FEEL.messageSeconds}
function hint(msg){const now=performance.now();if(hintT[msg]&&now-hintT[msg]<FEEL.repeatHintAfterSeconds*1000)return;hintT[msg]=now;toast(msg)}
function pop(x,y,txt,c){texts.push({x,y,startY:y,txt,c:c||'#fff',life:1})}
function burst(x,y,c,n){for(let i=0;i<n;i++){const a=Math.random()*6.28,s=40+Math.random()*120;parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:.6+Math.random()*.5,c,s:3+Math.random()*4})}}

function hud(){
  $('cubes').textContent=G.save.cubes;$('cubes2').textContent=G.save.cubes;
  $('belly').textContent=G.save.slots+'/'+cap();
  $('pct').textContent=cleanedPercent(G)+'%';
  const segs=$('map').children;
  for(let z=0;z<ZONES.length;z++){const f=frac(z);segs[z].style.background=mix(f)}
}
function mix(f){const a=[138,106,74],b=[100,178,76];return'rgb('+a.map((v,i)=>Math.round(v+(b[i]-v)*f)).join(',')+')'}

/* what each event from the game rules looks like */
const SHOW={
  enteredZone:e=>toast(ZONES[e.zone].name),
  collected(e){pop(e.x,e.y-10,'+'+e.value,'#ffe08a');burst(e.x,e.y,'#c9b79a',5);hud()},
  scoopTooSmall:e=>view3d?blockedHint():hint('Need a bigger scoop for '+TIERNAME[e.tier]),
  bellyFull:()=>hint('Belly full! Drive home to squish'),
  zoneCleaned(e){
    toast(ZONES[e.zone].name+' is clean!');
    for(let i=0;i<6;i++)burst(e.zone*ZW+ZW/2+(Math.random()-.5)*300,H/2+(Math.random()-.5)*400,'#9be36a',10);
  },
  planetCleaned(){rain=FEEL.rainSeconds;setTimeout(()=>$('win').classList.add('on'),FEEL.winMessageDelaySeconds*1000)},
  squished(e){pop(BASE.x,BASE.y-50,'+'+e.cubes+' cubes','#f2b632');burst(BASE.x,BASE.y,'#f2b632',16);hud();renderShop()},
  helperCollected(e){burst(e.x,e.y,'#c9b79a',4);hud()},
  helperDelivered(e){pop(BASE.x+20,BASE.y-30,'+'+e.cubes,'#f2b632');hud();renderShop()},
  windmillsPaid(){hud();if(Math.random()<.3)renderShop()}
};

/* sparkles, rising numbers, messages and rain move on by dt seconds */
function updateFeedback(dt){
  for(const q of parts){q.x+=q.vx*dt;q.y+=q.vy*dt;q.vx*=.92;q.vy*=.92;q.life-=dt}
  for(let i=parts.length-1;i>=0;i--)if(parts[i].life<=0)parts.splice(i,1);
  for(const t of texts){t.y-=30*dt;t.life-=dt*.8}
  for(let i=texts.length-1;i>=0;i--)if(texts[i].life<=0)texts.splice(i,1);
  if(toastT>0){toastT-=dt;if(toastT<=0)$('toast').classList.remove('on')}
  if(rain>0)rain-=dt;
}
