/* drawing */
let cw=0,ch=0,dpr=1;
function resize(){const r=cv.getBoundingClientRect();dpr=Math.min(2,devicePixelRatio||1);cw=r.width;ch=r.height;cv.width=Math.round(cw*dpr);cv.height=Math.round(ch*dpr)}
const ro=new ResizeObserver(resize);ro.observe(cv);

function drawJunk(j){
  cx.save();cx.translate(j.x,j.y);cx.rotate(j.rot);
  const t=j.type;
  if(t==='can'){cx.fillStyle='#9aa3a6';cx.fillRect(-5,-8,10,16);cx.fillStyle='#c4683a';cx.fillRect(-5,-3,10,5);cx.fillStyle='#6d7477';cx.fillRect(-5,-8,10,2)}
  else if(t==='box'){cx.fillStyle='#b48a55';cx.fillRect(-12,-12,24,24);cx.strokeStyle='#7d5c33';cx.lineWidth=2;cx.strokeRect(-12,-12,24,24);cx.beginPath();cx.moveTo(-12,0);cx.lineTo(12,0);cx.stroke()}
  else if(t==='tire'){cx.strokeStyle='#26221f';cx.lineWidth=7;cx.beginPath();cx.arc(0,0,11,0,6.28);cx.stroke();cx.strokeStyle='#4a4440';cx.lineWidth=2;cx.beginPath();cx.arc(0,0,11,0,6.28);cx.stroke()}
  else if(t==='bike'){cx.strokeStyle='#3d3d3d';cx.lineWidth=3;cx.beginPath();cx.arc(-10,4,7,0,6.28);cx.moveTo(17,4);cx.arc(10,4,7,0,6.28);cx.stroke();cx.strokeStyle='#c4683a';cx.beginPath();cx.moveTo(-10,4);cx.lineTo(-2,-6);cx.lineTo(10,4);cx.moveTo(-2,-6);cx.lineTo(8,-6);cx.lineTo(10,4);cx.stroke()}
  else if(t==='car'){cx.fillStyle='#a35a34';rr(-28,-15,56,30,7);cx.fill();cx.fillStyle='#7f8f94';rr(-12,-11,22,22,4);cx.fill();cx.fillStyle='#6b3a22';cx.fillRect(14,-13,8,26);cx.fillStyle='#1f1c1a';cx.fillRect(-22,-18,9,4);cx.fillRect(10,-18,9,4);cx.fillRect(-22,14,9,4);cx.fillRect(10,14,9,4)}
  else{cx.fillStyle='#6f6253';cx.beginPath();for(let i=0;i<9;i++){const a=i/9*6.28,r=34+((i*37)%11);i?cx.lineTo(Math.cos(a)*r,Math.sin(a)*r):cx.moveTo(Math.cos(a)*r,Math.sin(a)*r)}cx.closePath();cx.fill();cx.fillStyle='#8d7d69';cx.fillRect(-14,-10,16,10);cx.fillStyle='#a35a34';cx.fillRect(4,2,14,9);cx.fillStyle='#5a5047';cx.beginPath();cx.arc(-6,12,7,0,6.28);cx.fill()}
  cx.restore();
}
function rr(x,y,w,h,r){cx.beginPath();cx.moveTo(x+r,y);cx.arcTo(x+w,y,x+w,y+h,r);cx.arcTo(x+w,y+h,x,y+h,r);cx.arcTo(x,y+h,x,y,r);cx.arcTo(x,y,x+w,y,r);cx.closePath()}

const lookColor=(who,part)=>choicesFor(DATA,who,part)[G.save[LOOK_OF[who]][part]].color;
/* the astronaut from above: backpack, arms, helmet and visor */
function drawAstronaut(a){
  cx.save();cx.rotate(a);
  cx.fillStyle=lookColor('astronaut','secondary');rr(-19,-10,12,20,4);cx.fill();
  const tool=toolNow();if(tool){const w=8+tool*3;cx.fillStyle='#7b6447';cx.fillRect(4,9,16,3);cx.fillStyle=TOOLS[tool].color;cx.fillRect(19,10-w/2,7,w)}
  cx.fillStyle=lookColor('astronaut','primary');for(const side of[-1,1]){cx.beginPath();cx.ellipse(4,side*12,7,4.5,0,0,6.28);cx.fill()}
  cx.beginPath();cx.arc(0,0,13,0,6.28);cx.fill();cx.strokeStyle='#3a342e';cx.lineWidth=2;cx.stroke();
  cx.fillStyle=lookColor('astronaut','visor');cx.beginPath();cx.ellipse(7,0,5,9,0,0,6.28);cx.fill();
  cx.restore();
}
function drawBot(x,y,a,s,paint,trim){
  cx.save();cx.translate(x,y);cx.rotate(a);cx.scale(s,s);
  cx.fillStyle='#2b2a28';cx.fillRect(-14,-19,26,7);cx.fillRect(-14,12,26,7);
  cx.strokeStyle='#8d9599';cx.lineWidth=5;cx.beginPath();cx.arc(10,0,11,-1.2,1.2);cx.stroke();
  cx.fillStyle=trim;cx.fillRect(-20,-10,9,20);cx.fillStyle=paint;rr(-13,-13,26,26,4);cx.fill();
  cx.strokeStyle='#5c4510';cx.lineWidth=2;cx.stroke();
  cx.fillStyle='#fff8d8';for(const side of[-1,1]){cx.beginPath();cx.arc(8,side*6,3.5,0,6.28);cx.fill()}
  cx.restore();
}

/* belts and machines from above */
function drawBuilt(near){
  const{built}=G.save,{places}=factoryNet(DATA,built);
  built.forEach(({kind,square,dir},i)=>{
    const at=near(places[i]);if(!at)return;
    const to=fromPlayer(squarePlace(DATA,nextSquare(DATA,square,dir))),has=G.line[i].has;
    cx.save();cx.translate(at.x,at.y);cx.rotate(Math.atan2(to.y-at.y,to.x-at.x));
    if(kind==='belt'){cx.fillStyle='#3f3c39';cx.fillRect(-28,-21,56,42);cx.strokeStyle='#d9c8ae';cx.lineWidth=4;cx.beginPath();cx.moveTo(-6,-10);cx.lineTo(4,0);cx.lineTo(-6,10);cx.stroke()}
    else{cx.fillStyle={extractor:'#6f8580',compactor:'#7c7a70',windmill:'#d9d4c3'}[kind];rr(-23,-23,46,46,6);cx.fill();cx.fillStyle='#16231d';cx.textAlign='center';cx.font='800 20px "Baloo 2",sans-serif';cx.fillText(AUTO.pieces[kind].name[0],0,7)}
    cx.restore();
    if(has&&kind==='belt'){const t=G.line[i].t,s=.5;cx.save();cx.translate(at.x+(to.x-at.x)*t,at.y+(to.y-at.y)*t);cx.scale(s,s);drawJunk({x:0,y:0,rot:i,type:has});cx.restore()}
  });
}

let groundMark=null; // a spot the squares of ground are lined up with
/* how far something's frame is turned from the player's, when it is near */
const turnFrom=frame=>Math.atan2(dot(frame.east,rightOf(G.player)),dot(frame.east,G.player.east));

/* The view from above: the ground around the player, laid out flat. */
function draw(){
  const {save:S,player:p,companion:h,junk,time}=G;
  cx.setTransform(dpr,0,0,dpr,0,0);
  const zm=Math.max(.7,Math.min(1.25,ch/560)),vw=cw/zm,vh=ch/zm,half=Math.hypot(vw,vh)/2+60,nearby=nearnessOf(DATA,half);
  const near=at=>isNear(at,p.at,nearby)?fromPlayer(at):null;
  cx.fillStyle='#2a2018';cx.fillRect(0,0,cw,ch);
  cx.save();cx.scale(zm,zm);cx.translate(vw/2,vh/2);

  if(!groundMark||apart(groundMark.at,p.at)>4*half)groundMark=p;
  // The ground is painted in squares that stay in place while the player moves over them.
  const square=40,home=fromPlayer(groundMark.at);
  const shift=n=>((n%square)+square)%square-square;
  for(let x=-vw/2+shift(home.x+vw/2);x<vw/2;x+=square)for(let y=-vh/2+shift(home.y+vh/2);y<vh/2;y+=square){
    const z=regionAt(DATA,placeFrom(DATA,p,x+square/2,y+square/2));cx.fillStyle=mix(frac(z),z);cx.fillRect(x,y,square+.5,square+.5);
  }

  for(const d of deco){
    const at=near(d.at);if(!at)continue;
    const f=frac(d.region);if(f<d.th||f===0)continue;
    const {x,y}=at;
    if(d.k===0){cx.strokeStyle='#3f8f36';cx.lineWidth=2;cx.beginPath();cx.moveTo(x-4,y);cx.lineTo(x-1,y-8);cx.moveTo(x,y);cx.lineTo(x+2,y-9);cx.moveTo(x+4,y);cx.lineTo(x+5,y-6);cx.stroke()}
    else if(d.k===1){cx.fillStyle=d.c;for(let i=0;i<5;i++){const a=i*1.257;cx.beginPath();cx.arc(x+Math.cos(a)*3.5,y+Math.sin(a)*3.5,2.6,0,6.28);cx.fill()}cx.fillStyle='#f2b632';cx.beginPath();cx.arc(x,y,2,0,6.28);cx.fill()}
    else{cx.fillStyle='#00000025';cx.beginPath();cx.ellipse(x+4,y+6,16*d.s,8*d.s,0,0,6.28);cx.fill();cx.fillStyle='#2f7a32';cx.beginPath();cx.arc(x,y,15*d.s,0,6.28);cx.fill();cx.fillStyle='#45a046';cx.beginPath();cx.arc(x-4*d.s,y-4*d.s,9*d.s,0,6.28);cx.fill()}
  }

  // the big things that stay, and the ridges around closed regions
  const disc=(at,r,c)=>{cx.fillStyle=c;cx.beginPath();cx.arc(at.x,at.y,r,0,6.28);cx.fill();cx.strokeStyle='#0005';cx.lineWidth=3;cx.stroke()};
  for(const r of ridges){const at=near(r.at);if(at&&ridgeStands(r))disc(at,42*r.size,'#4b3a2f')}
  for(const r of rocks){const at=fromPlayer(r.at);if(Math.hypot(at.x,at.y)<half+r.r)disc(at,r.r,r.shape==='landmark'?'#8d8f94':'#5d5049')}

  const base=near(BASE_FRAME.at);
  if(base){
    cx.fillStyle='#7c7a70';cx.beginPath();cx.arc(base.x,base.y,66,0,6.28);cx.fill();
    cx.strokeStyle='#f2b632';cx.lineWidth=4;cx.setLineDash([12,8]);cx.stroke();cx.setLineDash([]);
    cx.fillStyle='#4d5a52';rr(base.x-26,base.y-30,52,44,8);cx.fill();
    cx.fillStyle='#f2b632';for(let i=0;i<4;i++)cx.fillRect(base.x-22+i*12,base.y-26,6,8);
    cx.fillStyle='#2a2f2b';cx.fillRect(base.x-16,base.y-12,32,18);
    cx.textAlign='center';cx.fillStyle='#fff';cx.font='700 13px "Baloo 2",sans-serif';cx.fillText('SQUISH',base.x,base.y+32);
  }

  for(const pad of workingPads(DATA,S)){const at=pad.region<0?null:near(pad.at);if(at){cx.fillStyle='#7c7a70';cx.beginPath();cx.arc(at.x,at.y,pad.radius,0,6.28);cx.fill();cx.strokeStyle='#f2b632';cx.lineWidth=4;cx.stroke();cx.textAlign='center';cx.fillStyle='#fff';cx.font='700 13px "Baloo 2",sans-serif';cx.fillText('SQUISH',at.x,at.y+5)}}
  {const z=padToBuild(DATA,G),at=z===null?null:near(padSpot(DATA,z).at);if(at){cx.strokeStyle='#f2b632';cx.lineWidth=3;cx.setLineDash([8,8]);cx.beginPath();cx.arc(at.x,at.y,DATA.cleaning.pads.radius,0,6.28);cx.stroke();cx.setLineDash([])}}
  for(let i=0;i<S.wind;i++){const m=near(MILLS[i]);if(!m)continue;cx.fillStyle='#d9d4c3';cx.fillRect(m.x-3,m.y-2,6,30);cx.save();cx.translate(m.x,m.y);cx.rotate(time*3+i);cx.fillStyle='#f6f0e1';for(let k=0;k<3;k++){cx.rotate(2.094);cx.beginPath();cx.ellipse(0,-14,4,14,0,0,6.28);cx.fill()}cx.restore();cx.fillStyle='#c4683a';cx.beginPath();cx.arc(m.x,m.y,4,0,6.28);cx.fill()}

  {const at=near(shedPlace(DATA).at);if(at){cx.fillStyle='#6f8580';rr(at.x-34,at.y-34,68,68,6);cx.fill();cx.textAlign='center';cx.fillStyle='#fff';cx.font='700 13px "Baloo 2",sans-serif';cx.fillText('GARAGE',at.x,at.y+5)}}
  drawBuilt(near);
  for(const j of junk){const at=j.alive&&near(j.at);if(at)drawJunk({...at,rot:j.rot,type:j.type})}

  {const at=near(h.at);if(at){drawBot(at.x,at.y,h.a+turnFrom(h),.75,lookColor('golem','paint'),lookColor('golem','trim'));if(S.golemUnits){cx.fillStyle='#c9b79a';cx.fillRect(at.x-4,at.y-16,8,6)}}}

  if(S.magnet){cx.strokeStyle='#9ad7ff44';cx.lineWidth=2;cx.beginPath();cx.arc(0,0,70+Math.sin(time*4)*4,0,6.28);cx.stroke()}
  for(const id in S.vehicles){
    const mine=S.driving===id,place=mine?p:G.parked[id],at=mine?{x:0,y:0}:near(place.at);if(!at)continue;
    const {look}=S.vehicles[id];
    cx.save();cx.translate(at.x,at.y);cx.rotate(place.a+(mine?0:turnFrom(place)));cx.fillStyle='#3f3b38';for(const x of[-20,20])for(const y of[-24,24])cx.fillRect(x-10,y-5,20,10);
    cx.fillStyle=DATA.looks.colors[look.paint].color;rr(-32,-17,64,34,7);cx.fill();cx.fillStyle=DATA.looks.colors[look.trim].color;cx.fillRect(4,-17,5,34);cx.restore();
  }
  for(const {patch,region} of glintSpots(DATA,G)){const at=regionOpen(DATA,S,region)&&near(G.patches[patch].at);if(at){const s=12+4*Math.sin(time*4);cx.strokeStyle='#fff6df';cx.lineWidth=3;cx.beginPath();cx.moveTo(at.x-s,at.y);cx.lineTo(at.x+s,at.y);cx.moveTo(at.x,at.y-s);cx.lineTo(at.x,at.y+s);cx.stroke()}}
  drawAstronaut(p.a);
  const fill=S.slots/carryLimit(DATA,S);cx.fillStyle='#00000066';cx.fillRect(-18,-30,36,6);cx.fillStyle=fill>=1?'#ff7a5a':'#f2b632';cx.fillRect(-18,-30,36*Math.min(1,fill),6);

  for(const q of parts){const at=near(placeFrom(DATA,q.frame,q.x,q.y));if(!at)continue;cx.globalAlpha=Math.max(0,q.life);cx.fillStyle=q.c;cx.fillRect(at.x-q.s/2,at.y-q.s/2,q.s,q.s)}
  cx.globalAlpha=1;
  cx.font='800 17px "Baloo 2",sans-serif';cx.textAlign='center';
  for(const t of texts){const at=near(t.at);if(!at)continue;const y=at.y-10-38*(1-t.life);cx.globalAlpha=Math.max(0,Math.min(1,t.life));cx.fillStyle='#000a';cx.fillText(t.txt,at.x+1,y+1);cx.fillStyle=t.c;cx.fillText(t.txt,at.x,y)}
  cx.globalAlpha=1;
  cx.restore();

  const way=fromPlayer(nearestPad(DATA,S,p.at).at);
  if(S.slots>0&&Math.hypot(way.x,way.y)>vw*.5){
    const a=Math.atan2(way.y,way.x),ax=Math.max(24,Math.min(cw-24,cw/2+Math.cos(a)*90)),ay=Math.max(24,Math.min(ch-24,ch/2+Math.sin(a)*90));
    cx.save();cx.translate(ax,ay);cx.rotate(a);cx.fillStyle='#f2b632';cx.beginPath();cx.moveTo(12,0);cx.lineTo(-8,-9);cx.lineTo(-8,9);cx.closePath();cx.fill();cx.restore();
  }

  if(joy){cx.strokeStyle='#ffffff55';cx.lineWidth=3;cx.beginPath();cx.arc(joy.ox,joy.oy,FEEL.joystickRadius,0,6.28);cx.stroke();cx.fillStyle='#ffffff66';cx.beginPath();cx.arc(joy.ox+joy.move.x*FEEL.joystickRadius,joy.oy+joy.move.y*FEEL.joystickRadius,20,0,6.28);cx.fill()}

  if(rain>0){cx.strokeStyle='rgba(170,210,255,'+Math.min(.6,rain/3)+')';cx.lineWidth=1.5;cx.beginPath();for(let i=0;i<120;i++){const x=(i*97+time*60)%cw,y=(i*53+time*700)%ch;cx.moveTo(x,y);cx.lineTo(x-4,y+14)}cx.stroke()}
}
